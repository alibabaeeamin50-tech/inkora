import type {
  PlannerCellAnimation,
  PlannerTextStyle,
  PlanCellRecord,
  PlanColumnRecord,
  PlanRowRecord,
  TaskMoveRequestRecord,
  WeeklyPlanRecord
} from "../../../storage/models/storage.types";
import type {
  ApiStudyPlan,
  ApiStudyPlanCell,
  ApiStudyPlanColumn,
  ApiStudyPlanMoveRequest,
  ApiStudyPlanRow
} from "../../../../services/api/studyPlanApi";
import type { PersianWeekInfo } from "../utils/persianWeek";

export interface StudyPlanContext {
  linkId: string;
  week: PersianWeekInfo;
  advisorProfileId: string;
  studentProfileId: string;
}

interface StudyCellPayload {
  iconName?: string;
  iconColor?: string;
  iconAnimation?: PlannerCellAnimation;
  iconSize?: number;
  iconPosition?: "start" | "center" | "end";
  textStyle?: PlannerTextStyle;
}

function parseTimestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function readPayload(payload: Record<string, unknown> | undefined): StudyCellPayload {
  if (!payload) return {};
  return {
    iconName: typeof payload.iconName === "string" ? payload.iconName : undefined,
    iconColor: typeof payload.iconColor === "string" ? payload.iconColor : undefined,
    iconAnimation: typeof payload.iconAnimation === "string"
      ? payload.iconAnimation as PlannerCellAnimation
      : undefined,
    iconSize: typeof payload.iconSize === "number" ? payload.iconSize : undefined,
    iconPosition: payload.iconPosition === "start" || payload.iconPosition === "center" || payload.iconPosition === "end"
      ? payload.iconPosition
      : undefined,
    textStyle: typeof payload.textStyle === "object" && payload.textStyle !== null
      ? payload.textStyle as PlannerTextStyle
      : undefined
  };
}

export function buildStudyCellPayload(cell: StudyCellPayload): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (cell.iconName) payload.iconName = cell.iconName;
  if (cell.iconColor) payload.iconColor = cell.iconColor;
  if (cell.iconAnimation) payload.iconAnimation = cell.iconAnimation;
  if (typeof cell.iconSize === "number") payload.iconSize = cell.iconSize;
  if (cell.iconPosition) payload.iconPosition = cell.iconPosition;
  if (cell.textStyle) payload.textStyle = cell.textStyle;
  return payload;
}

export function mapStudyPlan(context: StudyPlanContext, server: ApiStudyPlan): WeeklyPlanRecord {
  return {
    id: server.plan.id,
    advisorProfileId: context.advisorProfileId,
    studentProfileId: context.studentProfileId,
    weekId: server.plan.week_id || context.week.weekId,
    weekStartIso: context.week.weekStartIso,
    weekEndIso: context.week.weekEndIso,
    persianWeekLabel: context.week.label,
    createdAt: parseTimestamp(server.plan.created_at) || Date.now(),
    updatedAt: Date.now()
  };
}

export function mapStudyPlanColumn(planId: string, column: ApiStudyPlanColumn): PlanColumnRecord {
  return {
    id: column.id,
    planId,
    title: column.title,
    position: column.position,
    persianDayDate: column.persian_day_date ?? undefined,
    isoDate: column.iso_date ?? undefined,
    dayIndex: column.day_index ?? undefined,
    createdAt: parseTimestamp(column.created_at),
    updatedAt: parseTimestamp(column.updated_at)
  };
}

export function mapStudyPlanRow(planId: string, row: ApiStudyPlanRow): PlanRowRecord {
  return {
    id: row.id,
    planId,
    title: row.title,
    position: row.position,
    createdAt: parseTimestamp(row.created_at),
    updatedAt: parseTimestamp(row.updated_at)
  };
}

export function mapStudyPlanCell(planId: string, cell: ApiStudyPlanCell): PlanCellRecord {
  const payload = readPayload(cell.payload);
  return {
    id: cell.id,
    planId,
    columnId: cell.column_id,
    rowId: cell.row_id,
    title: cell.title,
    description: cell.description ?? "",
    isTask: Boolean(cell.isTask),
    isCompleted: Boolean(cell.isCompleted),
    isLocked: Boolean(cell.isLocked),
    highlight: cell.highlight ?? "",
    iconName: payload.iconName,
    iconColor: payload.iconColor,
    iconAnimation: payload.iconAnimation,
    iconSize: payload.iconSize,
    iconPosition: payload.iconPosition,
    textStyle: payload.textStyle,
    actualStudySeconds: cell.actual_study_seconds ?? 0,
    createdAt: parseTimestamp(cell.created_at),
    updatedAt: parseTimestamp(cell.updated_at)
  };
}

export function mapMoveRequest(
  planId: string,
  advisorProfileId: string,
  request: ApiStudyPlanMoveRequest
): TaskMoveRequestRecord {
  return {
    id: request.id,
    planId,
    cellId: request.cell_id,
    studentProfileId: request.student_user_id,
    advisorProfileId,
    proposedColumnId: request.proposed_column_id,
    proposedRowId: request.proposed_row_id,
    note: request.note ?? "",
    status: request.status,
    reviewedAt: request.reviewed_at ? parseTimestamp(request.reviewed_at) : undefined,
    reviewNote: request.review_note ?? undefined,
    createdAt: parseTimestamp(request.created_at),
    updatedAt: parseTimestamp(request.updated_at)
  };
}
