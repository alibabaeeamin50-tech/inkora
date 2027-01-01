import { nanoid } from "nanoid";

import type {
  MorningReportRecord,
  EndOfDayReportRecord,
  StudentSatisfaction,
  PlanCellRecord,
  PlanColumnRecord,
  PlanRowRecord,
  TaskMoveRequestRecord,
  WeeklyPlanRecord,
  CommunityProfileRecord
} from "../../../storage/models/storage.types";
import { inkoraDB } from "../../../storage/db/inkora.db";
import { getPersianToday, getPersianWeekInfo } from "../utils/persianWeek";
import { weeklyPlannerRepository } from "../repositories/dexieWeeklyPlannerRepository";
import { apiCreateCounselorReport } from "../../../../services/api/counselorReportsApi";

function requireAdvisor(profile: CommunityProfileRecord): void {
  if (profile.role !== "advisor") {
    throw new Error("فقط مشاور می‌تواند این عملیات را انجام دهد.");
  }
}

function requireStudent(profile: CommunityProfileRecord): void {
  if (profile.role !== "student") {
    throw new Error("فقط محصل می‌تواند این عملیات را انجام دهد.");
  }
}

export async function openStudentWeek(
  advisorProfile: CommunityProfileRecord,
  studentProfile: CommunityProfileRecord,
  dateInput: Date | string = new Date()
): Promise<WeeklyPlanRecord> {
  requireAdvisor(advisorProfile);
  if (studentProfile.role !== "student") {
    throw new Error("محصل انتخاب‌شده معتبر نیست.");
  }
  const week = getPersianWeekInfo(dateInput);
  return weeklyPlannerRepository.ensurePlan(
    advisorProfile.id,
    studentProfile.id,
    week.weekId,
    week.weekStartIso,
    week.weekEndIso,
    week.label,
    week.days.map((day, index) => ({
      title: day.weekdayName,
      persianDayDate: day.persianDate,
      isoDate: day.isoDate,
      dayIndex: index
    }))
  );
}

export async function getStudentWeekForStudent(
  studentProfile: CommunityProfileRecord,
  advisorProfileId: string,
  dateInput: Date | string = new Date()
): Promise<WeeklyPlanRecord> {
  requireStudent(studentProfile);
  const week = getPersianWeekInfo(dateInput);
  return weeklyPlannerRepository.ensurePlan(
    advisorProfileId,
    studentProfile.id,
    week.weekId,
    week.weekStartIso,
    week.weekEndIso,
    week.label,
    week.days.map((day, index) => ({
      title: day.weekdayName,
      persianDayDate: day.persianDate,
      isoDate: day.isoDate,
      dayIndex: index
    }))
  );
}

export async function getWeeklyPlanData(planId: string) {
  const [columns, cells] = await Promise.all([
    weeklyPlannerRepository.getColumns(planId),
    weeklyPlannerRepository.getCells(planId)
  ]);
  return { columns, cells };
}

export async function createPlanColumn(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  title: string,
  persianDayDate?: string
): Promise<PlanColumnRecord> {
  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId) {
    throw new Error("این برنامه متعلق به مشاور دیگری است.");
  }
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("عنوان ستون را وارد کن.");
  const columns = await weeklyPlannerRepository.getColumns(plan.id);
  const column: PlanColumnRecord = {
    id: nanoid(),
    planId: plan.id,
    title: cleanTitle,
    position: columns.length,
    persianDayDate,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  await weeklyPlannerRepository.saveColumn(column);
  await weeklyPlannerRepository.logActivity({
    id: nanoid(),
    actorProfileId: actor.id,
    advisorProfileId: plan.advisorProfileId,
    studentProfileId: plan.studentProfileId,
    planId: plan.id,
    entityType: "column",
    entityId: column.id,
    action: "ستون جدید برنامه اضافه شد",
    details: cleanTitle,
    createdAt: Date.now()
  });
  return column;
}

export async function updatePlanColumn(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  column: PlanColumnRecord,
  patch: Partial<Pick<PlanColumnRecord, "title" | "position" | "persianDayDate" | "isoDate" | "dayIndex">>
): Promise<void> {
  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId || column.planId !== plan.id) {
    throw new Error("این ستون قابل ویرایش نیست.");
  }
  const next = {
    ...column,
    ...patch,
    title: patch.title?.trim() || column.title,
    updatedAt: Date.now()
  };
  if (!next.title) throw new Error("عنوان ستون نمی‌تواند خالی باشد.");
  await weeklyPlannerRepository.saveColumn(next);
  await weeklyPlannerRepository.logActivity({
    id: nanoid(),
    actorProfileId: actor.id,
    advisorProfileId: plan.advisorProfileId,
    studentProfileId: plan.studentProfileId,
    planId: plan.id,
    entityType: "column",
    entityId: column.id,
    action: "ستون برنامه ویرایش شد",
    createdAt: Date.now()
  });
}

export async function removePlanColumn(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  columnId: string
): Promise<void> {
  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId) throw new Error("این برنامه قابل مدیریت نیست.");
  const column = (await weeklyPlannerRepository.getColumns(plan.id))
    .find((item) => item.id === columnId);
  if (!column) throw new Error("ستون متعلق به این برنامه نیست.");
  await weeklyPlannerRepository.deleteColumn(columnId);
  await weeklyPlannerRepository.logActivity({
    id: nanoid(),
    actorProfileId: actor.id,
    advisorProfileId: plan.advisorProfileId,
    studentProfileId: plan.studentProfileId,
    planId: plan.id,
    entityType: "column",
    entityId: columnId,
    action: "ستون برنامه حذف شد",
    createdAt: Date.now()
  });
}

export async function createPlanRow(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  title: string
): Promise<PlanRowRecord> {
  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId) throw new Error("این برنامه قابل ویرایش نیست.");
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("زمان ردیف را وارد کنید.");
  const rows = await weeklyPlannerRepository.getRows(plan.id);
  const now = Date.now();
  const row: PlanRowRecord = {
    id: nanoid(), planId: plan.id, title: cleanTitle,
    position: rows.length, createdAt: now, updatedAt: now
  };
  await weeklyPlannerRepository.saveRow(row);
  await weeklyPlannerRepository.logActivity({
    id: nanoid(), actorProfileId: actor.id, advisorProfileId: plan.advisorProfileId,
    studentProfileId: plan.studentProfileId, planId: plan.id,
    entityType: "column", entityId: row.id, action: "بازه زمانی به برنامه اضافه شد",
    details: cleanTitle, createdAt: now
  });
  return row;
}

export async function updatePlanRow(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  row: PlanRowRecord,
  title: string
): Promise<void> {
  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId || row.planId !== plan.id) {
    throw new Error("این بازه زمانی قابل ویرایش نیست.");
  }
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("زمان ردیف را وارد کنید.");
  await weeklyPlannerRepository.saveRow({ ...row, title: cleanTitle, updatedAt: Date.now() });
}

export async function removePlanRow(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  rowId: string
): Promise<void> {
  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId) throw new Error("این برنامه قابل مدیریت نیست.");
  if (!(await weeklyPlannerRepository.getRows(plan.id)).some((row) => row.id === rowId)) {
    throw new Error("ردیف متعلق به این برنامه نیست.");
  }
  await weeklyPlannerRepository.deleteRow(rowId);
}

export async function savePlanCell(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  cell: PlanCellRecord
): Promise<void> {
  if (cell.planId !== plan.id) throw new Error("خانه متعلق به این برنامه نیست.");
  if (actor.role === "student") {
    requireStudent(actor);
    if (actor.id !== plan.studentProfileId) throw new Error("این برنامه متعلق به محصل دیگری است.");
    const current = (await weeklyPlannerRepository.getCells(plan.id))
      .find((item) => item.id === cell.id);
    if (!current) throw new Error("خانه پیدا نشد.");
    if (current.isLocked) throw new Error("این خانه قفل است و قابل تغییر نیست.");
    if (!current.isTask) throw new Error("فقط تسک‌ها وضعیت انجام دارند.");
    await weeklyPlannerRepository.saveCell({
      ...current,
      isCompleted: cell.isCompleted,
      updatedAt: Date.now()
    });
    await weeklyPlannerRepository.logActivity({
      id: nanoid(),
      actorProfileId: actor.id,
      advisorProfileId: plan.advisorProfileId,
      studentProfileId: plan.studentProfileId,
      planId: plan.id,
      entityType: "task",
      entityId: current.id,
      action: cell.isCompleted ? "تسک انجام شد" : "تسک به حالت انجام‌نشده برگشت",
      createdAt: Date.now()
    });
    return;
  }

  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId) throw new Error("این برنامه متعلق به مشاور دیگری است.");
  if (cell.id) {
    const current = (await weeklyPlannerRepository.getCells(plan.id))
      .find((item) => item.id === cell.id);
    if (!current) throw new Error("خانه متعلق به این برنامه نیست.");
  }
  const column = (await weeklyPlannerRepository.getColumns(plan.id))
    .find((item) => item.id === cell.columnId);
  if (!column) throw new Error("روز انتخاب‌شده متعلق به این برنامه نیست.");
  if (!(await weeklyPlannerRepository.getRows(plan.id)).some((row) => row.id === cell.rowId)) {
    throw new Error("بازه زمانی متعلق به این برنامه نیست.");
  }
  await weeklyPlannerRepository.saveCell({
    ...cell,
    updatedAt: Date.now()
  });
  await weeklyPlannerRepository.logActivity({
    id: nanoid(),
    actorProfileId: actor.id,
    advisorProfileId: plan.advisorProfileId,
    studentProfileId: plan.studentProfileId,
    planId: plan.id,
    entityType: cell.isTask ? "task" : "cell",
    entityId: cell.id,
    action: "خانه برنامه به‌روزرسانی شد",
    createdAt: Date.now()
  });
}

export async function createOrUpdatePlanCell(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  input: Omit<PlanCellRecord, "id" | "createdAt" | "updatedAt">
): Promise<PlanCellRecord> {
  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId) throw new Error("این برنامه قابل ویرایش نیست.");
  if (input.planId !== plan.id || !(await weeklyPlannerRepository.getColumns(plan.id))
    .some((column) => column.id === input.columnId) ||
    !(await weeklyPlannerRepository.getRows(plan.id)).some((row) => row.id === input.rowId)) {
    throw new Error("خانه باید به یکی از روزهای همین برنامه تعلق داشته باشد.");
  }
  const now = Date.now();
  const cell: PlanCellRecord = {
    ...input,
    id: nanoid(),
    createdAt: now,
    updatedAt: now
  };
  await weeklyPlannerRepository.saveCell(cell);
  return cell;
}

export async function deletePlanCell(
  actor: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  cellId: string
): Promise<void> {
  requireAdvisor(actor);
  if (actor.id !== plan.advisorProfileId) throw new Error("این برنامه قابل ویرایش نیست.");
  if (!(await weeklyPlannerRepository.getCells(plan.id)).some((cell) => cell.id === cellId)) {
    throw new Error("خانه متعلق به این برنامه نیست.");
  }
  await weeklyPlannerRepository.deleteCell(cellId);
}

export async function requestTaskMove(
  student: CommunityProfileRecord,
  plan: WeeklyPlanRecord,
  cell: PlanCellRecord,
  proposedColumnId: string,
  proposedRowId: string,
  note: string,
  proposedWeekId?: string
): Promise<TaskMoveRequestRecord> {
  requireStudent(student);
  if (student.id !== plan.studentProfileId) throw new Error("این برنامه متعلق به محصل دیگری است.");
  if (cell.isLocked) throw new Error("تسک قفل‌شده قابل جابه‌جایی نیست.");
  if (!cell.isTask) throw new Error("فقط خانه‌های تسک قابل جابه‌جایی هستند.");
  if (!(await weeklyPlannerRepository.getCells(plan.id)).some((item) => item.id === cell.id)) {
    throw new Error("تسک متعلق به این برنامه نیست.");
  }
  if (!(await weeklyPlannerRepository.getColumns(plan.id)).some((column) => column.id === proposedColumnId) ||
      !(await weeklyPlannerRepository.getRows(plan.id)).some((row) => row.id === proposedRowId)) {
    throw new Error("روز یا بازه زمانی مقصد معتبر نیست.");
  }
  const now = Date.now();
  const request: TaskMoveRequestRecord = {
    id: nanoid(),
    planId: plan.id,
    cellId: cell.id,
    studentProfileId: student.id,
    advisorProfileId: plan.advisorProfileId,
    proposedColumnId,
    proposedRowId,
    proposedWeekId,
    note: note.trim(),
    status: "pending",
    createdAt: now,
    updatedAt: now
  };
  await weeklyPlannerRepository.saveMoveRequest(request);
  await weeklyPlannerRepository.logActivity({
    id: nanoid(),
    actorProfileId: student.id,
    advisorProfileId: plan.advisorProfileId,
    studentProfileId: student.id,
    planId: plan.id,
    entityType: "move-request",
    entityId: request.id,
    action: "درخواست جابه‌جایی تسک ثبت شد",
    details: note.trim() || undefined,
    createdAt: now
  });
  return request;
}

export async function reviewTaskMove(
  advisor: CommunityProfileRecord,
  requestId: string,
  decision: "approved" | "rejected",
  reviewNote = ""
): Promise<TaskMoveRequestRecord> {
  requireAdvisor(advisor);
  return weeklyPlannerRepository.reviewMoveRequest(
    requestId,
    decision,
    reviewNote,
    advisor.id
  );
}

export async function submitMorningReport(
  student: CommunityProfileRecord,
  advisorProfileId: string,
  body: string
): Promise<MorningReportRecord> {
  requireStudent(student);
  const cleanBody = body.trim();
  if (!cleanBody) throw new Error("متن گزارش صبحگاهی را وارد کنید.");
  const today = getPersianToday();
  const existing = await weeklyPlannerRepository.getMorningReport(
    advisorProfileId,
    student.id,
    today.isoDate
  );
  if (existing && existing.status !== "not-submitted") {
    throw new Error("گزارش صبحگاهی امروز قبلاً ثبت شده است.");
  }
  const now = Date.now();
  const report: MorningReportRecord = {
    id: existing?.id ?? nanoid(),
    advisorProfileId,
    studentProfileId: student.id,
    reportDateIso: today.isoDate,
    persianDateLabel: today.label,
    status: "submitted",
    body: cleanBody,
    submittedAt: now,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now
  };
  await weeklyPlannerRepository.saveMorningReport(report);
  await weeklyPlannerRepository.logActivity({
    id: nanoid(),
    actorProfileId: student.id,
    advisorProfileId,
    studentProfileId: student.id,
    entityType: "morning-report",
    entityId: report.id,
    action: "گزارش صبحگاهی ثبت شد",
    details: cleanBody,
    createdAt: now
  });
  return report;
}

export async function reviewMorningReport(
  advisor: CommunityProfileRecord,
  report: MorningReportRecord,
  decision: "approved" | "rejected",
  note = ""
): Promise<MorningReportRecord> {
  requireAdvisor(advisor);
  if (advisor.id !== report.advisorProfileId) {
    throw new Error("این گزارش متعلق به مشاور دیگری است.");
  }
  if (report.status !== "submitted") {
    throw new Error("فقط گزارش‌های ثبت‌شده قابل بررسی هستند.");
  }
  const now = Date.now();
  const reviewed: MorningReportRecord = {
    ...report,
    status: decision,
    reviewedAt: now,
    reviewNote: note.trim(),
    updatedAt: now
  };
  await weeklyPlannerRepository.saveMorningReport(reviewed);
  await weeklyPlannerRepository.saveReportReview({
    id: nanoid(),
    reportId: report.id,
    advisorProfileId: advisor.id,
    studentProfileId: report.studentProfileId,
    decision,
    note: note.trim(),
    createdAt: now
  });
  return reviewed;
}

export function isEndOfDayReportOpen(now = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const minutes = value("hour") * 60 + value("minute");
  return minutes >= 20 * 60 && minutes < 23 * 60;
}

export async function submitEndOfDayReport(
  student: CommunityProfileRecord,
  advisorProfileId: string,
  planId: string,
  input: {
    testCount: number;
    writtenQuestionCount: number;
    satisfaction: StudentSatisfaction;
    weakness: string;
    voiceNote: Blob;
    voiceMimeType: string;
    voiceDurationMs: number;
  },
  onlineLinkId?: string
): Promise<EndOfDayReportRecord> {
  requireStudent(student);
  if (!isEndOfDayReportOpen()) throw new Error("ثبت گزارش نهایی فقط از ساعت ۲۰ تا پیش از ۲۳ امکان‌پذیر است.");
  if (!input.voiceNote.size) throw new Error("برای توضیح عملکرد تسک‌ها، فایل صوتی ضبط کنید.");
  if (!Number.isInteger(input.testCount) || input.testCount < 0 ||
      !Number.isInteger(input.writtenQuestionCount) || input.writtenQuestionCount < 0) {
    throw new Error("تعداد سؤال‌ها باید عدد صحیح و صفر یا بیشتر باشد.");
  }
  const today = getPersianToday();
  const week = getPersianWeekInfo();
  const plan = await weeklyPlannerRepository.getPlan(advisorProfileId, student.id, week.weekId);
  if (!plan || plan.id !== planId) throw new Error("برنامه امروز پیدا نشد؛ صفحه را تازه‌سازی کنید.");
  const [columns, rows, cells] = await Promise.all([
    weeklyPlannerRepository.getColumns(plan.id),
    weeklyPlannerRepository.getRows(plan.id),
    weeklyPlannerRepository.getCells(plan.id)
  ]);
  const todayColumn = columns.find((column) => column.isoDate === today.isoDate);
  if (!todayColumn) throw new Error("روز جاری در برنامه هفتگی پیدا نشد.");
  const rowById = new Map(rows.map((row) => [row.id, row.title]));
  const todayTasks = cells
    .filter((cell) => cell.columnId === todayColumn.id && cell.isTask && !cell.isLocked);
  const completedTasks = todayTasks
    .filter((cell) => cell.isCompleted)
    .map((cell) => ({
      cellId: cell.id,
      title: cell.title,
      dayTitle: todayColumn.title,
      timeTitle: rowById.get(cell.rowId) ?? "زمان ثبت نشده",
      studySeconds: cell.actualStudySeconds ?? 0
    }));
  const [gradedAttempts, approvedManualResults] = await Promise.all([
    inkoraDB.examAttempts.where("studentProfileId").equals(student.id).toArray(),
    inkoraDB.manualExamResults.where("studentProfileId").equals(student.id).toArray()
  ]);
  const dateInTehran = (timestamp: number) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Tehran"
    }).formatToParts(new Date(timestamp));
    const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  };
  const dailyAttempts = gradedAttempts.filter((attempt) =>
    attempt.status === "graded" && dateInTehran(attempt.startedAt) === today.isoDate
  );
  const dailyManualResults = approvedManualResults.filter((result) =>
    result.status === "approved" && dateInTehran(result.submittedAt) === today.isoDate
  );
  const dailyExams = await inkoraDB.exams.bulkGet(dailyAttempts.map((attempt) => attempt.examId));
  const examResults = [
    ...dailyAttempts.map((attempt, index) => ({
      examId: attempt.examId,
      title: dailyExams[index]?.title ?? "آزمون سامانه",
      questionCount: dailyExams[index]?.deliveryMode === "image-sheet" ? (dailyExams[index]?.answerSheetLayout?.length ?? 0) : dailyExams[index]?.questionIds.length ?? 0,
      percent: attempt.percent ?? 0,
      correctCount: attempt.correctCount, wrongCount: attempt.wrongCount, blankCount: attempt.blankCount,
      recordedAt: attempt.reviewedAt ?? attempt.submittedAt ?? attempt.startedAt
    })),
    ...dailyManualResults.map((result) => ({
      examId: `manual-${result.id}`, title: result.examTitle,
      questionCount: result.questionCount, percent: result.percent,
      correctCount: result.correctCount, wrongCount: result.wrongCount, blankCount: result.blankCount,
      recordedAt: result.reviewedAt ?? result.submittedAt
    }))
  ];
  const now = Date.now();
  const report: EndOfDayReportRecord = {
    id: nanoid(), advisorProfileId, studentProfileId: student.id, planId: plan.id,
    reportDateIso: today.isoDate, persianDateLabel: today.label,
    testCount: input.testCount, writtenQuestionCount: input.writtenQuestionCount,
    satisfaction: input.satisfaction, weakness: input.weakness.trim(),
    completedTasks,
    totalStudySeconds: todayTasks.reduce((total, cell) => total + (cell.actualStudySeconds ?? 0), 0),
    examResults, voiceNote: input.voiceNote, voiceMimeType: input.voiceMimeType,
    voiceDurationMs: input.voiceDurationMs, status: "submitted",
    submittedAt: now, createdAt: now, updatedAt: now
  };
  if (onlineLinkId) {
    const response = await apiCreateCounselorReport(onlineLinkId, "final", today.isoDate, {
      planId: report.planId,
      persianDateLabel: report.persianDateLabel,
      testCount: report.testCount,
      writtenQuestionCount: report.writtenQuestionCount,
      satisfaction: report.satisfaction,
      weakness: report.weakness,
      completedTasks: report.completedTasks,
      totalStudySeconds: report.totalStudySeconds,
      examResults: report.examResults
    });
    report.remoteReportId = response.data.id;
  }
  await weeklyPlannerRepository.saveEndOfDayReport(report);
  await weeklyPlannerRepository.logActivity({
    id: nanoid(), actorProfileId: student.id, advisorProfileId,
    studentProfileId: student.id, planId: plan.id,
    entityType: "end-of-day-report", entityId: report.id,
    action: "گزارش نهایی روز ارسال شد", createdAt: now
  });
  return report;
}

export async function reviewEndOfDayReport(
  advisor: CommunityProfileRecord,
  report: EndOfDayReportRecord,
  decision: "approved" | "rejected",
  note = ""
): Promise<EndOfDayReportRecord> {
  requireAdvisor(advisor);
  if (advisor.id !== report.advisorProfileId) throw new Error("این گزارش متعلق به مشاور دیگری است.");
  if (report.status !== "submitted") throw new Error("این گزارش قبلاً بررسی شده است.");
  const reviewed: EndOfDayReportRecord = {
    ...report, status: decision, reviewNote: note.trim(), reviewedAt: Date.now(), updatedAt: Date.now()
  };
  await weeklyPlannerRepository.saveEndOfDayReport(reviewed);
  return reviewed;
}

export async function getDailyTaskProgress(
  planId: string,
  isoDate: string
): Promise<{
  total: number;
  completed: number;
  remaining: number;
  percentage: number;
}> {
  const [columns, cells] = await Promise.all([
    weeklyPlannerRepository.getColumns(planId),
    weeklyPlannerRepository.getCells(planId)
  ]);
  const normalizedIsoDate = isoDate.trim();
  const day = columns.find((column) =>
    column.isoDate === normalizedIsoDate ||
    (!column.isoDate && column.persianDayDate &&
      getPersianToday().label === column.persianDayDate)
  );
  const dayColumnId = day?.id;
  const todayTasks = dayColumnId
    ? cells.filter((cell) => cell.isTask && !cell.isLocked && cell.columnId === dayColumnId)
    : [];
  const completed = todayTasks.filter((cell) => cell.isCompleted).length;
  const total = todayTasks.length;
  return {
    total,
    completed,
    remaining: total - completed,
    percentage: total === 0 ? 0 : Math.round((completed / total) * 100)
  };
}
