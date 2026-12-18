import type {
  MorningReportRecord,
  EndOfDayReportRecord,
  PlanCellRecord,
  PlanColumnRecord,
  PlanRowRecord,
  PlannerActivityLogRecord,
  ReportReviewRecord,
  TaskMoveRequestRecord,
  WeeklyPlanRecord
} from "../../../storage/models/storage.types";

export interface WeeklyPlannerRepository {
  getPlan(advisorProfileId: string, studentProfileId: string, weekId: string):
    Promise<WeeklyPlanRecord | undefined>;
  ensurePlan(
    advisorProfileId: string,
    studentProfileId: string,
    weekId: string,
    weekStartIso: string,
    weekEndIso: string,
    persianWeekLabel: string,
    dayColumns: Array<{ title: string; persianDayDate: string; isoDate: string; dayIndex: number }>
  ): Promise<WeeklyPlanRecord>;
  getColumns(planId: string): Promise<PlanColumnRecord[]>;
  getRows(planId: string): Promise<PlanRowRecord[]>;
  getCells(planId: string): Promise<PlanCellRecord[]>;
  saveColumn(column: PlanColumnRecord): Promise<void>;
  saveRow(row: PlanRowRecord): Promise<void>;
  deleteColumn(columnId: string): Promise<void>;
  deleteRow(rowId: string): Promise<void>;
  saveCell(cell: PlanCellRecord): Promise<void>;
  deleteCell(cellId: string): Promise<void>;
  getMoveRequestsForPlan(planId: string): Promise<TaskMoveRequestRecord[]>;
  saveMoveRequest(request: TaskMoveRequestRecord): Promise<void>;
  reviewMoveRequest(
    requestId: string,
    decision: "approved" | "rejected",
    reviewNote: string,
    reviewerProfileId: string
  ): Promise<TaskMoveRequestRecord>;
  getMorningReport(
    advisorProfileId: string,
    studentProfileId: string,
    reportDateIso: string
  ): Promise<MorningReportRecord | undefined>;
  getEndOfDayReport(advisorProfileId: string, studentProfileId: string, reportDateIso: string): Promise<EndOfDayReportRecord | undefined>;
  saveEndOfDayReport(report: EndOfDayReportRecord): Promise<void>;
  getEndOfDayReportsForAdvisor(advisorProfileId: string): Promise<EndOfDayReportRecord[]>;
  saveMorningReport(report: MorningReportRecord): Promise<void>;
  getMorningReportsForAdvisor(advisorProfileId: string): Promise<MorningReportRecord[]>;
  saveReportReview(review: ReportReviewRecord): Promise<void>;
  logActivity(activity: PlannerActivityLogRecord): Promise<void>;
  getActivityLogsForPlan(planId: string): Promise<PlannerActivityLogRecord[]>;
}
