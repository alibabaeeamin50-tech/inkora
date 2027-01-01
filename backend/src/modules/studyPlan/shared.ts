import type { Context } from "hono";
import { randomId } from "../../shared/crypto";
import type { AppEnv } from "../../types";

export interface CounselorLinkRow {
  id: string;
  advisor_user_id: string;
  student_user_id: string;
  status: string;
}

export const studyPlanDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export async function findLinkById(db: D1Database, id: string): Promise<CounselorLinkRow | null> {
  return db.prepare("SELECT id,advisor_user_id,student_user_id,status FROM counselor_links WHERE id=?")
    .bind(id)
    .first<CounselorLinkRow>();
}

export function memberSide(link: CounselorLinkRow, userId: string): "advisor" | "student" | null {
  if (link.advisor_user_id === userId) return "advisor";
  return link.student_user_id === userId ? "student" : null;
}

export async function notifyUser(
  db: D1Database,
  userId: string,
  kind: string,
  title: string,
  body: string,
  contextType: string,
  contextId: string
): Promise<void> {
  await db.prepare("INSERT INTO user_notifications(id,user_id,kind,title,body,context_type,context_id) VALUES(?,?,?,?,?,?,?)")
    .bind(randomId(), userId, kind, title, body, contextType, contextId)
    .run();
}

export function persianDayLabel(isoDate: string): string | null {
  try {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "2-digit", day: "2-digit" })
      .format(new Date(`${isoDate}T12:00:00Z`));
  } catch {
    return null;
  }
}

export async function activeAdvisorLink(c: Context<AppEnv>, linkId: string): Promise<CounselorLinkRow | null> {
  const link = await findLinkById(c.env.DB, linkId);
  return link && link.advisor_user_id === c.get("user").id && link.status === "active" ? link : null;
}

export async function activeMemberLink(c: Context<AppEnv>, linkId: string): Promise<CounselorLinkRow | null> {
  const link = await findLinkById(c.env.DB, linkId);
  return link && memberSide(link, c.get("user").id) && link.status === "active" ? link : null;
}

const DEFAULT_COLUMNS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const DEFAULT_ROWS = ["۰۸:۰۰ تا ۱۰:۰۰", "۱۰:۰۰ تا ۱۲:۰۰", "۱۴:۰۰ تا ۱۶:۰۰", "۱۶:۰۰ تا ۱۸:۰۰"];

export async function ensureStudyPlan(db: D1Database, linkId: string, weekStart: string): Promise<{ id: string }> {
  const existing = await db.prepare("SELECT id FROM counselor_weekly_plans WHERE link_id=? AND week_id=?")
    .bind(linkId, weekStart)
    .first<{ id: string }>();
  if (existing) return existing;

  const planId = randomId();
  const weekEnd = new Date(`${weekStart}T12:00:00Z`);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  await db.prepare("INSERT INTO counselor_weekly_plans(id,link_id,week_id,week_start,week_end) VALUES(?,?,?,?,?)")
    .bind(planId, linkId, weekStart, weekStart, weekEnd.toISOString().slice(0, 10))
    .run();

  for (const [index, title] of DEFAULT_COLUMNS.entries()) {
    const date = new Date(`${weekStart}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    const isoDate = date.toISOString().slice(0, 10);
    await db.prepare("INSERT INTO counselor_plan_columns(id,plan_id,title,position,persian_day_date,iso_date,day_index) VALUES(?,?,?,?,?,?,?)")
      .bind(randomId(), planId, title, index, persianDayLabel(isoDate), isoDate, index)
      .run();
  }
  for (const [index, title] of DEFAULT_ROWS.entries()) {
    await db.prepare("INSERT INTO counselor_plan_rows(id,plan_id,title,position) VALUES(?,?,?,?)")
      .bind(randomId(), planId, title, index)
      .run();
  }
  return { id: planId };
}
