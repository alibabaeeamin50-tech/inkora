import { Hono } from "hono";
import { z } from "zod";
import { auth } from "../../middleware/auth";
import { randomId, sha256 } from "../../shared/crypto";
import type { AppEnv } from "../../types";

const PARTICIPANT_LIMIT = 12;
const SIGNAL_PAYLOAD_LIMIT = 32_000;
const signalTypeSchema = z.enum(["offer", "answer", "candidate"]);

interface ClubRoomRow {
  id: string;
  host_user_id: string;
  host_name: string;
  title: string;
  description: string;
  status: "live" | "ended";
  created_at: string;
  started_at: string;
  ended_at: string | null;
}

interface ClubParticipantRow {
  room_id: string;
  user_id: string;
  display_name: string;
  community_role: "student" | "advisor";
  can_speak: number;
  speaking_requested: number;
  joined_at: string;
  last_seen_at: string;
  left_at: string | null;
  removed_at: string | null;
}

async function roomById(db: D1Database, roomId: string): Promise<ClubRoomRow | null> {
  return db.prepare(
    "SELECT r.*,u.display_name host_name FROM club_rooms r JOIN users u ON u.id=r.host_user_id WHERE r.id=?"
  ).bind(roomId).first<ClubRoomRow>();
}

async function participantById(
  db: D1Database,
  roomId: string,
  userId: string
): Promise<ClubParticipantRow | null> {
  return db.prepare(
    "SELECT p.*,u.display_name,u.community_role FROM club_participants p JOIN users u ON u.id=p.user_id WHERE p.room_id=? AND p.user_id=?"
  ).bind(roomId, userId).first<ClubParticipantRow>();
}

async function refreshPresence(db: D1Database, roomId?: string): Promise<void> {
  const predicate = roomId ? "room_id=?" : "1=1";
  const cleanup = db.prepare(
    `UPDATE club_participants SET left_at=COALESCE(left_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),can_speak=0,speaking_requested=0 WHERE ${predicate} AND left_at IS NULL AND julianday(last_seen_at)<julianday('now','-2 minutes')`
  );
  if (roomId) await cleanup.bind(roomId).run();
  else await cleanup.run();

  const endRooms = db.prepare(
    `UPDATE club_rooms SET status='ended',ended_at=COALESCE(ended_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE status='live' ${roomId ? "AND id=?" : ""} AND EXISTS (SELECT 1 FROM club_participants p WHERE p.room_id=club_rooms.id AND p.user_id=club_rooms.host_user_id AND p.left_at IS NOT NULL)`
  );
  if (roomId) await endRooms.bind(roomId).run();
  else await endRooms.run();
}

async function activeParticipants(
  db: D1Database,
  roomId: string
): Promise<ClubParticipantRow[]> {
  const result = await db.prepare(
    "SELECT p.*,u.display_name,u.community_role FROM club_participants p JOIN users u ON u.id=p.user_id WHERE p.room_id=? AND p.left_at IS NULL AND p.removed_at IS NULL ORDER BY CASE WHEN p.user_id=(SELECT host_user_id FROM club_rooms WHERE id=?) THEN 0 ELSE 1 END,p.joined_at"
  ).bind(roomId, roomId).all<ClubParticipantRow>();
  return result.results;
}

async function createInvite(db: D1Database, roomId: string): Promise<string> {
  const token = `${randomId()}${randomId()}`;
  const tokenHash = await sha256(token);
  await db.prepare(
    "INSERT INTO club_room_invites(room_id,token_hash) VALUES(?,?) ON CONFLICT(room_id) DO UPDATE SET token_hash=excluded.token_hash,created_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),revoked_at=NULL"
  ).bind(roomId, tokenHash).run();
  return token;
}

export const clubRoutes = new Hono<AppEnv>();

clubRoutes.use("*", auth);

clubRoutes.get("/live", async (c) => {
  const db = c.env.DB;
  await refreshPresence(db);
  const rooms = await db.prepare(
    "SELECT r.id,r.host_user_id,u.display_name host_name,r.title,r.description,r.status,r.created_at,r.started_at,(SELECT COUNT(*) FROM club_participants p WHERE p.room_id=r.id AND p.left_at IS NULL AND p.removed_at IS NULL) participant_count,EXISTS(SELECT 1 FROM club_participants me WHERE me.room_id=r.id AND me.user_id=? AND me.left_at IS NULL AND me.removed_at IS NULL) joined FROM club_rooms r JOIN users u ON u.id=r.host_user_id WHERE r.status='live' ORDER BY r.started_at DESC LIMIT 100"
  ).bind(c.get("user").id).all();
  return c.json({ data: rooms.results });
});

clubRoutes.post("/create", async (c) => {
  const user = c.get("user");
  if (user.communityRole !== "advisor") {
    return c.json({ error: { code: "ADVISOR_ROLE_REQUIRED", message: "فقط مشاور می‌تواند کلاب برگزار کند." } }, 403);
  }

  const parsed = z.object({
    title: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).default("")
  }).strict().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);
  }

  const roomId = randomId();
  const inviteToken = `${randomId()}${randomId()}`;
  const inviteHash = await sha256(inviteToken);
  const now = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO club_rooms(id,host_user_id,title,description) VALUES(?,?,?,?)")
      .bind(roomId, user.id, parsed.data.title, parsed.data.description),
    c.env.DB.prepare("INSERT INTO club_participants(room_id,user_id,can_speak) VALUES(?,?,1)")
      .bind(roomId, user.id),
    c.env.DB.prepare(`INSERT INTO club_room_invites(room_id,token_hash,created_at) VALUES(?,?,${now})`)
      .bind(roomId, inviteHash)
  ]);
  const room = await roomById(c.env.DB, roomId);
  if (!room) throw new Error("Created club room could not be loaded.");
  return c.json({
    data: {
      room,
      participants: await activeParticipants(c.env.DB, roomId),
      inviteToken
    }
  }, 201);
});

clubRoutes.get("/:roomId", async (c) => {
  const roomId = c.req.param("roomId");
  await refreshPresence(c.env.DB, roomId);
  const room = await roomById(c.env.DB, roomId);
  if (!room) return c.json({ error: { code: "CLUB_NOT_FOUND" } }, 404);
  return c.json({
    data: {
      room,
      participants: await activeParticipants(c.env.DB, roomId),
      self: await participantById(c.env.DB, roomId, c.get("user").id)
    }
  });
});

clubRoutes.post("/:roomId/join", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  await refreshPresence(db, roomId);
  const room = await roomById(db, roomId);
  if (!room) return c.json({ error: { code: "CLUB_NOT_FOUND" } }, 404);
  if (room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);

  const parsed = z.object({ inviteToken: z.string().min(32).max(160).optional() }).strict()
    .safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  if (parsed.data.inviteToken) {
    const invite = await db.prepare(
      "SELECT token_hash,revoked_at FROM club_room_invites WHERE room_id=?"
    ).bind(roomId).first<{ token_hash: string; revoked_at: string | null }>();
    if (!invite || invite.revoked_at || invite.token_hash !== await sha256(parsed.data.inviteToken)) {
      return c.json({ error: { code: "INVITE_INVALID", message: "لینک دعوت معتبر نیست یا لغو شده است." } }, 403);
    }
  }

  const userId = c.get("user").id;
  const existing = await participantById(db, roomId, userId);
  if (existing?.removed_at) {
    return c.json({ error: { code: "PARTICIPANT_REMOVED", message: "دسترسی تو به این کلاب لغو شده است." } }, 403);
  }
  if (existing && !existing.left_at) {
    return c.json({ data: { participant: existing, alreadyJoined: true } });
  }
  const count = await db.prepare(
    "SELECT COUNT(*) AS count FROM club_participants WHERE room_id=? AND left_at IS NULL AND removed_at IS NULL"
  ).bind(roomId).first<{ count: number }>();
  if ((count?.count ?? 0) >= PARTICIPANT_LIMIT) {
    return c.json({ error: { code: "CLUB_FULL", message: `ظرفیت کلاب ${PARTICIPANT_LIMIT} نفر است.` } }, 409);
  }

  await db.prepare("DELETE FROM club_signals WHERE room_id=? AND (from_user_id=? OR to_user_id=?)")
    .bind(roomId, userId, userId).run();
  await db.prepare(
    "INSERT INTO club_participants(room_id,user_id,can_speak,last_seen_at) VALUES(?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(room_id,user_id) DO UPDATE SET can_speak=CASE WHEN excluded.user_id=(SELECT host_user_id FROM club_rooms WHERE id=excluded.room_id) THEN 1 ELSE 0 END,speaking_requested=0,joined_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),last_seen_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),left_at=NULL WHERE club_participants.removed_at IS NULL"
  ).bind(roomId, userId, room.host_user_id === userId ? 1 : 0).run();
  const participant = await participantById(db, roomId, userId);
  if (!participant || participant.left_at || participant.removed_at) {
    return c.json({ error: { code: "JOIN_FAILED" } }, 409);
  }
  return c.json({ data: { participant, alreadyJoined: false } }, 201);
});

clubRoutes.post("/:roomId/heartbeat", async (c) => {
  const roomId = c.req.param("roomId");
  const room = await roomById(c.env.DB, roomId);
  if (!room || room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);
  const updated = await c.env.DB.prepare(
    "UPDATE club_participants SET last_seen_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE room_id=? AND user_id=? AND left_at IS NULL AND removed_at IS NULL"
  ).bind(roomId, c.get("user").id).run();
  if (!updated.meta.changes) return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  return c.json({ data: { ok: true } });
});

clubRoutes.post("/:roomId/speak-request", async (c) => {
  const roomId = c.req.param("roomId");
  const userId = c.get("user").id;
  const room = await roomById(c.env.DB, roomId);
  if (!room || room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);
  if (room.host_user_id === userId) return c.json({ error: { code: "HOST_ALREADY_HAS_SPEAKING_ACCESS" } }, 409);
  const parsed = z.object({ requested: z.boolean() }).strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  const changed = await c.env.DB.prepare(
    "UPDATE club_participants SET speaking_requested=?,last_seen_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE room_id=? AND user_id=? AND left_at IS NULL AND removed_at IS NULL"
  ).bind(parsed.data.requested ? 1 : 0, roomId, userId).run();
  if (!changed.meta.changes) return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  return c.json({ data: { requested: parsed.data.requested } });
});

clubRoutes.post("/:roomId/participants/:userId/speaker", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const room = await roomById(db, roomId);
  if (!room || room.host_user_id !== c.get("user").id) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  if (room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);
  const userId = c.req.param("userId");
  if (userId === room.host_user_id) return c.json({ error: { code: "HOST_SPEAKER_CANNOT_BE_CHANGED" } }, 400);
  const parsed = z.object({ allowed: z.boolean() }).strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  const changed = await db.prepare(
    "UPDATE club_participants SET can_speak=?,speaking_requested=0 WHERE room_id=? AND user_id=? AND left_at IS NULL AND removed_at IS NULL"
  ).bind(parsed.data.allowed ? 1 : 0, roomId, userId).run();
  if (!changed.meta.changes) return c.json({ error: { code: "PARTICIPANT_NOT_FOUND" } }, 404);
  return c.json({ data: { userId, canSpeak: parsed.data.allowed } });
});

clubRoutes.delete("/:roomId/participants/:userId", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const room = await roomById(db, roomId);
  if (!room || room.host_user_id !== c.get("user").id) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  const userId = c.req.param("userId");
  if (userId === room.host_user_id) return c.json({ error: { code: "HOST_CANNOT_BE_REMOVED" } }, 400);
  const removed = await db.prepare(
    "UPDATE club_participants SET can_speak=0,speaking_requested=0,left_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),removed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE room_id=? AND user_id=? AND left_at IS NULL AND removed_at IS NULL"
  ).bind(roomId, userId).run();
  if (!removed.meta.changes) return c.json({ error: { code: "PARTICIPANT_NOT_FOUND" } }, 404);
  await db.prepare("DELETE FROM club_signals WHERE room_id=? AND (from_user_id=? OR to_user_id=?)")
    .bind(roomId, userId, userId).run();
  return c.json({ data: { userId, removed: true } });
});

clubRoutes.post("/:roomId/invite", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const room = await roomById(db, roomId);
  if (!room || room.host_user_id !== c.get("user").id) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  if (room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);
  return c.json({ data: { inviteToken: await createInvite(db, roomId) } });
});

clubRoutes.delete("/:roomId/invite", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const room = await roomById(db, roomId);
  if (!room || room.host_user_id !== c.get("user").id) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  await db.prepare(
    "UPDATE club_room_invites SET revoked_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE room_id=? AND revoked_at IS NULL"
  ).bind(roomId).run();
  return c.json({ data: { revoked: true } });
});

clubRoutes.post("/:roomId/signals", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const userId = c.get("user").id;
  const room = await roomById(db, roomId);
  if (!room || room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);
  const sender = await participantById(db, roomId, userId);
  if (!sender || sender.left_at || sender.removed_at) return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  const parsed = z.object({
    toUserId: z.string().min(1).max(80),
    type: signalTypeSchema,
    payload: z.record(z.string(), z.unknown())
  }).strict().safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  if (parsed.data.toUserId === userId) return c.json({ error: { code: "INVALID_SIGNAL_TARGET" } }, 400);
  if (JSON.stringify(parsed.data.payload).length > SIGNAL_PAYLOAD_LIMIT) {
    return c.json({ error: { code: "SIGNAL_TOO_LARGE" } }, 413);
  }
  const recipient = await participantById(db, roomId, parsed.data.toUserId);
  if (!recipient || recipient.left_at || recipient.removed_at) {
    return c.json({ error: { code: "SIGNAL_TARGET_NOT_FOUND" } }, 404);
  }
  await db.prepare("DELETE FROM club_signals WHERE created_at<strftime('%Y-%m-%dT%H:%M:%fZ','now','-5 minutes')")
    .run();
  const inserted = await db.prepare(
    "INSERT INTO club_signals(room_id,from_user_id,to_user_id,signal_type,payload) VALUES(?,?,?,?,?)"
  ).bind(roomId, userId, parsed.data.toUserId, parsed.data.type, JSON.stringify(parsed.data.payload)).run();
  return c.json({ data: { id: Number(inserted.meta.last_row_id) } }, 201);
});

clubRoutes.get("/:roomId/signals", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const userId = c.get("user").id;
  const room = await roomById(db, roomId);
  if (!room || room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);
  const participant = await participantById(db, roomId, userId);
  if (!participant || participant.left_at || participant.removed_at) {
    return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  }
  const after = Number(c.req.query("after") ?? "0");
  if (!Number.isSafeInteger(after) || after < 0) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  const signals = await db.prepare(
    "SELECT id,from_user_id,signal_type,payload,created_at FROM club_signals WHERE room_id=? AND to_user_id=? AND id>? AND created_at>=? ORDER BY id LIMIT 100"
  ).bind(roomId, userId, after, participant.joined_at).all<{
    id: number;
    from_user_id: string;
    signal_type: "offer" | "answer" | "candidate";
    payload: string;
    created_at: string;
  }>();
  return c.json({
    data: {
      signals: signals.results.map((signal) => ({
        id: signal.id,
        fromUserId: signal.from_user_id,
        type: signal.signal_type,
        payload: JSON.parse(signal.payload),
        createdAt: signal.created_at
      }))
    }
  });
});

clubRoutes.post("/:roomId/leave", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const userId = c.get("user").id;
  const room = await roomById(db, roomId);
  if (!room) return c.json({ error: { code: "CLUB_NOT_FOUND" } }, 404);
  if (room.host_user_id === userId) {
    await db.prepare(
      "UPDATE club_rooms SET status='ended',ended_at=COALESCE(ended_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE id=?"
    ).bind(roomId).run();
    await db.prepare(
      "UPDATE club_participants SET can_speak=0,speaking_requested=0,left_at=COALESCE(left_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE room_id=?"
    ).bind(roomId).run();
    await db.prepare("DELETE FROM club_signals WHERE room_id=?").bind(roomId).run();
    return c.json({ data: { ended: true } });
  }
  const left = await db.prepare(
    "UPDATE club_participants SET can_speak=0,speaking_requested=0,left_at=COALESCE(left_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE room_id=? AND user_id=? AND left_at IS NULL AND removed_at IS NULL"
  ).bind(roomId, userId).run();
  if (!left.meta.changes) return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 404);
  await db.prepare("DELETE FROM club_signals WHERE room_id=? AND (from_user_id=? OR to_user_id=?)")
    .bind(roomId, userId, userId).run();
  return c.json({ data: { left: true } });
});

clubRoutes.post("/:roomId/end", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const room = await roomById(db, roomId);
  if (!room || room.host_user_id !== c.get("user").id) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  await db.prepare(
    "UPDATE club_rooms SET status='ended',ended_at=COALESCE(ended_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE id=?"
  ).bind(roomId).run();
  await db.prepare(
    "UPDATE club_participants SET can_speak=0,speaking_requested=0,left_at=COALESCE(left_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE room_id=?"
  ).bind(roomId).run();
  await db.prepare("DELETE FROM club_signals WHERE room_id=?").bind(roomId).run();
  return c.json({ data: { ended: true } });
});
