import { nanoid } from "nanoid";

import { inkoraDB } from "../../../storage/db/inkora.db";
import type {
  CommunityProfileRecord,
  PlanCellRecord,
  StudySessionRecord
} from "../../../storage/models/storage.types";
import {
  apiCreateStudySession,
  apiGetActiveStudySession,
  apiUpdateStudySession,
  type ApiStudySession,
  type ApiStudySessionMode,
  type ApiStudySessionStatus
} from "../../../../services/api/studyPlanApi";

function fromApiStudySession(
  session: ApiStudySession,
  studentProfileId: string
): StudySessionRecord {
  return {
    id: session.id,
    studentProfileId,
    cellId: session.cell_id,
    mode: session.mode,
    plannedSeconds: session.planned_seconds,
    elapsedSeconds: session.elapsed_seconds,
    status: session.status,
    createdAt: Date.parse(session.created_at),
    updatedAt: Date.parse(session.updated_at),
    endedAt: session.ended_at ? Date.parse(session.ended_at) : undefined
  };
}

async function updateCachedStudyTime(cellId: string, seconds: number): Promise<void> {
  await inkoraDB.planCells.update(cellId, { actualStudySeconds: seconds });
}

async function updateLocalStudyTime(cellId: string): Promise<void> {
  const sessions = await inkoraDB.studySessions.where("cellId").equals(cellId).toArray();
  await updateCachedStudyTime(
    cellId,
    sessions.reduce((total, session) => total + session.elapsedSeconds, 0)
  );
}

export async function startStudySession(input: {
  onlineLinkId?: string;
  weekStart: string;
  cellId: string;
  student: CommunityProfileRecord;
  mode: ApiStudySessionMode;
  plannedSeconds: number;
}): Promise<StudySessionRecord> {
  if (input.onlineLinkId) {
    const response = await apiCreateStudySession(input.onlineLinkId, {
      weekStart: input.weekStart,
      cellId: input.cellId,
      mode: input.mode,
      plannedSeconds: input.plannedSeconds
    });
    const session = fromApiStudySession(response.data, input.student.id);
    await inkoraDB.studySessions.put(session);
    return session;
  }

  const running = await inkoraDB.studySessions
    .where("studentProfileId")
    .equals(input.student.id)
    .filter((session) => session.status === "active")
    .first();
  if (running) throw new Error("ابتدا تایمر فعال را متوقف یا مکث کنید.");
  const now = Date.now();
  const session: StudySessionRecord = {
    id: nanoid(),
    studentProfileId: input.student.id,
    cellId: input.cellId,
    mode: input.mode,
    plannedSeconds: input.plannedSeconds,
    elapsedSeconds: 0,
    status: "active",
    createdAt: now,
    updatedAt: now
  };
  await inkoraDB.studySessions.add(session);
  return session;
}

export async function getRecoverableStudySession(input: {
  onlineLinkId?: string;
  student: CommunityProfileRecord;
}): Promise<StudySessionRecord | undefined> {
  if (input.onlineLinkId) {
    const response = await apiGetActiveStudySession(input.onlineLinkId);
    const session = response.data.session
      ? fromApiStudySession(response.data.session, input.student.id)
      : undefined;
    if (!session) return undefined;
    await inkoraDB.studySessions.put(session);
    return session;
  }

  const sessions = await inkoraDB.studySessions
    .where("studentProfileId")
    .equals(input.student.id)
    .toArray();
  const session = sessions
    .filter((item) => item.status === "active" || item.status === "paused")
    .sort((left, right) => right.createdAt - left.createdAt)[0];
  if (!session) return undefined;
  const recovered = { ...session, status: "paused" as const, updatedAt: Date.now() };
  await inkoraDB.studySessions.put(recovered);
  return recovered;
}

export async function saveStudySessionProgress(input: {
  onlineLinkId?: string;
  session: StudySessionRecord;
  elapsedSeconds: number;
  status: ApiStudySessionStatus;
}): Promise<StudySessionRecord> {
  if (input.onlineLinkId) {
    const response = await apiUpdateStudySession(input.session.id, {
      elapsedSeconds: input.elapsedSeconds,
      status: input.status
    });
    const updated = fromApiStudySession(response.data, input.session.studentProfileId);
    await inkoraDB.studySessions.put(updated);
    const cell = await inkoraDB.planCells.get(updated.cellId);
    const prior = input.session.elapsedSeconds;
    if (cell) {
      await updateCachedStudyTime(
        updated.cellId,
        Math.max(0, (cell.actualStudySeconds ?? 0) + updated.elapsedSeconds - prior)
      );
    }
    return updated;
  }

  const updated: StudySessionRecord = {
    ...input.session,
    elapsedSeconds: Math.max(input.session.elapsedSeconds, input.elapsedSeconds),
    status: input.status,
    updatedAt: Date.now(),
    endedAt: input.status === "completed" || input.status === "stopped" ? Date.now() : undefined
  };
  await inkoraDB.studySessions.put(updated);
  await updateLocalStudyTime(updated.cellId);
  return updated;
}

export async function cacheStudyPlanCell(cell: PlanCellRecord): Promise<void> {
  await inkoraDB.planCells.put(cell);
}
