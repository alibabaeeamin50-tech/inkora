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
  await db.prepare(
    "UPDATE club_recording_sessions SET status=CASE WHEN status='pending' THEN 'cancelled' ELSE 'ended' END,ended_at=COALESCE(ended_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE status IN ('pending','recording') AND room_id IN (SELECT id FROM club_rooms WHERE status='ended')"
  ).run();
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

async function cancelPendingRecordingConsent(
  db: D1Database,
  roomId: string,
  userId: string
): Promise<void> {
  const declined = await db.prepare(
    "UPDATE club_recording_consents SET status='declined',responded_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=? AND status='pending' AND session_id IN (SELECT id FROM club_recording_sessions WHERE room_id=? AND status='pending')"
  ).bind(userId, roomId).run();
  if (declined.meta.changes) {
    await db.prepare(
      "UPDATE club_recording_sessions SET status='declined',ended_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE room_id=? AND status='pending'"
    ).bind(roomId).run();
  }
}

async function endRoomRecordings(db: D1Database, roomId: string): Promise<void> {
  await db.prepare(
    "UPDATE club_recording_sessions SET status=CASE WHEN status='pending' THEN 'cancelled' ELSE 'ended' END,ended_at=COALESCE(ended_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE room_id=? AND status IN ('pending','recording')"
  ).bind(roomId).run();
}

export const clubRoutes = new Hono<AppEnv>();

clubRoutes.use("*", auth);

clubRoutes.get("/live", async (c) => {
  const db = c.env.DB;
  await refreshPresence(db);
  const rooms = await db.prepare(
    "SELECT r.id,r.host_user_id,u.display_name host_name,r.title,r.description,r.status,r.created_at,r.started_at,r.cover_image_type,(SELECT COUNT(*) FROM club_participants p WHERE p.room_id=r.id AND p.left_at IS NULL AND p.removed_at IS NULL) participant_count,EXISTS(SELECT 1 FROM club_participants me WHERE me.room_id=r.id AND me.user_id=? AND me.left_at IS NULL AND me.removed_at IS NULL) joined FROM club_rooms r JOIN users u ON u.id=r.host_user_id WHERE r.status='live' ORDER BY r.started_at DESC LIMIT 100"
  ).bind(c.get("user").id).all();
  return c.json({ data: rooms.results });
});

clubRoutes.get("/history", async (c) => {
  await refreshPresence(c.env.DB);
  const rooms = await c.env.DB.prepare(
    "SELECT r.id,r.host_user_id,u.display_name host_name,r.title,r.description,r.status,r.created_at,r.started_at,r.ended_at,r.cover_image_type,(SELECT COUNT(*) FROM club_participants p WHERE p.room_id=r.id) participant_count FROM club_rooms r JOIN users u ON u.id=r.host_user_id WHERE r.status='ended' ORDER BY COALESCE(r.ended_at,r.started_at) DESC LIMIT 100"
  ).all();
  return c.json({ data: rooms.results });
});

clubRoutes.get("/:roomId/image", async (c) => {
  const room = await c.env.DB.prepare(
    "SELECT cover_image_key,cover_image_type FROM club_rooms WHERE id=?"
  ).bind(c.req.param("roomId")).first<{ cover_image_key: string | null; cover_image_type: string | null }>();
  if (!room?.cover_image_key || !room.cover_image_type) {
    return c.json({ error: { code: "CLUB_IMAGE_NOT_FOUND" } }, 404);
  }
  if (!c.env.FILES) return c.json({ error: { code: "FILE_STORAGE_UNAVAILABLE" } }, 503);
  const image = await c.env.FILES.get(room.cover_image_key);
  if (!image) return c.json({ error: { code: "CLUB_IMAGE_NOT_FOUND" } }, 404);
  return new Response(image.body, {
    headers: {
      "Content-Type": room.cover_image_type,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff"
    }
  });
});

clubRoutes.put("/:roomId/image", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const room = await roomById(db, roomId);
  if (!room || room.host_user_id !== c.get("user").id) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  if (room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);
  if (!c.env.FILES) return c.json({ error: { code: "FILE_STORAGE_UNAVAILABLE" } }, 503);
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return c.json({ error: { code: "FILE_REQUIRED" } }, 400);
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return c.json({ error: { code: "FILE_TYPE_NOT_ALLOWED", message: "فقط تصویر JPEG، PNG یا WebP مجاز است." } }, 415);
  }
  if (file.size < 1 || file.size > 5 * 1024 * 1024) {
    return c.json({ error: { code: "FILE_SIZE_LIMIT", maxBytes: 5 * 1024 * 1024 } }, 413);
  }
  const previous = await db.prepare("SELECT cover_image_key FROM club_rooms WHERE id=?")
    .bind(roomId).first<{ cover_image_key: string | null }>();
  const key = `club-covers/${roomId}/${randomId()}`;
  await c.env.FILES.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type, cacheControl: "private, max-age=300" }
  });
  try {
    const updated = await db.prepare("UPDATE club_rooms SET cover_image_key=?,cover_image_type=? WHERE id=? AND host_user_id=? AND status='live'")
      .bind(key, file.type, roomId, c.get("user").id).run();
    if (updated.meta.changes !== 1) {
      await c.env.FILES.delete(key);
      return c.json({ error: { code: "CLUB_ENDED" } }, 409);
    }
  } catch (error) {
    await c.env.FILES.delete(key);
    throw error;
  }
  if (previous?.cover_image_key && previous.cover_image_key !== key) {
    await c.env.FILES.delete(previous.cover_image_key);
  }
  return c.json({ data: { roomId, imageType: file.type } });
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
  const recording = await db.prepare(
    "SELECT id FROM club_recording_sessions WHERE room_id=? AND status IN ('pending','recording')"
  ).bind(roomId).first();
  if (recording) {
    return c.json({ error: { code: "RECORDING_IN_PROGRESS", message: "تا پایان ضبط نمی‌توان شرکت‌کنندهٔ تازه‌ای وارد جلسه کرد." } }, 409);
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
  await cancelPendingRecordingConsent(db, roomId, userId);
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

clubRoutes.get("/:roomId/chat", async (c) => {
  const roomId = c.req.param("roomId");
  const participant = await participantById(c.env.DB, roomId, c.get("user").id);
  if (!participant || participant.left_at || participant.removed_at) {
    return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  }
  const after = Number(c.req.query("after") ?? "0");
  if (!Number.isSafeInteger(after) || after < 0) {
    return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  }
  const messages = await c.env.DB.prepare(
    "SELECT m.id,m.room_id,m.user_id,u.display_name sender_name,m.body,m.created_at FROM club_chat_messages m JOIN users u ON u.id=m.user_id WHERE m.room_id=? AND m.id>? ORDER BY m.id LIMIT 100"
  ).bind(roomId, after).all();
  return c.json({ data: { messages: messages.results } });
});

clubRoutes.post("/:roomId/chat", async (c) => {
  const roomId = c.req.param("roomId");
  const userId = c.get("user").id;
  const participant = await participantById(c.env.DB, roomId, userId);
  if (!participant || participant.left_at || participant.removed_at) {
    return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  }
  const parsed = z.object({ body: z.string().trim().min(1).max(1200) }).strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  const inserted = await c.env.DB.prepare(
    "INSERT INTO club_chat_messages(room_id,user_id,body) VALUES(?,?,?)"
  ).bind(roomId, userId, parsed.data.body).run();
  return c.json({
    data: {
      id: Number(inserted.meta.last_row_id),
      room_id: roomId,
      user_id: userId,
      sender_name: participant.display_name,
      body: parsed.data.body,
      created_at: new Date().toISOString()
    }
  }, 201);
});

clubRoutes.get("/:roomId/reactions", async (c) => {
  const roomId = c.req.param("roomId");
  const participant = await participantById(c.env.DB, roomId, c.get("user").id);
  if (!participant || participant.left_at || participant.removed_at) {
    return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  }
  const after = Number(c.req.query("after") ?? "0");
  if (!Number.isSafeInteger(after) || after < 0) {
    return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  }
  await c.env.DB.prepare(
    "DELETE FROM club_reactions WHERE created_at<strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 seconds')"
  ).run();
  const reactions = await c.env.DB.prepare(
    "SELECT r.id,r.user_id,u.display_name,r.emoji,r.created_at FROM club_reactions r JOIN users u ON u.id=r.user_id WHERE r.room_id=? AND r.id>? ORDER BY r.id LIMIT 100"
  ).bind(roomId, after).all();
  return c.json({ data: { reactions: reactions.results } });
});

clubRoutes.post("/:roomId/reactions", async (c) => {
  const roomId = c.req.param("roomId");
  const userId = c.get("user").id;
  const participant = await participantById(c.env.DB, roomId, userId);
  if (!participant || participant.left_at || participant.removed_at) {
    return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  }
  const parsed = z.object({ emoji: z.enum(["👏", "❤️", "😂", "🎉", "👍"]) }).strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  await c.env.DB.prepare(
    "DELETE FROM club_reactions WHERE created_at<strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 seconds')"
  ).run();
  const inserted = await c.env.DB.prepare(
    "INSERT INTO club_reactions(room_id,user_id,emoji) VALUES(?,?,?)"
  ).bind(roomId, userId, parsed.data.emoji).run();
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

clubRoutes.post("/:roomId/recordings", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const userId = c.get("user").id;
  const room = await roomById(db, roomId);
  if (!room || room.host_user_id !== userId) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  if (room.status !== "live") return c.json({ error: { code: "CLUB_ENDED" } }, 409);
  const existing = await db.prepare(
    "SELECT id FROM club_recording_sessions WHERE room_id=? AND status IN ('pending','recording')"
  ).bind(roomId).first();
  if (existing) return c.json({ error: { code: "RECORDING_ALREADY_ACTIVE" } }, 409);

  const participants = await activeParticipants(db, roomId);
  const sessionId = randomId();
  const otherParticipants = participants.filter((participant) => participant.user_id !== userId);
  const status = otherParticipants.length ? "pending" : "recording";
  const statements = [
    db.prepare(
      "INSERT INTO club_recording_sessions(id,room_id,started_by,status,started_at) VALUES(?,?,?,?,CASE WHEN ?='recording' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE NULL END)"
    ).bind(sessionId, roomId, userId, status, status),
    ...participants.map((participant) => db.prepare(
      "INSERT INTO club_recording_consents(session_id,user_id,status,responded_at) VALUES(?,?,?,CASE WHEN ?='accepted' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE NULL END)"
    ).bind(
      sessionId,
      participant.user_id,
      participant.user_id === userId ? "accepted" : "pending",
      participant.user_id === userId ? "accepted" : "pending"
    ))
  ];
  await db.batch(statements);
  return c.json({ data: { id: sessionId, roomId, startedBy: userId, status } }, 201);
});

clubRoutes.get("/:roomId/recordings", async (c) => {
  const roomId = c.req.param("roomId");
  const participant = await participantById(c.env.DB, roomId, c.get("user").id);
  if (!participant || participant.left_at || participant.removed_at) {
    return c.json({ error: { code: "NOT_A_PARTICIPANT" } }, 403);
  }
  const session = await c.env.DB.prepare(
    "SELECT id,room_id,started_by,status,created_at,started_at,ended_at FROM club_recording_sessions WHERE room_id=? ORDER BY created_at DESC LIMIT 1"
  ).bind(roomId).first<{
    id: string;
    room_id: string;
    started_by: string;
    status: "pending" | "recording" | "declined" | "ended" | "cancelled";
    created_at: string;
    started_at: string | null;
    ended_at: string | null;
  }>();
  if (!session) return c.json({ data: { session: null, consents: [] } });
  const consents = await c.env.DB.prepare(
    "SELECT c.user_id,u.display_name,c.status,c.responded_at FROM club_recording_consents c JOIN users u ON u.id=c.user_id WHERE c.session_id=? ORDER BY u.display_name"
  ).bind(session.id).all();
  return c.json({ data: { session, consents: consents.results } });
});

clubRoutes.post("/:roomId/recordings/:sessionId/consent", async (c) => {
  const roomId = c.req.param("roomId");
  const sessionId = c.req.param("sessionId");
  const userId = c.get("user").id;
  const session = await c.env.DB.prepare(
    "SELECT id,status FROM club_recording_sessions WHERE id=? AND room_id=?"
  ).bind(sessionId, roomId).first<{ id: string; status: string }>();
  if (!session || session.status !== "pending") {
    return c.json({ error: { code: "RECORDING_REQUEST_NOT_PENDING" } }, 409);
  }
  const parsed = z.object({ accepted: z.boolean() }).strict()
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  const consent = await c.env.DB.prepare(
    "UPDATE club_recording_consents SET status=?,responded_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE session_id=? AND user_id=? AND status='pending'"
  ).bind(parsed.data.accepted ? "accepted" : "declined", sessionId, userId).run();
  if (!consent.meta.changes) return c.json({ error: { code: "CONSENT_NOT_PENDING" } }, 409);
  if (!parsed.data.accepted) {
    await c.env.DB.prepare(
      "UPDATE club_recording_sessions SET status='declined',ended_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='pending'"
    ).bind(sessionId).run();
    return c.json({ data: { status: "declined" } });
  }
  const pending = await c.env.DB.prepare(
    "SELECT COUNT(*) count FROM club_recording_consents WHERE session_id=? AND status='pending'"
  ).bind(sessionId).first<{ count: number }>();
  if (pending?.count === 0) {
    await c.env.DB.prepare(
      "UPDATE club_recording_sessions SET status='recording',started_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='pending'"
    ).bind(sessionId).run();
  }
  const updated = await c.env.DB.prepare("SELECT status FROM club_recording_sessions WHERE id=?")
    .bind(sessionId).first<{ status: string }>();
  return c.json({ data: { status: updated?.status ?? "pending" } });
});

clubRoutes.post("/:roomId/recordings/:sessionId/end", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const sessionId = c.req.param("sessionId");
  const room = await roomById(db, roomId);
  if (!room || room.host_user_id !== c.get("user").id) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  const ended = await db.prepare(
    "UPDATE club_recording_sessions SET status=CASE WHEN status='pending' THEN 'cancelled' ELSE 'ended' END,ended_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND room_id=? AND status IN ('pending','recording')"
  ).bind(sessionId, roomId).run();
  if (!ended.meta.changes) return c.json({ error: { code: "RECORDING_NOT_ACTIVE" } }, 409);
  return c.json({ data: { ended: true } });
});

clubRoutes.post("/:roomId/leave", async (c) => {
  const db = c.env.DB;
  const roomId = c.req.param("roomId");
  const userId = c.get("user").id;
  const room = await roomById(db, roomId);
  if (!room) return c.json({ error: { code: "CLUB_NOT_FOUND" } }, 404);
  if (room.host_user_id === userId) {
    await endRoomRecordings(db, roomId);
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
  await cancelPendingRecordingConsent(db, roomId, userId);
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
  await endRoomRecordings(db, roomId);
  await db.prepare("DELETE FROM club_signals WHERE room_id=?").bind(roomId).run();
  return c.json({ data: { ended: true } });
});
