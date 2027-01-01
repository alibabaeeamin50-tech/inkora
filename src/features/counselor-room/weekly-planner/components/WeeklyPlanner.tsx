import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import {
  Mic,
  Pause,
  Play,
  Square,
  Smile,
  Meh,
  Frown,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  LockKeyhole,
  MoreVertical,
  Palette,
  Pencil,
  Plus,
  Send,
  Trash2,
  UnlockKeyhole,
  X
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";

import type {
  CommunityProfileRecord,
  CompletedTaskSnapshot,
  EndOfDayReportRecord,
  ExamResultSnapshot,
  MorningReportRecord,
  PlanCellRecord,
  PlanColumnRecord,
  PlanRowRecord,
  StudentSatisfaction,
  TaskMoveRequestRecord,
  WeeklyPlanRecord
} from "../../../storage/models/storage.types";
import { inkoraDB } from "../../../storage/db/inkora.db";
import { IconGlyph } from "../../../icons/components/IconGlyph";
import { IconPickerDialog, type IconPickerSelection } from "../../../icons/components/IconPickerDialog";
import { getPersianToday, getPersianWeekInfo } from "../utils/persianWeek";
import { useAudioRecorder } from "../../../audio/hooks/useAudioRecorder";
import { formatAudioDuration } from "../../../audio/services/audioFileUtils";
import {
  apiListCounselorReports,
  apiReviewCounselorReport,
  type ApiCounselorReport
} from "../../../../services/api/counselorReportsApi";
import {
  createOrUpdatePlanCell,
  createPlanColumn,
  createPlanRow,
  deletePlanCell,
  getDailyTaskProgress,
  isEndOfDayReportOpen,
  getStudentWeekForStudent,
  openStudentWeek,
  removePlanColumn,
  removePlanRow,
  requestTaskMove,
  reviewMorningReport,
  reviewEndOfDayReport,
  reviewTaskMove,
  savePlanCell,
  submitMorningReport,
  submitEndOfDayReport,
  updatePlanRow,
  updatePlanColumn
} from "../services/weeklyPlannerService";
import {
  createOnlineStudyPlanCell,
  createOnlineStudyPlanColumn,
  createOnlineStudyPlanRow,
  deleteOnlineStudyPlanCell,
  deleteOnlineStudyPlanColumn,
  deleteOnlineStudyPlanRow,
  moveOnlineStudyPlanCell,
  requestOnlineStudyPlanMove,
  reviewOnlineStudyPlanMove,
  saveOnlineStudyPlanCell,
  syncOnlineStudyPlan,
  updateOnlineStudyPlanColumn,
  updateOnlineStudyPlanRow
} from "../services/onlineStudyPlanService";
import styles from "./WeeklyPlanner.module.css";

interface WeeklyPlannerProps {
  profile: CommunityProfileRecord;
  student: CommunityProfileRecord;
  advisor: CommunityProfileRecord;
  onlineLinkId?: string;
  morningReports?: MorningReportRecord[];
  endOfDayReports?: EndOfDayReportRecord[];
}

const HIGHLIGHTS = [
  { name: "یاسی", color: "#eee9fb" },
  { name: "آبی مه‌آلود", color: "#e5eef9" },
  { name: "نعنایی", color: "#e4f2eb" },
  { name: "هلویی", color: "#fbe9df" },
  { name: "لیمویی", color: "#f7f1d8" },
  { name: "صورتی", color: "#f8e6ec" },
  { name: "سنگی", color: "#e9ebef" },
  { name: "آبی روشن", color: "#d5e5f7" },
  { name: "سبز روشن", color: "#d4ebdc" },
  { name: "مرجانی روشن", color: "#f6d8cf" },
  { name: "طلایی روشن", color: "#f2e2b9" },
  { name: "یاسی روشن", color: "#e2d8f3" },
  { name: "آبی", color: "#bcd3ee" },
  { name: "سبز", color: "#b9ddc9" },
  { name: "گلبهی", color: "#efc2b5" },
  { name: "خردلی", color: "#e7d08c" },
  { name: "بنفش", color: "#cbb9e7" },
  { name: "فیروزه‌ای", color: "#b8dfe1" },
  { name: "رز", color: "#e9bdca" },
  { name: "سبز زیتونی", color: "#cdd7ac" }
];

function getContrastRatio(first: string, second: string): number | undefined {
  const toLuminance = (color: string) => {
    const hex = color.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
    if (!hex) return undefined;
    const normalized = hex.length === 3
      ? hex.split("").map((part) => part + part).join("")
      : hex;
    const channels = [0, 2, 4].map((index) => {
      const value = Number.parseInt(normalized.slice(index, index + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  };
  const firstLuminance = toLuminance(first);
  const secondLuminance = toLuminance(second);
  if (firstLuminance === undefined || secondLuminance === undefined) return undefined;
  const [lighter, darker] = [firstLuminance, secondLuminance].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function getCellTextColor(cell?: PlanCellRecord): string | undefined {
  if (!cell?.highlight) return cell?.textStyle?.color || undefined;
  const preferred = cell.textStyle?.color;
  if (preferred && (getContrastRatio(preferred, cell.highlight) ?? 0) >= 4.5) return preferred;
  const blackContrast = getContrastRatio("#111827", cell.highlight) ?? 0;
  const whiteContrast = getContrastRatio("#ffffff", cell.highlight) ?? 0;
  return blackContrast >= whiteContrast ? "#111827" : "#ffffff";
}

function formatStudyTime(seconds: number): string {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (safeSeconds > 0 && minutes === 0) {
    return `${Math.floor(safeSeconds).toLocaleString("fa-IR")} ثانیه`;
  }
  return hours
    ? `${hours.toLocaleString("fa-IR")} ساعت ${remainder.toLocaleString("fa-IR")} دقیقه`
    : `${minutes.toLocaleString("fa-IR")} دقیقه`;
}

function getTehranHour(now: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    hourCycle: "h23"
  }).format(now));
}

function readReportText(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function readReportNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function mapRemoteCompletedTasks(value: unknown): CompletedTaskSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const task = item as Record<string, unknown>;
    const cellId = readReportText(task.cellId);
    const title = readReportText(task.title);
    if (!cellId || !title) return [];
    return [{
      cellId,
      title,
      dayTitle: readReportText(task.dayTitle) ?? "",
      timeTitle: readReportText(task.timeTitle) ?? "",
      studySeconds: readReportNumber(task.studySeconds) ?? 0
    }];
  });
}

function mapRemoteExamResults(value: unknown): ExamResultSnapshot[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const exam = item as Record<string, unknown>;
    const examId = readReportText(exam.examId);
    const title = readReportText(exam.title);
    const questionCount = readReportNumber(exam.questionCount);
    const percent = readReportNumber(exam.percent);
    const recordedAt = readReportNumber(exam.recordedAt);
    if (!examId || !title || questionCount === undefined || percent === undefined || recordedAt === undefined) return [];
    return [{
      examId,
      title,
      questionCount,
      percent,
      recordedAt,
      correctCount: readReportNumber(exam.correctCount),
      wrongCount: readReportNumber(exam.wrongCount),
      blankCount: readReportNumber(exam.blankCount)
    }];
  });
}

function mapRemoteEndOfDayReport(
  report: ApiCounselorReport,
  student: CommunityProfileRecord,
  advisor: CommunityProfileRecord
): EndOfDayReportRecord {
  const payload = report.payload;
  const dateLabel = readReportText(payload.persianDateLabel) ??
    new Intl.DateTimeFormat("fa-IR", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "long",
      day: "numeric"
    }).format(new Date(`${report.report_date}T12:00:00Z`));
  const submittedAt = Date.parse(report.submitted_at);
  const satisfaction = payload.satisfaction === "excellent" ||
      payload.satisfaction === "good" ||
      payload.satisfaction === "okay" ||
      payload.satisfaction === "difficult"
    ? payload.satisfaction
    : "okay";
  return {
    id: report.id,
    remoteReportId: report.id,
    advisorProfileId: advisor.id,
    studentProfileId: student.id,
    planId: readReportText(payload.planId) ?? "",
    reportDateIso: report.report_date,
    persianDateLabel: dateLabel,
    testCount: readReportNumber(payload.testCount) ?? 0,
    writtenQuestionCount: readReportNumber(payload.writtenQuestionCount) ?? 0,
    satisfaction,
    weakness: readReportText(payload.weakness) ?? "",
    completedTasks: mapRemoteCompletedTasks(payload.completedTasks),
    totalStudySeconds: readReportNumber(payload.totalStudySeconds) ?? 0,
    examResults: mapRemoteExamResults(payload.examResults),
    status: report.status === "accepted" ? "approved" : report.status,
    reviewNote: report.review_comment ?? undefined,
    submittedAt: Number.isFinite(submittedAt) ? submittedAt : Date.now(),
    reviewedAt: report.reviewed_at ? Date.parse(report.reviewed_at) : undefined,
    createdAt: Number.isFinite(submittedAt) ? submittedAt : Date.now(),
    updatedAt: report.reviewed_at ? Date.parse(report.reviewed_at) : Number.isFinite(submittedAt) ? submittedAt : Date.now()
  };
}

export function WeeklyPlanner({
  profile,
  student,
  advisor,
  onlineLinkId,
  morningReports,
  endOfDayReports
}: WeeklyPlannerProps) {
  const isAdvisor = profile.role === "advisor";
  const [weekOffset, setWeekOffset] = useState(0);
  const [plan, setPlan] = useState<WeeklyPlanRecord | null>(null);
  const [weekInfo, setWeekInfo] = useState(() => getPersianWeekInfo(new Date(), 0));
  const [editingCell, setEditingCell] = useState<PlanCellRecord | null>(null);
  const [highlightPickerRequested, setHighlightPickerRequested] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [moveCell, setMoveCell] = useState<PlanCellRecord | null>(null);
  const [moveColumnId, setMoveColumnId] = useState("");
  const [moveRowId, setMoveRowId] = useState("study");
  const [moveNote, setMoveNote] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportBody, setReportBody] = useState("");
  const [remoteReports, setRemoteReports] = useState<ApiCounselorReport[]>([]);
  const [remoteReportError, setRemoteReportError] = useState<string | null>(null);
  const [endReportDialogOpen, setEndReportDialogOpen] = useState(false);
  const [endReportSubmitting, setEndReportSubmitting] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const [dailyProgress, setDailyProgress] = useState({
    total: 0,
    completed: 0,
    remaining: 0,
    percentage: 0
  });

  useEffect(() => {
    const nextWeek = getPersianWeekInfo(new Date(), weekOffset);
    setWeekInfo(nextWeek);
    setPlan(null);
    let cancelled = false;
    void (async () => {
      try {
        const nextPlan = onlineLinkId
          ? await syncOnlineStudyPlan({
              linkId: onlineLinkId,
              week: nextWeek,
              advisorProfileId: advisor.id,
              studentProfileId: student.id
            })
          : isAdvisor
            ? await openStudentWeek(advisor, student, nextWeek.weekStartIso)
            : await getStudentWeekForStudent(profile, advisor.id, nextWeek.weekStartIso);
        if (!cancelled) setPlan(nextPlan);
      } catch (error) {
        console.error("Loading a weekly plan failed:", error);
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : "بارگذاری برنامه ناموفق بود.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [advisor.id, isAdvisor, onlineLinkId, profile, student.id, weekOffset]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!onlineLinkId) {
      setRemoteReports([]);
      setRemoteReportError(null);
      return;
    }
    let active = true;
    const loadReports = async () => {
      try {
        const response = await apiListCounselorReports(onlineLinkId);
        if (active) {
          setRemoteReports(response.data.filter((report) => report.kind === "final"));
          setRemoteReportError(null);
        }
      } catch (error) {
        console.error("Loading online end-of-day reports failed:", error);
        if (active) {
          setRemoteReportError(error instanceof Error ? error.message : "گزارش‌های آنلاین دریافت نشدند.");
        }
      }
    };
    void loadReports();
    const interval = window.setInterval(() => void loadReports(), 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [onlineLinkId]);

  const columns = useLiveQuery(
    () => plan
      ? inkoraDB.planColumns.where("planId").equals(plan.id).sortBy("position")
      : Promise.resolve([] as PlanColumnRecord[]),
    [plan?.id]
  ) ?? [];

  const rows = useLiveQuery(
    () => plan
      ? inkoraDB.planRows.where("planId").equals(plan.id).sortBy("position")
      : Promise.resolve([] as PlanRowRecord[]),
    [plan?.id]
  ) ?? [];

  const cells = useLiveQuery(
    () => plan
      ? inkoraDB.planCells.where("planId").equals(plan.id).toArray()
      : Promise.resolve([] as PlanCellRecord[]),
    [plan?.id]
  ) ?? [];

  const moveRequests = useLiveQuery(
    () => plan
      ? inkoraDB.taskMoveRequests.where("planId").equals(plan.id).toArray()
      : Promise.resolve([] as TaskMoveRequestRecord[]),
    [plan?.id]
  ) ?? [];

  useEffect(() => {
    if (!plan) return;
    const today = getPersianToday();
    void getDailyTaskProgress(plan.id, today.isoDate).then(setDailyProgress);
  }, [plan, cells]);

  const todayReport = useMemo(() => {
    const today = getPersianToday();
    return (morningReports ?? []).find((report) =>
      report.studentProfileId === student.id &&
      report.reportDateIso === today.isoDate
    );
  }, [morningReports, student.id]);
  const remoteFinalReports = useMemo(() => remoteReports
    .filter((report) => report.kind === "final" && report.student_user_id === student.id)
    .map((report) => mapRemoteEndOfDayReport(report, student, advisor)),
  [advisor, remoteReports, student]);
  const allEndOfDayReports = useMemo(() => {
    const remoteDates = new Set(remoteFinalReports.map((report) => report.reportDateIso));
    const localReports = (endOfDayReports ?? []).filter((report) =>
      report.studentProfileId === student.id && !remoteDates.has(report.reportDateIso)
    );
    const remoteWithLocalAudio = remoteFinalReports.map((report) => {
      const local = (endOfDayReports ?? []).find((item) =>
        item.studentProfileId === student.id && item.reportDateIso === report.reportDateIso
      );
      return local
        ? {
            ...report,
            voiceNote: local.voiceNote,
            voiceMimeType: local.voiceMimeType,
            voiceDurationMs: local.voiceDurationMs
          }
        : report;
    });
    return [...remoteWithLocalAudio, ...localReports];
  }, [endOfDayReports, remoteFinalReports, student.id]);
  const todayEndReport = useMemo(() => allEndOfDayReports.find((report) =>
    report.studentProfileId === student.id && report.reportDateIso === getPersianToday().isoDate
  ), [allEndOfDayReports, student.id]);
  const studentMorningReports = useMemo(() => (morningReports ?? [])
    .filter((report) => report.studentProfileId === student.id)
    .sort((left, right) => right.reportDateIso.localeCompare(left.reportDateIso)),
  [morningReports, student.id]);

  const weeklyProgress = useMemo(() => {
    const tasks = cells.filter((cell) => cell.isTask && !cell.isLocked);
    const completed = tasks.filter((cell) => cell.isCompleted).length;
    return {
      total: tasks.length,
      completed,
      remaining: tasks.length - completed,
      percentage: tasks.length ? Math.round((completed / tasks.length) * 100) : 0
    };
  }, [cells]);
  const todayIsoDate = getPersianToday().isoDate;
  const endReportWindowOpen = isEndOfDayReportOpen(clock);
  const todayColumn = columns.find((column) => column.isoDate === todayIsoDate);
  const todayCompletedTasks = cells.filter((cell) =>
    cell.columnId === todayColumn?.id && cell.isTask && !cell.isLocked && cell.isCompleted
  ).map((cell) => ({
    title: cell.title,
    time: rows.find((row) => row.id === cell.rowId)?.title ?? "زمان ثبت نشده",
    studySeconds: cell.actualStudySeconds ?? 0
  }));

  const handleAddColumn = async () => {
    if (!plan) return;
    const title = window.prompt("نام روز جدید:");
    if (!title?.trim()) return;
    try {
      if (onlineLinkId) {
        await createOnlineStudyPlanColumn({ linkId: onlineLinkId, planId: plan.id, weekStartIso: weekInfo.weekStartIso, title: title.trim() });
      } else {
        await createPlanColumn(profile, plan, title);
      }
      toast.success("ستون تازه به برنامه اضافه شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "افزودن ستون ناموفق بود.");
    }
  };

  const handleAddRow = async () => {
    if (!plan) return;
    const title = window.prompt("بازه زمانی ردیف (مثلاً ۱۸:۰۰ تا ۲۰:۰۰):");
    if (!title?.trim()) return;
    try {
      if (onlineLinkId) {
        await createOnlineStudyPlanRow({ linkId: onlineLinkId, planId: plan.id, weekStartIso: weekInfo.weekStartIso, title: title.trim() });
      } else {
        await createPlanRow(profile, plan, title);
      }
      toast.success("بازه زمانی به برنامه اضافه شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "افزودن بازه زمانی ناموفق بود.");
    }
  };

  const handleRenameRow = async (row: PlanRowRecord) => {
    if (!plan) return;
    const title = window.prompt("ویرایش بازه زمانی:", row.title);
    if (!title?.trim()) return;
    try {
      if (onlineLinkId) {
        await updateOnlineStudyPlanRow(row, title.trim());
      } else {
        await updatePlanRow(profile, plan, row, title);
      }
      toast.success("بازه زمانی به‌روزرسانی شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ویرایش بازه زمانی ناموفق بود.");
    }
  };

  const handleDeleteRow = async (row: PlanRowRecord) => {
    if (!plan || !window.confirm(`ردیف «${row.title}» و خانه‌های آن حذف شود؟`)) return;
    try {
      if (onlineLinkId) {
        await deleteOnlineStudyPlanRow(row.id);
      } else {
        await removePlanRow(profile, plan, row.id);
      }
      toast.success("ردیف زمانی حذف شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "حذف ردیف ناموفق بود.");
    }
  };

  const handleRenameColumn = async (column: PlanColumnRecord) => {
    if (!plan) return;
    const title = window.prompt("عنوان ستون:", column.title);
    if (!title?.trim()) return;
    try {
      if (onlineLinkId) {
        await updateOnlineStudyPlanColumn(column, title.trim());
      } else {
        await updatePlanColumn(profile, plan, column, { title });
      }
      toast.success("نام ستون به‌روزرسانی شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ویرایش ستون ناموفق بود.");
    }
  };

  const handleDeleteColumn = async (column: PlanColumnRecord) => {
    if (!plan) return;
    if (!window.confirm(`ستون «${column.title}» و خانه‌های آن حذف شود؟`)) return;
    try {
      if (onlineLinkId) {
        await deleteOnlineStudyPlanColumn(column.id);
      } else {
        await removePlanColumn(profile, plan, column.id);
      }
      toast.success("ستون حذف شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "حذف ستون ناموفق بود.");
    }
  };

  const ensureNewCell = async (
    columnId: string,
    rowId: string,
    base?: PlanCellRecord
  ) => {
    if (!plan) return;
    if (base) {
      setEditingCell(base);
      return;
    }
    setEditingCell({
      id: "",
      planId: plan.id,
      columnId,
      rowId,
      title: "",
      description: "",
      isTask: true,
      isCompleted: false,
      isLocked: false,
      highlight: "",
      textStyle: { bold: false, italic: false, underline: false, align: "right", fontSize: 12, color: "" },
      createdAt: 0,
      updatedAt: 0
    });
  };

  const handleSubmitMorningReport = async () => {
    if (!plan || reportSubmitting || !reportBody.trim()) return;
    setReportSubmitting(true);
    try {
      await submitMorningReport(profile.role === "student" ? profile : student, advisor.id, reportBody);
      setReportDialogOpen(false);
      setReportBody("");
      toast.success(`${student.name} گزارش صبحگاهی خود را ثبت کرد.`);
    } catch (error) {
      console.error("Submitting morning report failed:", error);
      toast.error(error instanceof Error ? error.message : "ثبت گزارش ناموفق بود.");
    } finally {
      setReportSubmitting(false);
    }
  };

  const pendingMoveRequests = moveRequests.filter((request) => request.status === "pending");

  const handleReviewMove = async (
    request: TaskMoveRequestRecord,
    decision: "approved" | "rejected"
  ) => {
    try {
      if (onlineLinkId) {
        await reviewOnlineStudyPlanMove(request, decision);
      } else {
        await reviewTaskMove(profile, request.id, decision);
      }
      toast.success(decision === "approved" ? "جابه‌جایی تأیید شد." : "درخواست رد شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "بررسی درخواست ناموفق بود.");
    }
  };

  const handleReviewReport = async (
    report: MorningReportRecord,
    decision: "approved" | "rejected",
    note = ""
  ) => {
    try {
      await reviewMorningReport(profile, report, decision, note);
      toast.success(decision === "approved" ? "گزارش تأیید شد." : "گزارش رد شد.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "بررسی گزارش ناموفق بود.");
    }
  };

  if (!plan) {
    return <div className={styles.loading}>در حال آماده‌سازی برنامه هفتگی...</div>;
  }

  return (
    <section className={styles.planner} dir="rtl">
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>برنامه هفتگی · {student.name}</span>
          <h2>{weekInfo.label}</h2>
        </div>
        <div className={styles.weekControls}>
          {isAdvisor && (
            <>
              <button type="button" className={styles.addDayButton} onClick={() => void handleAddColumn()}>
                <Plus size={14} /> افزودن روز
              </button>
              <button type="button" className={styles.addTimeButton} onClick={() => void handleAddRow()}>
                <Plus size={14} /> افزودن بازه زمانی
              </button>
            </>
          )}
          <button type="button" onClick={() => setWeekOffset((offset) => offset - 1)} aria-label="هفته گذشته">
            <ChevronRight size={17} />
          </button>
          <button type="button" className={styles.todayButton} onClick={() => setWeekOffset(0)}>هفته جاری</button>
          <button type="button" onClick={() => setWeekOffset((offset) => offset + 1)} aria-label="هفته آینده">
            <ChevronLeft size={17} />
          </button>
        </div>
      </header>

      <div className={styles.summaryGrid}>
        <article className={styles.progressCard}>
          <div className={styles.progressHeading}>
            <span><ClipboardCheck size={17} /> پیشرفت هفتگی</span>
            <strong>{weeklyProgress.percentage.toLocaleString("fa-IR")}٪</strong>
          </div>
          <div className={styles.progressTrack}>
            <span style={{ width: `${weeklyProgress.percentage}%` }} />
          </div>
          <div className={styles.progressStats}>
            <span>کل <strong>{weeklyProgress.total.toLocaleString("fa-IR")}</strong></span>
            <span>انجام‌شده <strong>{weeklyProgress.completed.toLocaleString("fa-IR")}</strong></span>
            <span>باقی‌مانده <strong>{weeklyProgress.remaining.toLocaleString("fa-IR")}</strong></span>
          </div>
        </article>

        <article className={styles.dailyCard}>
          <span>گزارش امروز</span>
          <strong>{dailyProgress.percentage.toLocaleString("fa-IR")}٪</strong>
          <small>{dailyProgress.completed.toLocaleString("fa-IR")} از {dailyProgress.total.toLocaleString("fa-IR")} تسک</small>
        </article>

        {!isAdvisor && (
          <button
            type="button"
            className={styles.morningButton}
            onClick={() => setReportDialogOpen(true)}
            disabled={Boolean(todayReport && todayReport.status !== "not-submitted") || reportSubmitting}
          >
            <Send size={16} />
            {todayReport && todayReport.status !== "not-submitted"
              ? todayReport.status === "approved"
                ? "گزارش صبحگاهی تأیید شد"
                : todayReport.status === "rejected"
                  ? "گزارش صبحگاهی رد شد"
                  : "گزارش صبحگاهی ثبت شد"
              : "گزارش صبحگاهی"}
          </button>
        )}
        {!isAdvisor && (
          <button
            type="button"
            className={styles.endReportButton}
            onClick={() => setEndReportDialogOpen(true)}
            disabled={Boolean(todayEndReport) || !endReportWindowOpen || !todayColumn}
            title={!todayColumn ? "برنامه امروز در دسترس نیست" : undefined}
          >
            <ClipboardCheck size={17} />
            <span>{todayEndReport ? "گزارش نهایی قفل شده"             : endReportWindowOpen ? "ثبت گزارش پایان روز" : getTehranHour(clock) < 20 ? "ثبت از ساعت ۲۰" : "مهلت ثبت پایان یافته"}</span>
            {!todayEndReport && <small>۲۰:۰۰ تا ۲۳:۰۰</small>}
          </button>
        )}
      </div>

      {!isAdvisor && todayEndReport && (
        <EndOfDayReportSummary report={todayEndReport} />
      )}

      {isAdvisor && (
        <section className={styles.endReports}>
          <header>
            <div><small>ثبت روزانه · {student.name}</small><h3>گزارش نهایی روز</h3></div>
            <span>{allEndOfDayReports.filter((report) => report.status === "submitted").length.toLocaleString("fa-IR")} در انتظار بررسی</span>
          </header>
          {remoteReportError && <p className={styles.noEndReports} role="alert">{remoteReportError}</p>}
          {allEndOfDayReports
            .sort((a, b) => b.reportDateIso.localeCompare(a.reportDateIso))
            .map((report) => (
              <EndOfDayAdvisorCard
                key={report.id}
                report={report}
                onReview={async (decision, note) => {
                  const reportId = report.remoteReportId;
                  try {
                    if (onlineLinkId && reportId) {
                      const result = await apiReviewCounselorReport(
                        reportId,
                        decision === "approved" ? "accepted" : "rejected",
                        note ?? ""
                      );
                      setRemoteReports((current) => current.map((item) =>
                        item.id === reportId
                          ? { ...item, status: result.data.status, review_comment: result.data.comment }
                          : item
                      ));
                    } else {
                      await reviewEndOfDayReport(profile, report, decision, note);
                    }
                    toast.success(decision === "approved" ? "گزارش نهایی پذیرفته شد." : "گزارش نهایی رد شد.");
                  } catch (error) {
                    toast.error(error instanceof Error ? error.message : "بررسی گزارش ناموفق بود.");
                  }
                }}
              />
            ))}
          {!allEndOfDayReports.length && !remoteReportError && (
            <p className={styles.noEndReports}>هنوز گزارش نهایی ثبت نشده است.</p>
          )}
        </section>
      )}

      {isAdvisor ? (
        <section className={styles.morningReports} aria-labelledby="morning-reports-title">
          <div className={styles.morningReportsHeader}>
            <div>
              <span className={styles.reportEyebrow}>پیگیری روزانه · {student.name}</span>
              <h3 id="morning-reports-title">گزارش‌های صبحگاهی</h3>
            </div>
            <span className={styles.reportCount}>
              {studentMorningReports.filter((report) => report.status === "submitted").length.toLocaleString("fa-IR")} در انتظار بررسی
            </span>
          </div>
          {studentMorningReports.length ? (
            <div className={styles.morningReportList}>
              {studentMorningReports.map((report) => (
                <article className={styles.morningReportCard} key={report.id}>
                  <div className={styles.morningReportMeta}>
                    <strong>{report.persianDateLabel}</strong>
                    <span className={`${styles.reportStatus} ${styles[`reportStatus_${report.status}`]}`}>
                      {report.status === "submitted" ? "در انتظار بررسی" : report.status === "approved" ? "پذیرفته‌شده" : report.status === "rejected" ? "ردشده" : "ثبت‌نشده"}
                    </span>
                  </div>
                  <p>{report.body}</p>
                  {report.reviewNote && <small className={styles.reportReviewNote}>یادداشت مشاور: {report.reviewNote}</small>}
                  {report.status === "submitted" && (
                    <div className={styles.reportActions}>
                      <button type="button" className={styles.approveReport} onClick={() => void handleReviewReport(report, "approved")}><Check size={14} /> پذیرش گزارش</button>
                      <button type="button" className={styles.rejectReport} onClick={() => {
                        const note = window.prompt("دلیل رد گزارش را بنویسید:");
                        if (note !== null) void handleReviewReport(report, "rejected", note);
                      }}><X size={14} /> رد گزارش</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className={styles.noMorningReports}><Send size={17} /><span>هنوز گزارشی از این محصل ثبت نشده است.</span></div>
          )}
        </section>
      ) : todayReport ? (
        <section className={`${styles.studentReportStatus} ${styles[`studentReport_${todayReport.status}`]}`}>
          <div className={styles.studentReportHeading}>
            <span><Send size={15} /> گزارش امروز شما</span>
            <strong>{todayReport.status === "submitted" ? "در انتظار بررسی مشاور" : todayReport.status === "approved" ? "گزارش پذیرفته شد" : todayReport.status === "rejected" ? "گزارش نیاز به بازبینی دارد" : "ثبت نشده"}</strong>
          </div>
          <p>{todayReport.body}</p>
          {todayReport.reviewNote && <small>بازخورد مشاور: {todayReport.reviewNote}</small>}
        </section>
      ) : null}

      <div className={styles.tableScroller}>
        <div className={styles.grid} style={{
          gridTemplateColumns: `118px repeat(${Math.max(columns.length, 1)}, minmax(170px, 1fr))`,
          gridTemplateRows: `64px repeat(${rows.length}, 126px)`,
          minWidth: `${118 + Math.max(columns.length, 7) * 170}px`
        }}>
          <div className={styles.cornerCell}><CalendarDays size={16} /><span>زمان / روز</span></div>
          {columns.map((column) => (
            <div
              className={`${styles.dayHeader} ${column.isoDate === todayIsoDate ? styles.todayColumn : ""}`}
              key={column.id}
            >
              <strong>{column.title}</strong>
              <small>{column.persianDayDate}</small>
              {isAdvisor && (
                <span className={styles.columnActions}>
                  <button type="button" onClick={() => void handleRenameColumn(column)} aria-label={`ویرایش ستون ${column.title}`}><Pencil size={12} /></button>
                  <button type="button" onClick={() => void handleDeleteColumn(column)} aria-label={`حذف ستون ${column.title}`}><Trash2 size={12} /></button>
                </span>
              )}
            </div>
          ))}

          {rows.map((row) => (
            <div className={styles.rowContent} key={row.id}>
              <div className={styles.rowHeader}>
                <span>{row.title}</span>
                {isAdvisor && (
                  <span className={styles.rowActions}>
                    <button type="button" onClick={() => void handleRenameRow(row)} aria-label={`ویرایش زمان ${row.title}`}><Pencil size={12} /></button>
                    <button type="button" onClick={() => void handleDeleteRow(row)} aria-label={`حذف ردیف ${row.title}`}><Trash2 size={12} /></button>
                  </span>
                )}
              </div>
              {columns.map((column) => {
                const cell = cells.find((item) =>
                  item.columnId === column.id && item.rowId === row.id
                );
                return (
                  <article
                    key={`${column.id}-${row.id}`}
                    className={`${styles.cell} ${cell?.isLocked ? styles.lockedCell : ""}`}
                    style={{
                      background: cell?.highlight || undefined,
                      color: getCellTextColor(cell),
                      fontSize: cell?.textStyle?.fontSize,
                      textAlign: cell?.textStyle?.align
                    }}
                  >
                    {cell?.iconName && (
                      <span className={styles.cellIcon}>
                        <IconGlyph
                          name={cell.iconName}
                          color={cell.iconColor}
                          animation={cell.iconAnimation}
                          size={cell.iconSize ?? 22}
                        />
                      </span>
                    )}
                    {cell?.title ? (
                      <>
                        <strong
                          className={`${cell.textStyle?.bold ? styles.bold : ""} ${cell.textStyle?.italic ? styles.italic : ""} ${cell.textStyle?.underline ? styles.underline : ""}`}
                        >
                          {cell.title}
                        </strong>
                        {cell.description && <small>{cell.description}</small>}
                        {cell.isTask && (
                          <button
                            type="button"
                            className={styles.taskToggle}
                            disabled={isAdvisor || cell.isLocked}
                            onClick={() => void (onlineLinkId
                              ? saveOnlineStudyPlanCell({ cell: { ...cell, isCompleted: !cell.isCompleted }, isAdvisor })
                              : savePlanCell(profile, plan, { ...cell, isCompleted: !cell.isCompleted })
                            )}
                            aria-label={cell.isCompleted ? "علامت‌زدن تسک به عنوان انجام‌نشده" : "علامت‌زدن تسک به عنوان انجام‌شده"}
                          >
                            {cell.isCompleted ? <Check size={14} /> : <span />}
                          </button>
                        )}
                      </>
                    ) : (
                      isAdvisor && (
                        <button
                          type="button"
                          className={styles.addCell}
                          onClick={() => void ensureNewCell(column.id, row.id)}
                        >
                          <Plus size={14} /> افزودن
                        </button>
                      )
                    )}

                    {cell?.isTask && (cell.actualStudySeconds ?? 0) > 0 && (
                      <span
                        className={styles.studyTimeBadge}
                        aria-label={`زمان مطالعهٔ واقعی ${formatStudyTime(cell.actualStudySeconds ?? 0)}`}
                      >
                        <Clock3 size={11} />
                        {formatStudyTime(cell.actualStudySeconds ?? 0)}
                      </span>
                    )}

                    {openMenuId === cell?.id && cell && (
                      <div className={styles.cellMenu}>
                        {isAdvisor ? (
                          <>
                            <button type="button" onClick={() => {
                              setEditingCell(cell);
                              setOpenMenuId(null);
                            }}><Pencil size={14} /> ویرایش محتوا</button>
                            <button type="button" onClick={() => {
                              setEditingCell(cell);
                              setHighlightPickerRequested(true);
                              setOpenMenuId(null);
                            }}><Palette size={14} /> انتخاب رنگ خانه</button>
                            <button type="button" onClick={() => void (onlineLinkId
                              ? saveOnlineStudyPlanCell({ cell: { ...cell, isLocked: !cell.isLocked }, isAdvisor })
                              : savePlanCell(profile, plan, { ...cell, isLocked: !cell.isLocked })
                            )}>
                              {cell.isLocked ? <UnlockKeyhole size={14} /> : <LockKeyhole size={14} />}
                              {cell.isLocked ? "بازکردن خانه" : "قفل خانه"}
                            </button>
                            <button type="button" onClick={() => {
                              setMoveCell(cell);
                              setMoveColumnId(column.id);
                              setMoveRowId(row.id);
                              setOpenMenuId(null);
                            }}><ChevronRight size={14} /> جابه‌جایی تسک</button>
                            <button type="button" onClick={() => {
                              setEditingCell(cell);
                              setIconPickerOpen(true);
                              setOpenMenuId(null);
                            }}><Palette size={14} /> آیکون و انیمیشن</button>
                            <button type="button" className={styles.dangerAction} onClick={() => void (onlineLinkId
                              ? deleteOnlineStudyPlanCell(cell.id)
                              : deletePlanCell(profile, plan, cell.id)
                            )}>
                              <Trash2 size={14} /> حذف خانه
                            </button>
                          </>
                        ) : (
                          <>
                            {cell.isTask && (
                              <button type="button" onClick={() => {
                                setMoveCell(cell);
                                setMoveColumnId(column.id);
                                setMoveRowId(row.id);
                                setOpenMenuId(null);
                              }}>درخواست جابه‌جایی تسک</button>
                            )}
                            <button type="button" onClick={() => {
                              setEditingCell(cell);
                              setOpenMenuId(null);
                            }}>مشاهده جزئیات خانه</button>
                          </>
                        )}
                      </div>
                    )}

                    {cell && (
                      <button
                        type="button"
                        className={styles.cellMenuButton}
                        onClick={() => setOpenMenuId((id) => id === cell.id ? null : cell.id)}
                        aria-label="گزینه‌های خانه"
                      >
                        <MoreVertical size={15} />
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {isAdvisor && pendingMoveRequests.length > 0 && (
        <section className={styles.requests}>
          <h3>درخواست‌های جابه‌جایی تسک</h3>
          {pendingMoveRequests.map((request) => (
            <article key={request.id}>
              <span>{cells.find((cell) => cell.id === request.cellId)?.title ?? "تسک"}</span>
              <small>{request.note || "بدون توضیح"}</small>
              <div>
                <button type="button" onClick={() => void handleReviewMove(request, "approved")}><Check size={14} /> تأیید</button>
                <button type="button" onClick={() => void handleReviewMove(request, "rejected")}><X size={14} /> رد</button>
              </div>
            </article>
          ))}
        </section>
      )}

      {editingCell && (
        <CellEditor
          cell={editingCell}
          isAdvisor={isAdvisor}
          onClose={() => {
            setEditingCell(null);
            setHighlightPickerRequested(false);
          }}
          openHighlightPicker={highlightPickerRequested}
          onSave={async (next) => {
            if (!plan) return;
            if (next.id) {
              if (onlineLinkId) {
                await saveOnlineStudyPlanCell({ cell: next, isAdvisor });
              } else {
                await savePlanCell(profile, plan, next);
              }
            } else {
              if (onlineLinkId) {
                await createOnlineStudyPlanCell({
                  linkId: onlineLinkId,
                  weekStartIso: weekInfo.weekStartIso,
                  planId: plan.id,
                  cell: next
                });
              } else {
                await createOrUpdatePlanCell(profile, plan, next);
              }
            }
            setEditingCell(null);
            setHighlightPickerRequested(false);
            toast.success("خانه برنامه ذخیره شد.");
          }}
          onIcon={() => setIconPickerOpen(true)}
        />
      )}

      {reportDialogOpen && (
        <div className={styles.modalOverlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) setReportDialogOpen(false);
        }}>
          <form className={styles.cellDialog} onSubmit={(event) => {
            event.preventDefault();
            void handleSubmitMorningReport();
          }}>
            <header>
              <div><h3>گزارش صبحگاهی</h3><p>{getPersianToday().label} · {student.name}</p></div>
              <button type="button" onClick={() => setReportDialogOpen(false)} aria-label="بستن"><X size={17} /></button>
            </header>
            {todayReport?.status === "rejected" && todayReport.reviewNote && (
              <p className={styles.reportFeedback}>بازخورد مشاور: {todayReport.reviewNote}</p>
            )}
            <label>گزارش امروز
              <textarea value={reportBody} onChange={(event) => setReportBody(event.target.value)} rows={5} maxLength={1200} required placeholder="برنامه امروز، حال و آمادگی‌ات را بنویس…" />
            </label>
            <small className={styles.characterCount}>{reportBody.length.toLocaleString("fa-IR")} / ۱۲۰۰</small>
            <footer>
              <button type="button" className={styles.cancelButton} onClick={() => setReportDialogOpen(false)}>انصراف</button>
              <button type="submit" className={styles.confirmButton} disabled={!reportBody.trim() || reportSubmitting}>
                <Send size={14} /> {reportSubmitting ? "در حال ثبت…" : "ثبت گزارش"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {endReportDialogOpen && plan && (
        <EndOfDayReportComposer
          studentName={student.name}
          dateLabel={getPersianToday().label}
          completedTasks={todayCompletedTasks}
          saving={endReportSubmitting}
          onClose={() => setEndReportDialogOpen(false)}
          onSubmit={async (input) => {
            setEndReportSubmitting(true);
            try {
              await submitEndOfDayReport(profile, advisor.id, plan.id, input, onlineLinkId);
              setEndReportDialogOpen(false);
              toast.success("گزارش پایان روز برای مشاور ارسال شد و قفل شد.");
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "ارسال گزارش ناموفق بود.");
            } finally {
              setEndReportSubmitting(false);
            }
          }}
        />
      )}

      {iconPickerOpen && editingCell && (
        <IconPickerDialog
          initialSelection={editingCell.iconName ? {
            iconName: editingCell.iconName,
            color: editingCell.iconColor ?? "#6757e8",
            animation: editingCell.iconAnimation ?? "none"
          } : undefined}
          onClose={() => setIconPickerOpen(false)}
          onSelect={(selection: IconPickerSelection) => {
            setEditingCell((current) => current ? {
              ...current,
              iconName: selection.iconName,
              iconColor: selection.color,
              iconAnimation: selection.animation as PlanCellRecord["iconAnimation"]
            } : current);
          }}
        />
      )}

      {moveCell && plan && (
        <div className={styles.modalOverlay}>
          <form className={styles.moveDialog} onSubmit={(event) => {
            event.preventDefault();
            void (async () => {
              try {
                if (isAdvisor) {
                  if (onlineLinkId) {
                    await moveOnlineStudyPlanCell(moveCell, moveColumnId, moveRowId);
                  } else {
                    await savePlanCell(profile, plan, {
                      ...moveCell,
                      columnId: moveColumnId,
                      rowId: moveRowId
                    });
                  }
                } else {
                  if (onlineLinkId) {
                    await requestOnlineStudyPlanMove({
                      linkId: onlineLinkId,
                      weekStartIso: weekInfo.weekStartIso,
                      planId: plan.id,
                      advisorProfileId: advisor.id,
                      studentProfileId: profile.id,
                      cell: moveCell,
                      columnId: moveColumnId,
                      rowId: moveRowId,
                      note: moveNote
                    });
                  } else {
                    await requestTaskMove(profile, plan, moveCell, moveColumnId, moveRowId, moveNote);
                  }
                  toast.success("درخواست جابه‌جایی برای مشاور ثبت شد.");
                }
                setMoveCell(null);
                setMoveNote("");
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "جابه‌جایی ناموفق بود.");
              }
            })();
          }}>
            <header>
              <div><h3>{isAdvisor ? "انتقال تسک" : "درخواست جابه‌جایی"}</h3><p>{moveCell.title}</p></div>
              <button type="button" onClick={() => setMoveCell(null)}><X size={17} /></button>
            </header>
            <label>روز مقصد
              <select value={moveColumnId} onChange={(event) => setMoveColumnId(event.target.value)}>
                {columns.map((column) => <option key={column.id} value={column.id}>{column.title} · {column.persianDayDate}</option>)}
              </select>
            </label>
            <label>خانه مقصد
              <select value={moveRowId} onChange={(event) => setMoveRowId(event.target.value)}>
                {rows.map((row) => <option key={row.id} value={row.id}>{row.title}</option>)}
              </select>
            </label>
            {!isAdvisor && (
              <label>توضیح اختیاری
                <textarea value={moveNote} onChange={(event) => setMoveNote(event.target.value)} rows={3} />
              </label>
            )}
            <footer>
              <button type="button" className={styles.cancelButton} onClick={() => setMoveCell(null)}>انصراف</button>
              <button type="submit" className={styles.confirmButton}>{isAdvisor ? "انتقال" : "ثبت درخواست"}</button>
            </footer>
          </form>
        </div>
      )}
    </section>
  );
}

function CellEditor({
  cell,
  isAdvisor,
  openHighlightPicker,
  onClose,
  onSave,
  onIcon
}: {
  cell: PlanCellRecord;
  isAdvisor: boolean;
  openHighlightPicker: boolean;
  onClose: () => void;
  onSave: (cell: PlanCellRecord) => Promise<void>;
  onIcon: () => void;
}) {
  const [draft, setDraft] = useState(cell);
  const [highlightOpen, setHighlightOpen] = useState(openHighlightPicker);
  if (!isAdvisor) {
    return (
      <div className={styles.modalOverlay} onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
        <section className={styles.cellDialog}>
          <header><div><h3>{cell.title || "جزئیات خانه"}</h3><p>{cell.description || "توضیح مشاور ثبت نشده است."}</p></div><button type="button" onClick={onClose}><X size={17} /></button></header>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.modalOverlay} onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <form className={styles.cellDialog} onSubmit={(event) => {
        event.preventDefault();
        void onSave(draft);
      }}>
        <header>
          <div><h3>{draft.id ? "ویرایش خانه" : "خانه جدید"}</h3><p>تنظیمات مخصوص محتوای این خانه</p></div>
          <button type="button" onClick={onClose}><X size={17} /></button>
        </header>
        <label>عنوان
          <input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} maxLength={120} />
        </label>
        <label>توضیحات تکمیلی
          <textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} rows={3} maxLength={500} />
        </label>
        <div className={styles.editorOptions}>
          <label><input type="checkbox" checked={draft.isTask} onChange={(event) => setDraft({ ...draft, isTask: event.target.checked })} /> این خانه تسک است</label>
          <label><input type="checkbox" checked={draft.isLocked} onChange={(event) => setDraft({ ...draft, isLocked: event.target.checked })} /> قفل برای محصل</label>
        </div>
        <div className={styles.textOptions}>
          <button type="button" className={draft.textStyle?.bold ? styles.activeFormat : ""} onClick={() => setDraft({ ...draft, textStyle: { ...draft.textStyle, bold: !draft.textStyle?.bold } })}>B</button>
          <button type="button" className={draft.textStyle?.italic ? styles.activeFormat : ""} onClick={() => setDraft({ ...draft, textStyle: { ...draft.textStyle, italic: !draft.textStyle?.italic } })}><em>I</em></button>
          <button type="button" className={draft.textStyle?.underline ? styles.activeFormat : ""} onClick={() => setDraft({ ...draft, textStyle: { ...draft.textStyle, underline: !draft.textStyle?.underline } })}><u>U</u></button>
          <input type="range" min={10} max={18} value={draft.textStyle?.fontSize ?? 12} onChange={(event) => setDraft({ ...draft, textStyle: { ...draft.textStyle, fontSize: Number(event.target.value) } })} />
        </div>
        <div className={styles.editorActions}>
          <button type="button" onClick={() => setHighlightOpen((open) => !open)}><Palette size={15} /> رنگ خانه</button>
          <button type="button" onClick={onIcon}><Pencil size={15} /> آیکون و انیمیشن</button>
        </div>
        {highlightOpen && (
          <div className={styles.palettePanel}>
            <div className={styles.paletteHeading}>
              <div><strong>رنگ پس‌زمینه</strong><small>رنگ‌های ملایم برای خوانایی بهتر متن</small></div>
              <button type="button" className={styles.clearColor} onClick={() => setDraft({ ...draft, highlight: "" })}>بدون رنگ</button>
            </div>
            <div className={styles.highlightGrid}>
              {HIGHLIGHTS.map(({ name, color }) => (
                <button
                  type="button"
                  key={color}
                  className={draft.highlight === color ? styles.selectedSwatch : ""}
                  style={{ "--swatch-color": color } as CSSProperties}
                  onClick={() => setDraft({ ...draft, highlight: color })}
                  aria-label={name}
                  aria-pressed={draft.highlight === color}
                  title={name}
                ><span />{name}</button>
              ))}
            </div>
          </div>
        )}
        <footer>
          <button type="button" className={styles.cancelButton} onClick={onClose}>انصراف</button>
          <button type="submit" className={styles.confirmButton}>ذخیره خانه</button>
        </footer>
      </form>
    </div>
  );
}

const SATISFACTION_OPTIONS: Array<{
  value: StudentSatisfaction;
  label: string;
  emoji: string;
  Icon: typeof Smile;
}> = [
  { value: "excellent", label: "عالی", emoji: "🤩", Icon: Smile },
  { value: "good", label: "خوب", emoji: "😊", Icon: Smile },
  { value: "okay", label: "معمولی", emoji: "😐", Icon: Meh },
  { value: "difficult", label: "سخت", emoji: "😮‍💨", Icon: Frown }
];

interface EndOfDayFormInput {
  testCount: number;
  writtenQuestionCount: number;
  satisfaction: StudentSatisfaction;
  weakness: string;
  voiceNote: Blob;
  voiceMimeType: string;
  voiceDurationMs: number;
}

function EndOfDayReportComposer({
  studentName,
  dateLabel,
  completedTasks,
  saving,
  onClose,
  onSubmit
}: {
  studentName: string;
  dateLabel: string;
  completedTasks: Array<{ title: string; time: string; studySeconds: number }>;
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: EndOfDayFormInput) => Promise<void>;
}) {
  const recorder = useAudioRecorder();
  const [testCount, setTestCount] = useState("0");
  const [writtenQuestionCount, setWrittenQuestionCount] = useState("0");
  const [satisfaction, setSatisfaction] = useState<StudentSatisfaction>("good");
  const [weakness, setWeakness] = useState("");
  const [audioUrl, setAudioUrl] = useState("");

  useEffect(() => {
    if (!recorder.recordingBlob) { setAudioUrl(""); return; }
    const url = URL.createObjectURL(recorder.recordingBlob);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recorder.recordingBlob]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!recorder.recordingBlob) return;
    void onSubmit({
      testCount: Number(testCount),
      writtenQuestionCount: Number(writtenQuestionCount),
      satisfaction,
      weakness,
      voiceNote: recorder.recordingBlob,
      voiceMimeType: recorder.mimeType,
      voiceDurationMs: recorder.elapsedMs
    });
  };

  return (
    <div className={styles.modalOverlay} onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <form className={styles.endReportForm} onSubmit={handleSubmit} dir="rtl">
        <header className={styles.endReportFormHeader}>
          <div className={styles.endReportTitleIcon}><ClipboardCheck size={19} /></div>
          <div><h2>گزارش پایان روز</h2><p>{studentName} · {dateLabel} · ثبت تا ساعت ۲۳</p></div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="بستن"><X size={18} /></button>
        </header>

        <section className={styles.completedTaskPanel}>
          <div><strong>تسک‌های انجام‌شدهٔ امروز</strong><span>{completedTasks.length.toLocaleString("fa-IR")} تسک</span></div>
          {completedTasks.length ? (
            <ul>{completedTasks.map((task, index) => <li key={`${task.title}-${index}`}><span>{task.title || "تسک بدون عنوان"}</span><small>{task.time} · مطالعهٔ واقعی {formatStudyTime(task.studySeconds)}</small></li>)}</ul>
          ) : <p>هنوز تسکی برای امروز به‌عنوان انجام‌شده علامت نخورده است.</p>}
          <small className={styles.voiceInstruction}>در ویس، برای هر تسک بگو چه‌کاری انجام دادی و چه نتیجه‌ای گرفتی.</small>
        </section>

        <div className={styles.reportNumberFields}>
          <label>تعداد تست حل‌شده<input type="number" min="0" max="9999" value={testCount} onChange={(event) => setTestCount(event.target.value)} required /></label>
          <label>تعداد سؤال تشریحی<input type="number" min="0" max="9999" value={writtenQuestionCount} onChange={(event) => setWrittenQuestionCount(event.target.value)} required /></label>
        </div>

        <fieldset className={styles.satisfactionPicker}>
          <legend>از روز مطالعه‌ات چقدر راضی هستی؟</legend>
          <div>{SATISFACTION_OPTIONS.map(({ value, label, emoji, Icon }) => (
            <button type="button" key={value} className={satisfaction === value ? styles.satisfactionSelected : ""} onClick={() => setSatisfaction(value)} aria-pressed={satisfaction === value}>
              <span className={styles.satisfactionEmoji}>{emoji}</span><Icon size={16} /><small>{label}</small>
            </button>
          ))}</div>
        </fieldset>

        <label className={styles.reportWeakness}>امروز در چه مبحث یا مهارتی احساس ضعف داشتی؟
          <textarea value={weakness} onChange={(event) => setWeakness(event.target.value)} rows={3} maxLength={700} placeholder="مثلاً درک مفهوم، سرعت حل، تمرکز یا مدیریت زمان…" />
        </label>

        <section className={styles.voiceRecorder}>
          <div className={styles.voiceRecorderHeading}><Mic size={17} /><div><strong>گزارش صوتی تسک‌ها</strong><small>ضبط ویس برای توضیح کارهای امروز الزامی است.</small></div><b>{formatAudioDuration(recorder.elapsedMs)}</b></div>
          {recorder.error && <p className={styles.recorderError}>{recorder.error}</p>}
          {audioUrl && <audio src={audioUrl} controls preload="metadata" />}
          <div className={styles.voiceControls}>
            {recorder.status === "idle" && <button type="button" onClick={() => void recorder.startRecording()}><Mic size={15} /> شروع ضبط</button>}
            {recorder.status === "recording" && <>
              <button type="button" onClick={recorder.pauseRecording}><Pause size={15} /> مکث</button>
              <button type="button" className={styles.stopVoice} onClick={recorder.stopRecording}><Square size={14} /> پایان ضبط</button>
            </>}
            {recorder.status === "paused" && <>
              <button type="button" onClick={recorder.resumeRecording}><Play size={15} /> ادامه ضبط</button>
              <button type="button" className={styles.stopVoice} onClick={recorder.stopRecording}><Square size={14} /> پایان ضبط</button>
            </>}
            {recorder.status === "ready" && <>
              <span className={styles.audioReady}><span /> ویس آمادهٔ پیوست است</span>
              <button type="button" className={styles.discardVoice} onClick={recorder.discardRecording}><Trash2 size={14} /> ضبط دوباره</button>
            </>}
          </div>
        </section>

        <footer className={styles.endReportFooter}>
          <button type="button" className={styles.cancelButton} onClick={onClose} disabled={saving}>انصراف</button>
          <button type="submit" className={styles.confirmButton} disabled={saving || !recorder.recordingBlob || recorder.status !== "ready"}>
            <Send size={15} /> {saving ? "در حال ارسال…" : "ارسال و قفل گزارش"}
          </button>
        </footer>
        <small className={styles.lockNotice}>بعد از ارسال، گزارش قفل می‌شود و برای مشاور فرستاده خواهد شد.</small>
      </form>
    </div>
  );
}

function EndOfDayReportSummary({ report }: { report: EndOfDayReportRecord }) {
  const satisfaction = SATISFACTION_OPTIONS.find((option) => option.value === report.satisfaction)!;
  const [audioUrl, setAudioUrl] = useState("");
  useEffect(() => {
    if (!report.voiceNote) return;
    const url = URL.createObjectURL(report.voiceNote);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [report.voiceNote]);
  return (
    <section className={styles.studentEndReport}>
      <header><div><small>گزارش {report.persianDateLabel}</small><h3>گزارش پایان روز ارسال شد</h3></div><span className={`${styles.endStatus} ${styles[`endStatus_${report.status}`]}`}>{report.status === "submitted" ? "در انتظار بررسی" : report.status === "approved" ? "پذیرفته‌شده" : "ردشده · قفل"}</span></header>
      <div className={styles.endReportMetrics}><span>تست <b>{report.testCount.toLocaleString("fa-IR")}</b></span><span>تشریحی <b>{report.writtenQuestionCount.toLocaleString("fa-IR")}</b></span><span>{satisfaction.emoji} {satisfaction.label}</span><span>{report.completedTasks.length.toLocaleString("fa-IR")} تسک انجام‌شده</span><span>مطالعه <b>{formatStudyTime(report.totalStudySeconds ?? 0)}</b></span></div>
      {report.completedTasks.length > 0 && <ul className={styles.reportTaskList}>{report.completedTasks.map((task) => <li key={task.cellId}>{task.title} <small>{task.timeTitle} · مطالعهٔ واقعی {formatStudyTime(task.studySeconds ?? 0)}</small></li>)}</ul>}
      {report.examResults?.length ? <div className={styles.examResultSummary}><strong>نتایج آزمون‌های امروز</strong>{report.examResults.map((result) => <span key={result.examId}>{result.title} · {result.questionCount} سؤال · {result.correctCount ?? 0} درست · {result.wrongCount ?? 0} غلط · {result.blankCount ?? 0} نزده · {result.percent}٪</span>)}</div> : null}
      {report.weakness && <p className={styles.reportWeaknessText}><strong>نیاز به تقویت:</strong> {report.weakness}</p>}
      {audioUrl && <audio className={styles.reportAudio} controls src={audioUrl} />}
      {report.reviewNote && <p className={styles.endReviewNote}>بازخورد مشاور: {report.reviewNote}</p>}
    </section>
  );
}

function EndOfDayAdvisorCard({
  report,
  onReview
}: {
  report: EndOfDayReportRecord;
  onReview: (decision: "approved" | "rejected", note?: string) => Promise<void>;
}) {
  const satisfaction = SATISFACTION_OPTIONS.find((option) => option.value === report.satisfaction)!;
  const [audioUrl, setAudioUrl] = useState("");
  useEffect(() => {
    if (!report.voiceNote) return;
    const url = URL.createObjectURL(report.voiceNote);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [report.voiceNote]);
  return (
    <article className={styles.endAdvisorCard}>
      <header><strong>{report.persianDateLabel}</strong><span className={`${styles.endStatus} ${styles[`endStatus_${report.status}`]}`}>{report.status === "submitted" ? "در انتظار بررسی" : report.status === "approved" ? "پذیرفته‌شده" : "ردشده"}</span></header>
      <div className={styles.endReportMetrics}><span>تست <b>{report.testCount}</b></span><span>تشریحی <b>{report.writtenQuestionCount}</b></span><span>{satisfaction.emoji} {satisfaction.label}</span><span>{report.completedTasks.length} تسک</span><span>مطالعه <b>{formatStudyTime(report.totalStudySeconds ?? 0)}</b></span></div>
      <ul className={styles.reportTaskList}>{report.completedTasks.length ? report.completedTasks.map((task) => <li key={task.cellId}>{task.title}<small>{task.dayTitle} · {task.timeTitle} · مطالعهٔ واقعی {formatStudyTime(task.studySeconds ?? 0)}</small></li>) : <li>تسک تکمیل‌شده‌ای ثبت نشده است.</li>}</ul>
      {report.examResults?.length ? <div className={styles.examResultSummary}><strong>نتایج آزمون‌های امروز</strong>{report.examResults.map((result) => <span key={result.examId}>{result.title} · {result.questionCount} سؤال · {result.correctCount ?? 0} درست · {result.wrongCount ?? 0} غلط · {result.blankCount ?? 0} نزده · {result.percent}٪</span>)}</div> : null}
      {report.weakness && <p className={styles.reportWeaknessText}><strong>نیاز به تقویت:</strong> {report.weakness}</p>}
      {audioUrl && <audio className={styles.reportAudio} controls src={audioUrl} />}
      {report.reviewNote && <p className={styles.endReviewNote}>یادداشت قبلی: {report.reviewNote}</p>}
      {report.status === "submitted" && <div className={styles.endReviewActions}>
        <button type="button" onClick={() => void onReview("approved")}><Check size={14} /> پذیرش</button>
        <button type="button" onClick={() => {
          const note = window.prompt("دلیل رد گزارش را بنویسید:");
          if (note !== null) void onReview("rejected", note);
        }}><X size={14} /> رد گزارش</button>
      </div>}
    </article>
  );
}
