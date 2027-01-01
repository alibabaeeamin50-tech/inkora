import { Hono, type Context } from "hono";
import { z } from "zod";
import { auth } from "../../middleware/auth";
import { randomId } from "../../shared/crypto";
import type { AppEnv } from "../../types";
import {
  activeAdvisorLink,
  activeMemberLink,
  ensureStudyPlan,
  memberSide,
  notifyUser,
  persianDayLabel,
  studyPlanDatePattern
} from "./shared";

const dateSchema = z.string().regex(studyPlanDatePattern);

interface PlanTarget {
  id: string;
  plan_id: string;
  advisor_user_id: string;
  link_status: string;
}

async function advisorPlanTarget(
  c: Context<AppEnv>,
  table: "counselor_plan_columns" | "counselor_plan_rows",
  id: string
): Promise<PlanTarget | null> {
  const row = await c.env.DB.prepare(
    `SELECT target.id,target.plan_id,l.advisor_user_id,l.status link_status FROM ${table} target JOIN counselor_weekly_plans plan ON plan.id=target.plan_id JOIN counselor_links l ON l.id=plan.link_id WHERE target.id=?`
  ).bind(id).first<PlanTarget>();
  return row && row.link_status === "active" && row.advisor_user_id === c.get("user").id ? row : null;
}

async function nextPosition(db: D1Database, table: "counselor_plan_columns" | "counselor_plan_rows", planId: string): Promise<number> {
  const last = await db.prepare(`SELECT COALESCE(MAX(position),-1) AS position FROM ${table} WHERE plan_id=?`)
    .bind(planId)
    .first<{ position: number }>();
  return (last?.position ?? -1) + 1;
}

export const studyPlanRoutes = new Hono<AppEnv>();

studyPlanRoutes.post("/links/:id/study-plan/columns", auth, async (c) => {
  const link = await activeAdvisorLink(c, c.req.param("id"));
  if (!link) return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  const parsed = z.object({
    weekStart: dateSchema,
    title: z.string().trim().min(1).max(60),
    persianDayDate: z.string().trim().max(40).optional(),
    isoDate: dateSchema.optional()
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);

  const plan = await ensureStudyPlan(c.env.DB, link.id, parsed.data.weekStart);
  const position = await nextPosition(c.env.DB, "counselor_plan_columns", plan.id);
  const isoDate = parsed.data.isoDate ?? null;
  const id = randomId();
  await c.env.DB.prepare("INSERT INTO counselor_plan_columns(id,plan_id,title,position,persian_day_date,iso_date,day_index) VALUES(?,?,?,?,?,?,?)")
    .bind(id, plan.id, parsed.data.title, position, parsed.data.persianDayDate ?? (isoDate ? persianDayLabel(isoDate) : null), isoDate, null)
    .run();
  const column = await c.env.DB.prepare("SELECT * FROM counselor_plan_columns WHERE id=?").bind(id).first();
  return c.json({ data: column }, 201);
});

studyPlanRoutes.patch("/study-plan/columns/:id", auth, async (c) => {
  const column = await advisorPlanTarget(c, "counselor_plan_columns", c.req.param("id"));
  if (!column) return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  const parsed = z.object({
    title: z.string().trim().min(1).max(60).optional(),
    persianDayDate: z.string().trim().max(40).optional()
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);
  await c.env.DB.prepare("UPDATE counselor_plan_columns SET title=COALESCE(?,title),persian_day_date=COALESCE(?,persian_day_date),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
    .bind(parsed.data.title ?? null, parsed.data.persianDayDate ?? null, column.id)
    .run();
  return c.json({ data: { id: column.id } });
});

studyPlanRoutes.delete("/study-plan/columns/:id", auth, async (c) => {
  const column = await advisorPlanTarget(c, "counselor_plan_columns", c.req.param("id"));
  if (!column) return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  await c.env.DB.prepare("DELETE FROM counselor_plan_cells WHERE column_id=?").bind(column.id).run();
  await c.env.DB.prepare("DELETE FROM counselor_plan_columns WHERE id=?").bind(column.id).run();
  return c.json({ data: { ok: true } });
});

studyPlanRoutes.post("/links/:id/study-plan/rows", auth, async (c) => {
  const link = await activeAdvisorLink(c, c.req.param("id"));
  if (!link) return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  const parsed = z.object({
    weekStart: dateSchema,
    title: z.string().trim().min(1).max(60)
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);

  const plan = await ensureStudyPlan(c.env.DB, link.id, parsed.data.weekStart);
  const position = await nextPosition(c.env.DB, "counselor_plan_rows", plan.id);
  const id = randomId();
  await c.env.DB.prepare("INSERT INTO counselor_plan_rows(id,plan_id,title,position) VALUES(?,?,?,?)")
    .bind(id, plan.id, parsed.data.title, position)
    .run();
  const row = await c.env.DB.prepare("SELECT * FROM counselor_plan_rows WHERE id=?").bind(id).first();
  return c.json({ data: row }, 201);
});

studyPlanRoutes.patch("/study-plan/rows/:id", auth, async (c) => {
  const row = await advisorPlanTarget(c, "counselor_plan_rows", c.req.param("id"));
  if (!row) return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  const parsed = z.object({ title: z.string().trim().min(1).max(60) }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);
  await c.env.DB.prepare("UPDATE counselor_plan_rows SET title=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
    .bind(parsed.data.title, row.id)
    .run();
  return c.json({ data: { id: row.id } });
});

studyPlanRoutes.delete("/study-plan/rows/:id", auth, async (c) => {
  const row = await advisorPlanTarget(c, "counselor_plan_rows", c.req.param("id"));
  if (!row) return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  await c.env.DB.prepare("DELETE FROM counselor_plan_cells WHERE row_id=?").bind(row.id).run();
  await c.env.DB.prepare("DELETE FROM counselor_plan_rows WHERE id=?").bind(row.id).run();
  return c.json({ data: { ok: true } });
});
studyPlanRoutes.post("/study-plan/cells/:id/move", auth, async (c) => {
  const cell = await c.env.DB.prepare(
    "SELECT cell.id,cell.plan_id,l.advisor_user_id,l.status link_status FROM counselor_plan_cells cell JOIN counselor_weekly_plans plan ON plan.id=cell.plan_id JOIN counselor_links l ON l.id=plan.link_id WHERE cell.id=?"
  ).bind(c.req.param("id")).first<PlanTarget>();
  if (!cell || cell.link_status !== "active" || cell.advisor_user_id !== c.get("user").id) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  const parsed = z.object({ columnId: z.string().min(1), rowId: z.string().min(1) })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);
  const targetColumn = await c.env.DB.prepare("SELECT id FROM counselor_plan_columns WHERE id=? AND plan_id=?")
    .bind(parsed.data.columnId, cell.plan_id).first();
  const targetRow = await c.env.DB.prepare("SELECT id FROM counselor_plan_rows WHERE id=? AND plan_id=?")
    .bind(parsed.data.rowId, cell.plan_id).first();
  if (!targetColumn || !targetRow) {
    return c.json({ error: { code: "INVALID_PLAN_LOCATION", message: "روز یا بازه زمانی مقصد معتبر نیست." } }, 400);
  }
  const occupied = await c.env.DB.prepare("SELECT id FROM counselor_plan_cells WHERE plan_id=? AND column_id=? AND row_id=? AND id<>?")
    .bind(cell.plan_id, parsed.data.columnId, parsed.data.rowId, cell.id).first();
  if (occupied) return c.json({ error: { code: "CELL_OCCUPIED", message: "خانهٔ مقصد پر است؛ ابتدا آن را خالی کنید." } }, 409);
  await c.env.DB.prepare("UPDATE counselor_plan_cells SET column_id=?,row_id=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
    .bind(parsed.data.columnId, parsed.data.rowId, cell.id).run();
  return c.json({ data: { id: cell.id } });
});

studyPlanRoutes.post("/links/:id/study-plan/move-requests", auth, async (c) => {
  const link = await activeMemberLink(c, c.req.param("id"));
  if (!link || memberSide(link, c.get("user").id) !== "student") {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  const parsed = z.object({
    weekStart: dateSchema,
    cellId: z.string().min(1),
    columnId: z.string().min(1),
    rowId: z.string().min(1),
    note: z.string().max(400).default("")
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);
  const plan = await c.env.DB.prepare("SELECT id FROM counselor_weekly_plans WHERE link_id=? AND week_id=?")
    .bind(link.id, parsed.data.weekStart).first<{ id: string }>();
  if (!plan) return c.json({ error: { code: "PLAN_NOT_FOUND", message: "برنامهٔ این هفته پیدا نشد." } }, 404);
  const cell = await c.env.DB.prepare("SELECT id,is_task,is_locked FROM counselor_plan_cells WHERE id=? AND plan_id=?")
    .bind(parsed.data.cellId, plan.id).first<{ id: string; is_task: number; is_locked: number }>();
  if (!cell) return c.json({ error: { code: "NOT_FOUND" } }, 404);
  if (cell.is_task !== 1 || cell.is_locked === 1) {
    return c.json({ error: { code: "FORBIDDEN", message: "این خانهٔ برنامه قابل جابه‌جایی نیست." } }, 403);
  }
  const targetColumn = await c.env.DB.prepare("SELECT id FROM counselor_plan_columns WHERE id=? AND plan_id=?")
    .bind(parsed.data.columnId, plan.id).first();
  const targetRow = await c.env.DB.prepare("SELECT id FROM counselor_plan_rows WHERE id=? AND plan_id=?")
    .bind(parsed.data.rowId, plan.id).first();
  if (!targetColumn || !targetRow) return c.json({ error: { code: "INVALID_PLAN_LOCATION" } }, 400);
  const id = randomId();
  await c.env.DB.prepare("INSERT INTO counselor_plan_move_requests(id,plan_id,cell_id,student_user_id,proposed_column_id,proposed_row_id,note) VALUES(?,?,?,?,?,?,?)")
    .bind(id, plan.id, cell.id, c.get("user").id, parsed.data.columnId, parsed.data.rowId, parsed.data.note.trim())
    .run();
  await notifyUser(c.env.DB, link.advisor_user_id, "plan-move-request", "درخواست جابه‌جایی تسک", "محصل جابه‌جایی یک تسک در برنامهٔ هفتگی را درخواست کرد.", "study-plan", id);
  return c.json({ data: { id, status: "pending" } }, 201);
});

studyPlanRoutes.get("/links/:id/study-plan/move-requests", auth, async (c) => {
  const link = await activeMemberLink(c, c.req.param("id"));
  if (!link) return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  const weekStart = c.req.query("weekStart");
  if (!weekStart || !studyPlanDatePattern.test(weekStart)) return c.json({ error: { code: "VALIDATION_ERROR" } }, 400);
  const rows = await c.env.DB.prepare(
    "SELECT r.* FROM counselor_plan_move_requests r JOIN counselor_weekly_plans p ON p.id=r.plan_id WHERE p.link_id=? AND p.week_id=? ORDER BY r.created_at DESC"
  ).bind(link.id, weekStart).all();
  return c.json({ data: rows.results });
});

studyPlanRoutes.patch("/study-plan/move-requests/:id", auth, async (c) => {
  const request = await c.env.DB.prepare(
    "SELECT r.*,l.advisor_user_id,l.student_user_id,l.status link_status FROM counselor_plan_move_requests r JOIN counselor_weekly_plans p ON p.id=r.plan_id JOIN counselor_links l ON l.id=p.link_id WHERE r.id=?"
  ).bind(c.req.param("id")).first<{
    id: string;
    plan_id: string;
    cell_id: string;
    advisor_user_id: string;
    student_user_id: string;
    link_status: string;
    status: string;
    proposed_column_id: string;
    proposed_row_id: string;
  }>();
  if (!request || request.link_status !== "active" || request.advisor_user_id !== c.get("user").id || request.status !== "pending") {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  const parsed = z.object({ decision: z.enum(["approved", "rejected"]), note: z.string().max(400).default("") })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);

  if (parsed.data.decision === "approved") {
    const cell = await c.env.DB.prepare("SELECT id,is_locked FROM counselor_plan_cells WHERE id=? AND plan_id=?")
      .bind(request.cell_id, request.plan_id).first<{ id: string; is_locked: number }>();
    if (!cell) return c.json({ error: { code: "NOT_FOUND" } }, 404);
    if (cell.is_locked === 1) return c.json({ error: { code: "FORBIDDEN", message: "این تسک قفل است." } }, 403);
    const occupied = await c.env.DB.prepare("SELECT id FROM counselor_plan_cells WHERE plan_id=? AND column_id=? AND row_id=? AND id<>?")
      .bind(request.plan_id, request.proposed_column_id, request.proposed_row_id, cell.id).first();
    if (occupied) return c.json({ error: { code: "CELL_OCCUPIED", message: "خانهٔ مقصد پر است." } }, 409);
    await c.env.DB.prepare("UPDATE counselor_plan_cells SET column_id=?,row_id=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
      .bind(request.proposed_column_id, request.proposed_row_id, cell.id).run();
  }
  await c.env.DB.prepare("UPDATE counselor_plan_move_requests SET status=?,review_note=?,reviewed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?")
    .bind(parsed.data.decision, parsed.data.note.trim(), request.id).run();
  await notifyUser(c.env.DB, request.student_user_id, "plan-move-review", parsed.data.decision === "approved" ? "درخواست جابه‌جایی تأیید شد" : "درخواست جابه‌جایی رد شد", parsed.data.note.trim(), "study-plan", request.id);
  return c.json({ data: { id: request.id, status: parsed.data.decision } });
});

studyPlanRoutes.post("/links/:id/study-sessions", auth, async (c) => {
  const link = await activeMemberLink(c, c.req.param("id"));
  if (!link || memberSide(link, c.get("user").id) !== "student") {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  const parsed = z.object({
    weekStart: dateSchema,
    cellId: z.string().min(1).max(100),
    mode: z.enum(["countdown", "pomodoro25", "pomodoro45"]),
    plannedSeconds: z.number().int().min(1).max(43200)
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);
  }

  const cell = await c.env.DB.prepare(
    "SELECT cell.id FROM counselor_plan_cells cell JOIN counselor_weekly_plans plan ON plan.id=cell.plan_id WHERE cell.id=? AND plan.link_id=? AND plan.week_id=? AND cell.is_task=1 AND cell.is_locked=0"
  ).bind(parsed.data.cellId, link.id, parsed.data.weekStart).first<{ id: string }>();
  if (!cell) return c.json({ error: { code: "TASK_NOT_FOUND_OR_LOCKED" } }, 404);

  const id = randomId();
  const inserted = await c.env.DB.prepare(
    "INSERT OR IGNORE INTO counselor_study_sessions(id,link_id,cell_id,student_user_id,mode,planned_seconds) SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM counselor_study_sessions WHERE student_user_id=? AND status='active')"
  ).bind(
    id,
    link.id,
    cell.id,
    c.get("user").id,
    parsed.data.mode,
    parsed.data.plannedSeconds,
    c.get("user").id
  ).run();
  if (!inserted.meta.changes) {
    return c.json({ error: { code: "STUDY_SESSION_ALREADY_ACTIVE" } }, 409);
  }
  const session = await c.env.DB.prepare(
    "SELECT * FROM counselor_study_sessions WHERE id=?"
  ).bind(id).first();
  return c.json({ data: session }, 201);
});

studyPlanRoutes.get("/links/:id/study-sessions/active", auth, async (c) => {
  const link = await activeMemberLink(c, c.req.param("id"));
  if (!link || memberSide(link, c.get("user").id) !== "student") {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  const session = await c.env.DB.prepare(
    "SELECT * FROM counselor_study_sessions WHERE link_id=? AND student_user_id=? AND status IN ('active','paused') ORDER BY created_at DESC LIMIT 1"
  ).bind(link.id, c.get("user").id).first<{
    id: string;
    status: "active" | "paused";
  }>();
  if (session?.status === "active") {
    await c.env.DB.prepare(
      "UPDATE counselor_study_sessions SET status='paused',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='active'"
    ).bind(session.id).run();
  }
  const recovered = session
    ? await c.env.DB.prepare("SELECT * FROM counselor_study_sessions WHERE id=?").bind(session.id).first()
    : null;
  return c.json({ data: { session: recovered } });
});

studyPlanRoutes.patch("/study-sessions/:id", auth, async (c) => {
  const session = await c.env.DB.prepare(
    "SELECT s.id,s.cell_id,s.student_user_id,s.status,s.elapsed_seconds,l.id link_id,l.status link_status FROM counselor_study_sessions s JOIN counselor_links l ON l.id=s.link_id WHERE s.id=?"
  ).bind(c.req.param("id")).first<{
    id: string;
    cell_id: string;
    student_user_id: string;
    status: string;
    elapsed_seconds: number;
    link_id: string;
    link_status: string;
  }>();
  if (
    !session ||
    session.link_status !== "active" ||
    session.student_user_id !== c.get("user").id
  ) {
    return c.json({ error: { code: "NOT_FOUND_OR_FORBIDDEN" } }, 404);
  }
  const parsed = z.object({
    elapsedSeconds: z.number().int().min(0).max(43200),
    status: z.enum(["active", "paused", "completed", "stopped"])
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ error: { code: "VALIDATION_ERROR", issues: parsed.error.issues } }, 400);
  }
  if (!["active", "paused"].includes(session.status)) {
    if (session.status === parsed.data.status) {
      const existing = await c.env.DB.prepare(
        "SELECT * FROM counselor_study_sessions WHERE id=?"
      ).bind(session.id).first();
      return c.json({ data: existing });
    }
    return c.json({ error: { code: "STUDY_SESSION_ALREADY_ENDED" } }, 409);
  }

  const results = await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE OR IGNORE counselor_study_sessions SET elapsed_seconds=MAX(elapsed_seconds,?),status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),ended_at=CASE WHEN ? IN ('completed','stopped') THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE NULL END WHERE id=? AND status IN ('active','paused') AND (?<>'active' OR NOT EXISTS(SELECT 1 FROM counselor_study_sessions WHERE student_user_id=? AND status='active' AND id<>?))"
    ).bind(
      parsed.data.elapsedSeconds,
      parsed.data.status,
      parsed.data.status,
      session.id,
      parsed.data.status,
      session.student_user_id,
      session.id
    ),
    c.env.DB.prepare(
      "UPDATE counselor_plan_cells SET actual_study_seconds=(SELECT COALESCE(SUM(elapsed_seconds),0) FROM counselor_study_sessions WHERE cell_id=?),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?"
    ).bind(session.cell_id, session.cell_id)
  ]);
  if (!results[0].meta.changes) {
    return c.json({ error: { code: "STUDY_SESSION_ALREADY_ACTIVE" } }, 409);
  }
  const updated = await c.env.DB.prepare(
    "SELECT * FROM counselor_study_sessions WHERE id=?"
  ).bind(session.id).first();
  return c.json({ data: updated });
});
