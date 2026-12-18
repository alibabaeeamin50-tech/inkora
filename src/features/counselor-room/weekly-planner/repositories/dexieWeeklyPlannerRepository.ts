import { nanoid } from "nanoid";

import { inkoraDB } from "../../../storage/db/inkora.db";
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
import type { WeeklyPlannerRepository } from "./weeklyPlannerRepository";

export class DexieWeeklyPlannerRepository implements WeeklyPlannerRepository {
  async getPlan(
    advisorProfileId: string,
    studentProfileId: string,
    weekId: string
  ): Promise<WeeklyPlanRecord | undefined> {
    return inkoraDB.weeklyPlans
      .where("[advisorProfileId+studentProfileId+weekId]")
      .equals([advisorProfileId, studentProfileId, weekId])
      .first();
  }

  async ensurePlan(
    advisorProfileId: string,
    studentProfileId: string,
    weekId: string,
    weekStartIso: string,
    weekEndIso: string,
    persianWeekLabel: string,
    dayColumns: Array<{ title: string; persianDayDate: string; isoDate: string; dayIndex: number }>
  ): Promise<WeeklyPlanRecord> {
    return inkoraDB.transaction(
      "rw",
      [
        inkoraDB.weeklyPlans,
        inkoraDB.planColumns,
        inkoraDB.planRows,
        inkoraDB.planCells,
        inkoraDB.taskMoveRequests,
        inkoraDB.plannerActivityLogs
      ],
      async () => {
        const existing = await inkoraDB.weeklyPlans
          .where("[advisorProfileId+studentProfileId+weekId]")
          .equals([advisorProfileId, studentProfileId, weekId])
          .first();
        if (existing) {
          await this.ensureDefaultRows(existing.id);
          return existing;
        }

        const now = Date.now();
        const plan: WeeklyPlanRecord = {
          id: nanoid(),
          advisorProfileId,
          studentProfileId,
          weekId,
          weekStartIso,
          weekEndIso,
          persianWeekLabel,
          createdAt: now,
          updatedAt: now
        };
        await inkoraDB.weeklyPlans.add(plan);

        const columns = dayColumns.map((day, index): PlanColumnRecord => ({
          id: nanoid(),
          planId: plan.id,
          title: day.title,
          position: index,
          persianDayDate: day.persianDayDate,
          isoDate: day.isoDate,
          dayIndex: day.dayIndex,
          createdAt: now,
          updatedAt: now
        }));
        await inkoraDB.planColumns.bulkAdd(columns);
        await inkoraDB.planRows.bulkAdd(this.defaultRows(plan.id, now));
        await inkoraDB.plannerActivityLogs.add({
          id: nanoid(),
          actorProfileId: advisorProfileId,
          advisorProfileId,
          studentProfileId,
          planId: plan.id,
          entityType: "plan",
          entityId: plan.id,
          action: "برنامه هفتگی ایجاد شد",
          createdAt: now
        });
        return plan;
      }
    );
  }

  async getColumns(planId: string): Promise<PlanColumnRecord[]> {
    return inkoraDB.planColumns
      .where("planId")
      .equals(planId)
      .sortBy("position");
  }

  async getRows(planId: string): Promise<PlanRowRecord[]> {
    return inkoraDB.planRows.where("planId").equals(planId).sortBy("position");
  }

  private defaultRows(planId: string, now = Date.now()): PlanRowRecord[] {
    return ["۰۸:۰۰ تا ۱۰:۰۰", "۱۰:۰۰ تا ۱۲:۰۰", "۱۴:۰۰ تا ۱۶:۰۰", "۱۶:۰۰ تا ۱۸:۰۰"]
      .map((title, position) => ({
        id: `${planId}:${["start", "study", "practice", "review"][position]}`,
        planId,
        title,
        position,
        createdAt: now,
        updatedAt: now
      }));
  }

  private async ensureDefaultRows(planId: string): Promise<void> {
    const rows = await inkoraDB.planRows.where("planId").equals(planId).count();
    if (rows !== 0) return;
    const defaults = this.defaultRows(planId);
    await inkoraDB.planRows.bulkAdd(defaults);
    const legacyIds = ["start", "study", "practice", "review"];
    for (const [index, legacyId] of legacyIds.entries()) {
      const rowId = defaults[index].id;
      const cells = await inkoraDB.planCells
        .where("[planId+rowId]").equals([planId, legacyId]).toArray();
      for (const cell of cells) await inkoraDB.planCells.update(cell.id, { rowId });
      const requests = await inkoraDB.taskMoveRequests
        .where("planId").equals(planId).toArray();
      for (const request of requests) {
        if (request.proposedRowId === legacyId) {
          await inkoraDB.taskMoveRequests.update(request.id, { proposedRowId: rowId });
        }
      }
    }
  }

  async getCells(planId: string): Promise<PlanCellRecord[]> {
    return inkoraDB.planCells.where("planId").equals(planId).toArray();
  }

  async saveColumn(column: PlanColumnRecord): Promise<void> {
    await inkoraDB.planColumns.put(column);
  }

  async saveRow(row: PlanRowRecord): Promise<void> {
    await inkoraDB.planRows.put(row);
  }

  async deleteColumn(columnId: string): Promise<void> {
    await inkoraDB.transaction(
      "rw",
      inkoraDB.planColumns,
      inkoraDB.planCells,
      async () => {
        await inkoraDB.planCells.where("columnId").equals(columnId).delete();
        await inkoraDB.planColumns.delete(columnId);
      }
    );
  }

  async deleteRow(rowId: string): Promise<void> {
    await inkoraDB.transaction("rw", inkoraDB.planRows, inkoraDB.planCells, async () => {
      await inkoraDB.planCells.where("rowId").equals(rowId).delete();
      await inkoraDB.planRows.delete(rowId);
    });
  }

  async saveCell(cell: PlanCellRecord): Promise<void> {
    await inkoraDB.planCells.put(cell);
  }

  async deleteCell(cellId: string): Promise<void> {
    await inkoraDB.planCells.delete(cellId);
  }

  async getMoveRequestsForPlan(planId: string): Promise<TaskMoveRequestRecord[]> {
    return inkoraDB.taskMoveRequests
      .where("planId")
      .equals(planId)
      .reverse()
      .sortBy("createdAt");
  }

  async saveMoveRequest(request: TaskMoveRequestRecord): Promise<void> {
    await inkoraDB.taskMoveRequests.put(request);
  }

  async reviewMoveRequest(
    requestId: string,
    decision: "approved" | "rejected",
    reviewNote: string,
    reviewerProfileId: string
  ): Promise<TaskMoveRequestRecord> {
    return inkoraDB.transaction(
      "rw",
      inkoraDB.taskMoveRequests,
      inkoraDB.planCells,
      inkoraDB.planColumns,
      inkoraDB.planRows,
      inkoraDB.plannerActivityLogs,
      async () => {
        const request = await inkoraDB.taskMoveRequests.get(requestId);
        if (!request) throw new Error("درخواست جابه‌جایی پیدا نشد.");
        if (request.advisorProfileId !== reviewerProfileId) {
          throw new Error("فقط مشاور مرتبط می‌تواند این درخواست را بررسی کند.");
        }
        if (request.status !== "pending") {
          throw new Error("این درخواست قبلاً بررسی شده است.");
        }

        const now = Date.now();
        if (decision === "approved") {
          const targetColumn = await inkoraDB.planColumns.get(request.proposedColumnId);
          const cell = await inkoraDB.planCells.get(request.cellId);
          if (!targetColumn || targetColumn.planId !== request.planId) {
            throw new Error("ستون مقصد معتبر نیست.");
          }
          if (!cell) throw new Error("تسک موردنظر پیدا نشد.");
          if (cell.planId !== request.planId || cell.isLocked || !cell.isTask) {
            throw new Error("این تسک دیگر قابل جابه‌جایی نیست.");
          }
          const targetRow = await inkoraDB.planRows.get(request.proposedRowId);
          if (!targetRow || targetRow.planId !== request.planId) {
            throw new Error("بازه زمانی مقصد معتبر نیست.");
          }
          await inkoraDB.planCells.update(cell.id, {
            columnId: request.proposedColumnId,
            rowId: request.proposedRowId,
            updatedAt: now
          });
        }

        const reviewed: TaskMoveRequestRecord = {
          ...request,
          status: decision,
          reviewedAt: now,
          reviewNote: reviewNote.trim(),
          updatedAt: now
        };
        await inkoraDB.taskMoveRequests.put(reviewed);
        await inkoraDB.plannerActivityLogs.add({
          id: nanoid(),
          actorProfileId: reviewerProfileId,
          advisorProfileId: request.advisorProfileId,
          studentProfileId: request.studentProfileId,
          planId: request.planId,
          entityType: "move-request",
          entityId: request.id,
          action: decision === "approved" ? "درخواست جابه‌جایی تأیید شد" : "درخواست جابه‌جایی رد شد",
          details: reviewNote.trim() || undefined,
          createdAt: now
        });
        return reviewed;
      }
    );
  }

  async getMorningReport(
    advisorProfileId: string,
    studentProfileId: string,
    reportDateIso: string
  ): Promise<MorningReportRecord | undefined> {
    return inkoraDB.morningReports
      .where("[advisorProfileId+studentProfileId+reportDateIso]")
      .equals([advisorProfileId, studentProfileId, reportDateIso])
      .first();
  }

  async getEndOfDayReport(
    advisorProfileId: string,
    studentProfileId: string,
    reportDateIso: string
  ): Promise<EndOfDayReportRecord | undefined> {
    return inkoraDB.endOfDayReports
      .where("[advisorProfileId+studentProfileId+reportDateIso]")
      .equals([advisorProfileId, studentProfileId, reportDateIso])
      .first();
  }

  async saveEndOfDayReport(report: EndOfDayReportRecord): Promise<void> {
    await inkoraDB.transaction("rw", inkoraDB.endOfDayReports, async () => {
      const existing = await inkoraDB.endOfDayReports
        .where("[advisorProfileId+studentProfileId+reportDateIso]")
        .equals([report.advisorProfileId, report.studentProfileId, report.reportDateIso])
        .first();
      if (existing && (
        existing.id !== report.id ||
        existing.status !== "submitted" ||
        report.status === "submitted"
      )) {
        throw new Error("گزارش نهایی امروز قبلاً ثبت شده و قفل است.");
      }
      await inkoraDB.endOfDayReports.put(report);
    });
  }

  async getEndOfDayReportsForAdvisor(advisorProfileId: string): Promise<EndOfDayReportRecord[]> {
    return inkoraDB.endOfDayReports.where("advisorProfileId").equals(advisorProfileId)
      .reverse().sortBy("updatedAt");
  }

  async saveMorningReport(report: MorningReportRecord): Promise<void> {
    await inkoraDB.transaction(
      "rw",
      inkoraDB.morningReports,
      async () => {
        const existing = await inkoraDB.morningReports
          .where("[advisorProfileId+studentProfileId+reportDateIso]")
          .equals([report.advisorProfileId, report.studentProfileId, report.reportDateIso])
          .first();
        if (
          existing &&
          existing.status !== "not-submitted" &&
          report.status === "submitted"
        ) {
          throw new Error("گزارش صبحگاهی این روز قبلاً ثبت شده است.");
        }
        await inkoraDB.morningReports.put(report);
      }
    );
  }

  async getMorningReportsForAdvisor(advisorProfileId: string): Promise<MorningReportRecord[]> {
    return inkoraDB.morningReports
      .where("advisorProfileId")
      .equals(advisorProfileId)
      .reverse()
      .sortBy("updatedAt");
  }

  async saveReportReview(review: ReportReviewRecord): Promise<void> {
    await inkoraDB.reportReviews.put(review);
  }

  async logActivity(activity: PlannerActivityLogRecord): Promise<void> {
    await inkoraDB.plannerActivityLogs.add(activity);
  }

  async getActivityLogsForPlan(planId: string): Promise<PlannerActivityLogRecord[]> {
    return inkoraDB.plannerActivityLogs
      .where("planId")
      .equals(planId)
      .reverse()
      .sortBy("createdAt");
  }
}

export const weeklyPlannerRepository: WeeklyPlannerRepository =
  new DexieWeeklyPlannerRepository();
