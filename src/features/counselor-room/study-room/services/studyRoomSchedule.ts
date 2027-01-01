import type { PlanCellRecord, PlanColumnRecord, PlanRowRecord } from "../../../storage/models/storage.types";

export interface ScheduledStudyTask {
  cell: PlanCellRecord;
  day: PlanColumnRecord;
  time: PlanRowRecord;
  startMinute: number;
  endMinute: number;
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - "۰".charCodeAt(0)))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - "٠".charCodeAt(0)));
}

export function parseStudyTimeRange(value: string): { startMinute: number; endMinute: number } | null {
  const normalized = normalizeDigits(value);
  const match = normalized.match(/(\d{1,2})(?::(\d{2}))?\s*(?:تا|[-–—])\s*(\d{1,2})(?::(\d{2}))?/);
  if (!match) return null;
  const startHour = Number(match[1]);
  const startMinutePart = Number(match[2] ?? 0);
  const endHour = Number(match[3]);
  const endMinutePart = Number(match[4] ?? 0);
  if (
    startHour > 23 || endHour > 24 ||
    startMinutePart > 59 || endMinutePart > 59 ||
    (endHour === 24 && endMinutePart !== 0)
  ) return null;
  const startMinute = startHour * 60 + startMinutePart;
  let endMinute = endHour * 60 + endMinutePart;
  if (endMinute <= startMinute) endMinute += 24 * 60;
  return { startMinute, endMinute };
}

export function buildScheduledStudyTasks(
  cells: PlanCellRecord[],
  columns: PlanColumnRecord[],
  rows: PlanRowRecord[]
): ScheduledStudyTask[] {
  const columnsById = new Map(columns.map((column) => [column.id, column]));
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  return cells.flatMap((cell) => {
    if (!cell.isTask || cell.isLocked) return [];
    const day = columnsById.get(cell.columnId);
    const time = rowsById.get(cell.rowId);
    const range = time ? parseStudyTimeRange(time.title) : null;
    if (!day || !time || !range) return [];
    return [{ cell, day, time, ...range }];
  }).sort((left, right) =>
    (left.day.isoDate ?? "").localeCompare(right.day.isoDate ?? "") ||
    left.startMinute - right.startMinute
  );
}

export function getTehranDateTime(now = new Date()): { isoDate: string; minuteOfDay: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "0";
  return {
    isoDate: `${value("year")}-${value("month")}-${value("day")}`,
    minuteOfDay: Number(value("hour")) * 60 + Number(value("minute"))
  };
}

export function findCurrentStudyTask(
  tasks: ScheduledStudyTask[],
  now = new Date()
): ScheduledStudyTask | undefined {
  const current = getTehranDateTime(now);
  return tasks.find((task) =>
    task.day.isoDate === current.isoDate &&
    task.startMinute <= current.minuteOfDay &&
    current.minuteOfDay < task.endMinute
  );
}

export function getScheduledTaskSeconds(task: ScheduledStudyTask, now = new Date()): number {
  const current = getTehranDateTime(now);
  if (task.day.isoDate === current.isoDate &&
      task.startMinute <= current.minuteOfDay &&
      current.minuteOfDay < task.endMinute) {
    return Math.max(1, (task.endMinute - current.minuteOfDay) * 60);
  }
  return Math.max(1, (task.endMinute - task.startMinute) * 60);
}
