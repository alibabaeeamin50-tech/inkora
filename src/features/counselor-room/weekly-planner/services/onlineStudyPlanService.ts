import type { Table } from "dexie";

import { inkoraDB } from "../../../storage/db/inkora.db";
import type {
  PlanCellRecord,
  PlanColumnRecord,
  PlanRowRecord,
  TaskMoveRequestRecord,
  TaskMoveRequestStatus,
  WeeklyPlanRecord
} from "../../../storage/models/storage.types";
import {
  apiCreateStudyPlanCell,
  apiCreateStudyPlanColumn,
  apiCreateStudyPlanMoveRequest,
  apiCreateStudyPlanRow,
  apiDeleteStudyPlanCell,
  apiDeleteStudyPlanColumn,
  apiDeleteStudyPlanRow,
  apiGetStudyPlan,
  apiListStudyPlanMoveRequests,
  apiMoveStudyPlanCell,
  apiReviewStudyPlanMoveRequest,
  apiUpdateStudyPlanCell,
  apiUpdateStudyPlanColumn,
  apiUpdateStudyPlanRow
} from "../../../../services/api/studyPlanApi";
import {
  buildStudyCellPayload,
  mapMoveRequest,
  mapStudyPlan,
  mapStudyPlanCell,
  mapStudyPlanColumn,
  mapStudyPlanRow,
  type StudyPlanContext
} from "./onlineStudyPlanMapper";

const inFlightStudyPlanSyncs = new Map<string, Promise<WeeklyPlanRecord>>();

async function replacePlanRecords<T extends { id: string }>(
  table: Table<T, string>,
  planId: string,
  records: T[]
): Promise<void> {
  const existingIds = await table.where("planId").equals(planId).primaryKeys() as string[];
  const nextIds = new Set(records.map((record) => record.id));
  const staleIds = existingIds.filter((id) => !nextIds.has(id));
  if (staleIds.length) await table.bulkDelete(staleIds);
  if (records.length) await table.bulkPut(records);
}

export function syncOnlineStudyPlan(context: StudyPlanContext): Promise<WeeklyPlanRecord> {
  const key = `${context.linkId}:${context.week.weekStartIso}`;
  const inFlight = inFlightStudyPlanSyncs.get(key);
  if (inFlight) return inFlight;
  const pending = loadOnlineStudyPlan(context);
  inFlightStudyPlanSyncs.set(key, pending);
  return pending.finally(() => {
    if (inFlightStudyPlanSyncs.get(key) === pending) inFlightStudyPlanSyncs.delete(key);
  });
}

async function loadOnlineStudyPlan(context: StudyPlanContext): Promise<WeeklyPlanRecord> {
  const [planResponse, moveRequestResponse] = await Promise.all([
    apiGetStudyPlan(context.linkId, context.week.weekStartIso),
    apiListStudyPlanMoveRequests(context.linkId, context.week.weekStartIso)
      .catch(() => ({ data: [] }))
  ]);
  const server = planResponse.data;
  const record = mapStudyPlan(context, server);
  const planId = record.id;
  const columns = server.columns.map((column) => mapStudyPlanColumn(planId, column));
  const rows = server.rows.map((row) => mapStudyPlanRow(planId, row));
  const cells = server.cells.map((cell) => mapStudyPlanCell(planId, cell));
  const moveRequests = moveRequestResponse.data.map((request) =>
    mapMoveRequest(planId, context.advisorProfileId, request)
  );

  await inkoraDB.transaction(
    "rw",
    [
      inkoraDB.weeklyPlans,
      inkoraDB.planColumns,
      inkoraDB.planRows,
      inkoraDB.planCells,
      inkoraDB.taskMoveRequests
    ],
    async () => {
      await inkoraDB.weeklyPlans.put(record);
      await replacePlanRecords(inkoraDB.planColumns, planId, columns);
      await replacePlanRecords(inkoraDB.planRows, planId, rows);
      await replacePlanRecords(inkoraDB.planCells, planId, cells);
      await replacePlanRecords(inkoraDB.taskMoveRequests, planId, moveRequests);
    }
  );
  return record;
}

export async function saveOnlineStudyPlanCell(input: {
  cell: PlanCellRecord;
  isAdvisor: boolean;
}): Promise<void> {
  const { cell } = input;
  await apiUpdateStudyPlanCell(
    cell.id,
    input.isAdvisor
      ? {
          title: cell.title.trim() || undefined,
          description: cell.description,
          isTask: cell.isTask,
          isCompleted: cell.isCompleted,
          isLocked: cell.isLocked,
          highlight: cell.highlight,
          payload: buildStudyCellPayload(cell)
        }
      : { isCompleted: cell.isCompleted }
  );
  await inkoraDB.planCells.put({ ...cell, updatedAt: Date.now() });
}

export async function createOnlineStudyPlanCell(input: {
  linkId: string;
  weekStartIso: string;
  planId: string;
  cell: Omit<PlanCellRecord, "id" | "createdAt" | "updatedAt">;
}): Promise<void> {
  const title = input.cell.title.trim();
  if (!title) throw new Error("عنوان خانه را وارد کنید.");
  const created = await apiCreateStudyPlanCell(input.linkId, {
    weekStart: input.weekStartIso,
    columnId: input.cell.columnId,
    rowId: input.cell.rowId,
    title,
    description: input.cell.description,
    isTask: input.cell.isTask,
    isCompleted: input.cell.isCompleted,
    isLocked: input.cell.isLocked,
    highlight: input.cell.highlight,
    payload: buildStudyCellPayload(input.cell)
  });
  const now = Date.now();
  await inkoraDB.planCells.put({
    ...input.cell,
    id: created.data.id,
    planId: input.planId,
    createdAt: now,
    updatedAt: now
  });
}

export async function deleteOnlineStudyPlanCell(cellId: string): Promise<void> {
  await apiDeleteStudyPlanCell(cellId);
  await inkoraDB.planCells.delete(cellId);
}

export async function moveOnlineStudyPlanCell(
  cell: PlanCellRecord,
  columnId: string,
  rowId: string
): Promise<void> {
  await apiMoveStudyPlanCell(cell.id, { columnId, rowId });
  await inkoraDB.planCells.put({
    ...cell,
    columnId,
    rowId,
    updatedAt: Date.now()
  });
}

export async function createOnlineStudyPlanColumn(input: {
  linkId: string;
  planId: string;
  weekStartIso: string;
  title: string;
}): Promise<void> {
  const created = await apiCreateStudyPlanColumn(input.linkId, {
    weekStart: input.weekStartIso,
    title: input.title
  });
  await inkoraDB.planColumns.put(mapStudyPlanColumn(input.planId, created.data));
}

export async function updateOnlineStudyPlanColumn(column: PlanColumnRecord, title: string): Promise<void> {
  await apiUpdateStudyPlanColumn(column.id, { title });
  await inkoraDB.planColumns.put({ ...column, title, updatedAt: Date.now() });
}

export async function deleteOnlineStudyPlanColumn(columnId: string): Promise<void> {
  await apiDeleteStudyPlanColumn(columnId);
  await inkoraDB.transaction("rw", inkoraDB.planColumns, inkoraDB.planCells, async () => {
    await inkoraDB.planCells.where("columnId").equals(columnId).delete();
    await inkoraDB.planColumns.delete(columnId);
  });
}

export async function createOnlineStudyPlanRow(input: {
  linkId: string;
  planId: string;
  weekStartIso: string;
  title: string;
}): Promise<void> {
  const created = await apiCreateStudyPlanRow(input.linkId, {
    weekStart: input.weekStartIso,
    title: input.title
  });
  await inkoraDB.planRows.put(mapStudyPlanRow(input.planId, created.data));
}

export async function updateOnlineStudyPlanRow(row: PlanRowRecord, title: string): Promise<void> {
  await apiUpdateStudyPlanRow(row.id, { title });
  await inkoraDB.planRows.put({ ...row, title, updatedAt: Date.now() });
}

export async function deleteOnlineStudyPlanRow(rowId: string): Promise<void> {
  await apiDeleteStudyPlanRow(rowId);
  await inkoraDB.transaction("rw", inkoraDB.planRows, inkoraDB.planCells, async () => {
    await inkoraDB.planCells.where("rowId").equals(rowId).delete();
    await inkoraDB.planRows.delete(rowId);
  });
}

export async function requestOnlineStudyPlanMove(input: {
  linkId: string;
  weekStartIso: string;
  planId: string;
  advisorProfileId: string;
  studentProfileId: string;
  cell: PlanCellRecord;
  columnId: string;
  rowId: string;
  note: string;
}): Promise<void> {
  const created = await apiCreateStudyPlanMoveRequest(input.linkId, {
    weekStart: input.weekStartIso,
    cellId: input.cell.id,
    columnId: input.columnId,
    rowId: input.rowId,
    note: input.note.trim()
  });
  const now = Date.now();
  const request: TaskMoveRequestRecord = {
    id: created.data.id,
    planId: input.planId,
    cellId: input.cell.id,
    studentProfileId: input.studentProfileId,
    advisorProfileId: input.advisorProfileId,
    proposedColumnId: input.columnId,
    proposedRowId: input.rowId,
    note: input.note.trim(),
    status: created.data.status as TaskMoveRequestStatus,
    createdAt: now,
    updatedAt: now
  };
  await inkoraDB.taskMoveRequests.put(request);
}

export async function reviewOnlineStudyPlanMove(
  request: TaskMoveRequestRecord,
  decision: "approved" | "rejected",
  note = ""
): Promise<void> {
  await apiReviewStudyPlanMoveRequest(request.id, { decision, note });
  const now = Date.now();
  await inkoraDB.transaction("rw", inkoraDB.taskMoveRequests, inkoraDB.planCells, async () => {
    await inkoraDB.taskMoveRequests.put({
      ...request,
      status: decision,
      reviewNote: note.trim(),
      reviewedAt: now,
      updatedAt: now
    });
    if (decision === "approved") {
      await inkoraDB.planCells.update(request.cellId, {
        columnId: request.proposedColumnId,
        rowId: request.proposedRowId,
        updatedAt: now
      });
    }
  });
}
