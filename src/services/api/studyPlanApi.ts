import { apiRequest } from "./client";

export interface ApiStudyPlanColumn {
  id: string;
  plan_id: string;
  title: string;
  position: number;
  persian_day_date: string | null;
  iso_date: string | null;
  day_index: number | null;
  created_at: string;
  updated_at: string;
}

export interface ApiStudyPlanRow {
  id: string;
  plan_id: string;
  title: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface ApiStudyPlanCell {
  id: string;
  plan_id: string;
  column_id: string;
  row_id: string;
  title: string;
  description: string;
  highlight: string;
  payload: Record<string, unknown>;
  isTask: boolean;
  isCompleted: boolean;
  isLocked: boolean;
  actual_study_seconds?: number;
  created_at: string;
  updated_at: string;
}

export type ApiStudySessionMode = "countdown" | "pomodoro25" | "pomodoro45";
export type ApiStudySessionStatus = "active" | "paused" | "completed" | "stopped";

export interface ApiStudySession {
  id: string;
  link_id: string;
  cell_id: string;
  student_user_id: string;
  mode: ApiStudySessionMode;
  planned_seconds: number;
  elapsed_seconds: number;
  status: ApiStudySessionStatus;
  created_at: string;
  updated_at: string;
  ended_at: string | null;
}

export interface ApiStudyPlan {
  plan: {
    id: string;
    link_id: string;
    week_id: string;
    week_start: string;
    week_end: string;
    created_at: string;
    updated_at: string;
  };
  columns: ApiStudyPlanColumn[];
  rows: ApiStudyPlanRow[];
  cells: ApiStudyPlanCell[];
}

export interface ApiStudyPlanCellInput {
  weekStart: string;
  columnId: string;
  rowId: string;
  title: string;
  description: string;
  isTask: boolean;
  isCompleted: boolean;
  isLocked: boolean;
  highlight: string;
  payload: Record<string, unknown>;
}

export interface ApiStudyPlanCellPatch {
  title?: string;
  description?: string;
  isTask?: boolean;
  isCompleted?: boolean;
  isLocked?: boolean;
  highlight?: string;
  payload?: Record<string, unknown>;
}

export interface ApiStudyPlanMoveRequest {
  id: string;
  plan_id: string;
  cell_id: string;
  student_user_id: string;
  proposed_column_id: string;
  proposed_row_id: string;
  note: string;
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

function linkPath(linkId: string): string {
  return `/counselor/links/${encodeURIComponent(linkId)}/study-plan`;
}

export async function apiGetStudyPlan(linkId: string, weekStart: string) {
  return apiRequest<{ data: ApiStudyPlan }>(
    `${linkPath(linkId)}?weekStart=${encodeURIComponent(weekStart)}`
  );
}

export async function apiCreateStudySession(
  linkId: string,
  input: {
    weekStart: string;
    cellId: string;
    mode: ApiStudySessionMode;
    plannedSeconds: number;
  }
) {
  return apiRequest<{ data: ApiStudySession }>(`/counselor/links/${encodeURIComponent(linkId)}/study-sessions`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function apiGetActiveStudySession(linkId: string) {
  return apiRequest<{ data: { session: ApiStudySession | null } }>(
    `/counselor/links/${encodeURIComponent(linkId)}/study-sessions/active`
  );
}

export async function apiUpdateStudySession(
  sessionId: string,
  input: { elapsedSeconds: number; status: ApiStudySessionStatus }
) {
  return apiRequest<{ data: ApiStudySession }>(
    `/counselor/study-sessions/${encodeURIComponent(sessionId)}`,
    { method: "PATCH", body: JSON.stringify(input) }
  );
}

export async function apiCreateStudyPlanColumn(
  linkId: string,
  input: { weekStart: string; title: string; isoDate?: string; persianDayDate?: string }
) {
  return apiRequest<{ data: ApiStudyPlanColumn }>(`${linkPath(linkId)}/columns`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function apiUpdateStudyPlanColumn(
  columnId: string,
  patch: { title?: string; persianDayDate?: string }
) {
  return apiRequest<{ data: { id: string } }>(
    `/counselor/study-plan/columns/${encodeURIComponent(columnId)}`,
    { method: "PATCH", body: JSON.stringify(patch) }
  );
}

export async function apiDeleteStudyPlanColumn(columnId: string) {
  return apiRequest<{ data: { ok: boolean } }>(
    `/counselor/study-plan/columns/${encodeURIComponent(columnId)}`,
    { method: "DELETE" }
  );
}

export async function apiCreateStudyPlanRow(
  linkId: string,
  input: { weekStart: string; title: string }
) {
  return apiRequest<{ data: ApiStudyPlanRow }>(`${linkPath(linkId)}/rows`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function apiUpdateStudyPlanRow(rowId: string, patch: { title: string }) {
  return apiRequest<{ data: { id: string } }>(
    `/counselor/study-plan/rows/${encodeURIComponent(rowId)}`,
    { method: "PATCH", body: JSON.stringify(patch) }
  );
}

export async function apiDeleteStudyPlanRow(rowId: string) {
  return apiRequest<{ data: { ok: boolean } }>(
    `/counselor/study-plan/rows/${encodeURIComponent(rowId)}`,
    { method: "DELETE" }
  );
}

export async function apiCreateStudyPlanCell(linkId: string, input: ApiStudyPlanCellInput) {
  return apiRequest<{ data: { id: string; title: string } }>(`${linkPath(linkId)}/cells`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function apiUpdateStudyPlanCell(cellId: string, patch: ApiStudyPlanCellPatch) {
  return apiRequest<{ data: { id: string } }>(
    `/counselor/study-plan/cells/${encodeURIComponent(cellId)}`,
    { method: "PATCH", body: JSON.stringify(patch) }
  );
}

export async function apiDeleteStudyPlanCell(cellId: string) {
  return apiRequest<{ data: { ok: boolean } }>(
    `/counselor/study-plan/cells/${encodeURIComponent(cellId)}`,
    { method: "DELETE" }
  );
}

export async function apiMoveStudyPlanCell(cellId: string, input: { columnId: string; rowId: string }) {
  return apiRequest<{ data: { id: string } }>(
    `/counselor/study-plan/cells/${encodeURIComponent(cellId)}/move`,
    { method: "POST", body: JSON.stringify(input) }
  );
}

export async function apiListStudyPlanMoveRequests(linkId: string, weekStart: string) {
  return apiRequest<{ data: ApiStudyPlanMoveRequest[] }>(
    `${linkPath(linkId)}/move-requests?weekStart=${encodeURIComponent(weekStart)}`
  );
}

export async function apiCreateStudyPlanMoveRequest(
  linkId: string,
  input: { weekStart: string; cellId: string; columnId: string; rowId: string; note: string }
) {
  return apiRequest<{ data: { id: string; status: string } }>(`${linkPath(linkId)}/move-requests`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function apiReviewStudyPlanMoveRequest(
  requestId: string,
  input: { decision: "approved" | "rejected"; note: string }
) {
  return apiRequest<{ data: { id: string; status: string } }>(
    `/counselor/study-plan/move-requests/${encodeURIComponent(requestId)}`,
    { method: "PATCH", body: JSON.stringify(input) }
  );
}
