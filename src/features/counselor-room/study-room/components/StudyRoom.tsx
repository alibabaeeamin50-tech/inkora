import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  BookOpenText,
  Check,
  Clock3,
  Coffee,
  ImagePlus,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Timer
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";

import { inkoraDB } from "../../../storage/db/inkora.db";
import type {
  CommunityProfileRecord,
  PlanCellRecord,
  PlanColumnRecord,
  PlanRowRecord,
  StudySessionRecord,
  WeeklyPlanRecord
} from "../../../storage/models/storage.types";
import { getPersianWeekInfo } from "../../weekly-planner/utils/persianWeek";
import { syncOnlineStudyPlan } from "../../weekly-planner/services/onlineStudyPlanService";
import { getStudentWeekForStudent } from "../../weekly-planner/services/weeklyPlannerService";
import {
  buildScheduledStudyTasks,
  findCurrentStudyTask,
  getScheduledTaskSeconds,
  getTehranDateTime,
  type ScheduledStudyTask
} from "../services/studyRoomSchedule";
import {
  getRecoverableStudySession,
  saveStudySessionProgress,
  startStudySession
} from "../services/studyRoomService";
import {
  clearStudyRoomBackground,
  getStudyRoomBackground,
  saveStudyRoomBackground
} from "../services/studyRoomStorage";
import styles from "./StudyRoom.module.css";

interface StudyRoomProps {
  student: CommunityProfileRecord;
  onlineLinkId?: string;
  advisorProfileId?: string;
}

type TimerMode = "countdown" | "pomodoro25" | "pomodoro45";
type TimerPhase = "focus" | "break" | "complete";

const MODE_LABELS: Record<TimerMode, string> = {
  countdown: "زمان‌بندی تسک",
  pomodoro25: "پومودورو ۲۵",
  pomodoro45: "پومودورو ۴۵"
};

function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainder = safeSeconds % 60;
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, "0")).join(":");
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours) return `${hours.toLocaleString("fa-IR")} ساعت ${remainingMinutes.toLocaleString("fa-IR")} دقیقه`;
  return `${minutes.toLocaleString("fa-IR")} دقیقه`;
}

function nextTask(tasks: ScheduledStudyTask[], now = new Date()): ScheduledStudyTask | undefined {
  const current = getTehranDateTime(now);
  return tasks.find((task) =>
    (task.day.isoDate ?? "") > current.isoDate ||
    (task.day.isoDate === current.isoDate && task.startMinute >= current.minuteOfDay)
  );
}

export function StudyRoom({
  student,
  onlineLinkId,
  advisorProfileId
}: StudyRoomProps) {
  const [plan, setPlan] = useState<WeeklyPlanRecord | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<StudySessionRecord | null>(null);
  const [mode, setMode] = useState<TimerMode>("countdown");
  const [selectedCellId, setSelectedCellId] = useState<string | null>(null);
  const [weekStartIso, setWeekStartIso] = useState(() => getPersianWeekInfo().weekStartIso);
  const [tick, setTick] = useState(Date.now());
  const [phase, setPhase] = useState<TimerPhase>("focus");
  const [breakSeconds, setBreakSeconds] = useState(5 * 60);
  const [pomodoroRounds, setPomodoroRounds] = useState(0);
  const [backgroundUrl, setBackgroundUrl] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [scheduleSyncError, setScheduleSyncError] = useState<string | null>(null);
  const timerSurface = useRef<HTMLElement | null>(null);
  const sessionRef = useRef<StudySessionRecord | null>(null);
  const runningSince = useRef<number | null>(null);
  const breakStartedAt = useRef<number | null>(null);
  const finishing = useRef(false);
  const heartbeatPending = useRef(false);

  useEffect(() => {
    const week = getPersianWeekInfo(weekStartIso);
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setPlan(null);
    setSession(null);
    setSelectedCellId(null);
    setPhase("focus");
    runningSince.current = null;

    void (async () => {
      try {
        if (onlineLinkId) {
          const context = {
            linkId: onlineLinkId,
            week,
            advisorProfileId: advisorProfileId ?? "",
            studentProfileId: student.id
          };
          const localPlan = await syncOnlineStudyPlan(context);
          if (!cancelled) setPlan(localPlan);
        } else if (advisorProfileId) {
          const localPlan = await getStudentWeekForStudent(student, advisorProfileId, week.weekStartIso);
          if (!cancelled) setPlan(localPlan);
        } else {
          if (!cancelled) setLoadError("برای نمایش برنامهٔ ساعت مطالعه، ابتدا به یک مشاور متصل شو.");
        }
      } catch (error) {
        console.error("Loading the study room schedule failed:", error);
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "بارگذاری برنامهٔ مطالعه ناموفق بود.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [advisorProfileId, onlineLinkId, student, student.id, weekStartIso]);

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

  const tasks = useMemo(
    () => buildScheduledStudyTasks(cells, columns, rows),
    [cells, columns, rows]
  );
  const currentTask = useMemo(() => findCurrentStudyTask(tasks, new Date(tick)), [tasks, tick]);
  const sessionIsOpen = session?.status === "active" || session?.status === "paused";
  const activeSessionTask = sessionIsOpen
    ? tasks.find((task) => task.cell.id === session?.cellId)
    : undefined;
  const defaultTask = currentTask ?? nextTask(tasks, new Date(tick)) ?? tasks[0];
  const selectedTask = activeSessionTask ??
    tasks.find((task) => task.cell.id === selectedCellId) ??
    defaultTask;
  const displayedSession = session?.cellId === selectedTask?.cell.id ? session : null;
  const runningSinceDate = runningSince.current;
  const elapsedSeconds = displayedSession
    ? displayedSession.elapsedSeconds + (
        displayedSession.status === "active" && runningSinceDate !== null
          ? Math.max(0, Math.floor((tick - runningSinceDate) / 1000))
          : 0
      )
    : 0;
  const presetSeconds = selectedTask
    ? getScheduledTaskSeconds(selectedTask, new Date(tick))
    : 25 * 60;
  const plannedSeconds = displayedSession?.plannedSeconds ?? (
    mode === "pomodoro25" ? 25 * 60 : mode === "pomodoro45" ? 45 * 60 : presetSeconds
  );
  const timerRemaining = phase === "break"
    ? Math.max(0, breakSeconds - Math.floor((tick - (breakStartedAt.current ?? tick)) / 1000))
    : Math.max(0, plannedSeconds - elapsedSeconds);
  const timerProgress = phase === "break"
    ? breakSeconds ? 1 - timerRemaining / breakSeconds : 0
    : plannedSeconds
      ? Math.min(1, Math.max(0, elapsedSeconds / plannedSeconds))
      : 0;
  const active = session?.status === "active";
  const paused = session?.status === "paused";
  const canChangeTask = !active && !paused;

  useEffect(() => {
    const interval = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (sessionIsOpen) return;
      const nextWeekStart = getPersianWeekInfo(new Date()).weekStartIso;
      setWeekStartIso((current) => current === nextWeekStart ? current : nextWeekStart);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [sessionIsOpen]);

  useEffect(() => {
    let cancelled = false;
    if (!plan) return;
    void getRecoverableStudySession({ onlineLinkId, student })
      .then((saved) => {
        if (!cancelled && saved) {
          runningSince.current = null;
          setSession(saved);
          setSelectedCellId(saved.cellId);
          setMode(saved.mode);
        }
      })
      .catch((error: unknown) => {
        console.error("Restoring the previous study session failed:", error);
        if (!cancelled) setSyncError(
          error instanceof Error ? error.message : "بازیابی تایمر قبلی ناموفق بود."
        );
      });
    return () => {
      cancelled = true;
    };
  }, [onlineLinkId, plan, student]);

  useEffect(() => {
    if (!onlineLinkId || !plan) return;
    let activeEffect = true;
    const refreshSchedule = async () => {
      try {
        await syncOnlineStudyPlan({
          linkId: onlineLinkId,
          week: getPersianWeekInfo(weekStartIso),
          advisorProfileId: advisorProfileId ?? "",
          studentProfileId: student.id
        });
        if (activeEffect) setScheduleSyncError(null);
      } catch (error) {
        console.error("Refreshing the online study schedule failed:", error);
        if (activeEffect) {
          setScheduleSyncError(error instanceof Error ? error.message : "به‌روزرسانی برنامهٔ آنلاین ناموفق بود.");
        }
      }
    };
    const interval = window.setInterval(() => void refreshSchedule(), 30_000);
    return () => {
      activeEffect = false;
      window.clearInterval(interval);
    };
  }, [advisorProfileId, onlineLinkId, plan, student.id, weekStartIso]);

  useEffect(() => {
    let activeEffect = true;
    let objectUrl: string | null = null;
    void getStudyRoomBackground()
      .then((saved) => {
        if (!saved?.backgroundImage) return;
        objectUrl = URL.createObjectURL(saved.backgroundImage);
        if (activeEffect) setBackgroundUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((error: unknown) => {
        console.error("Loading the saved study-room background failed:", error);
        if (activeEffect) setSyncError("بارگذاری تصویر پس‌زمینهٔ ذخیره‌شده ناموفق بود.");
      });
    return () => {
      activeEffect = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);

  useEffect(() => {
    const surface = timerSurface.current;
    if (!surface) return;
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === surface);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [plan]);

  const readCurrentElapsed = useCallback(() => {
    const base = session?.elapsedSeconds ?? 0;
    const start = runningSince.current;
    return Math.max(0, base + (
      session?.status === "active" && start !== null
        ? Math.floor((Date.now() - start) / 1000)
        : 0
    ));
  }, [session]);

  const persistProgress = useCallback(async (
    status: StudySessionRecord["status"],
    elapsed = readCurrentElapsed()
  ) => {
    if (!session) return;
    const updated = await saveStudySessionProgress({
      onlineLinkId,
      session,
      elapsedSeconds: Math.min(43200, elapsed),
      status
    });
    if (status === "active") runningSince.current = Date.now();
    else runningSince.current = null;
    setSession(updated);
    setSyncError(null);
  }, [onlineLinkId, readCurrentElapsed, session]);

  const finishSession = useCallback(async (status: "completed" | "stopped") => {
    if (!session || finishing.current) return;
    finishing.current = true;
    try {
      const updated = await saveStudySessionProgress({
        onlineLinkId,
        session,
        elapsedSeconds: Math.min(session.plannedSeconds, readCurrentElapsed()),
        status
      });
      runningSince.current = null;
      setSession(updated);
      setSyncError(null);
      if (status === "completed" && session.mode !== "countdown") {
        const nextRound = pomodoroRounds + 1;
        setPomodoroRounds(nextRound);
        setBreakSeconds(nextRound % 4 === 0 ? 15 * 60 : 5 * 60);
        breakStartedAt.current = Date.now();
        setPhase("break");
      } else {
        setPhase("complete");
      }
    } catch (error) {
      console.error("Saving the completed study session failed:", error);
      setSyncError(error instanceof Error ? error.message : "ذخیرهٔ زمان مطالعه ناموفق بود.");
    } finally {
      finishing.current = false;
    }
  }, [onlineLinkId, pomodoroRounds, readCurrentElapsed, session]);

  useEffect(() => {
    if (!active || phase !== "focus" || elapsedSeconds < plannedSeconds) return;
    void finishSession("completed");
  }, [active, elapsedSeconds, finishSession, phase, plannedSeconds]);

  useEffect(() => {
    if (phase === "break" && timerRemaining === 0) setPhase("complete");
  }, [phase, timerRemaining]);

  useEffect(() => {
    if (!active || !session || heartbeatPending.current) return;
    const interval = window.setInterval(() => {
      if (heartbeatPending.current) return;
      heartbeatPending.current = true;
      void persistProgress("active", readCurrentElapsed())
        .catch((error: unknown) => {
          console.error("Saving study timer progress failed:", error);
          setSyncError(error instanceof Error ? error.message : "همگام‌سازی زمان مطالعه ناموفق بود.");
        })
        .finally(() => {
          heartbeatPending.current = false;
        });
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [active, persistProgress, readCurrentElapsed, session]);

  const handleStart = async () => {
    if (!selectedTask || !canChangeTask) return;
    setSyncError(null);
    try {
      const seconds = mode === "pomodoro25"
        ? 25 * 60
        : mode === "pomodoro45"
          ? 45 * 60
          : getScheduledTaskSeconds(selectedTask);
      const started = await startStudySession({
        onlineLinkId,
        weekStart: plan?.weekStartIso ?? getPersianWeekInfo().weekStartIso,
        cellId: selectedTask.cell.id,
        student,
        mode,
        plannedSeconds: seconds
      });
      runningSince.current = Date.now();
      setSession({ ...started, status: "active" });
      setSelectedCellId(selectedTask.cell.id);
      setPhase("focus");
      setTick(Date.now());
    } catch (error) {
      console.error("Starting the study timer failed:", error);
      setSyncError(error instanceof Error ? error.message : "شروع ساعت مطالعه ناموفق بود.");
    }
  };

  const handleResume = async () => {
    if (!session || session.status !== "paused") return;
    try {
      await persistProgress("active", session.elapsedSeconds);
      setPhase("focus");
    } catch (error) {
      console.error("Resuming the study timer failed:", error);
      setSyncError(error instanceof Error ? error.message : "ادامهٔ تایمر ناموفق بود.");
    }
  };

  const handlePause = useCallback(async () => {
    if (!active) return;
    try {
      await persistProgress("paused");
    } catch (error) {
      console.error("Pausing the study timer failed:", error);
      setSyncError(error instanceof Error ? error.message : "مکث تایمر ناموفق بود.");
    }
  }, [active, persistProgress]);

  const handleRetrySync = async () => {
    if (!session) return;
    try {
      await persistProgress(session.status);
    } catch (error) {
      console.error("Retrying study timer synchronization failed:", error);
      setSyncError(error instanceof Error ? error.message : "همگام‌سازی دوباره ناموفق بود.");
    }
  };

  const handleBackgroundSelection = async (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
      setSyncError("تصویر باید JPG، PNG یا WebP و حداکثر ۸ مگابایت باشد.");
      return;
    }
    try {
      await saveStudyRoomBackground(file, file.type);
      setBackgroundUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(file);
      });
      setSyncError(null);
    } catch (error) {
      console.error("Saving the study-room background failed:", error);
      setSyncError(error instanceof Error ? error.message : "ذخیرهٔ تصویر پس‌زمینه ناموفق بود.");
    }
  };

  const handleFullscreen = async () => {
    if (!timerSurface.current) return;
    try {
      if (document.fullscreenElement === timerSurface.current) {
        await document.exitFullscreen();
      } else if (timerSurface.current.requestFullscreen) {
        await timerSurface.current.requestFullscreen();
      } else {
        setSyncError("حالت تمام‌صفحه در این مرورگر پشتیبانی نمی‌شود.");
      }
    } catch (error) {
      console.error("Changing study timer fullscreen mode failed:", error);
      setSyncError("مرورگر اجازهٔ نمایش تمام‌صفحه را نداد.");
    }
  };

  const resetBackground = async () => {
    try {
      await clearStudyRoomBackground();
      setBackgroundUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
    } catch (error) {
      console.error("Removing the study-room background failed:", error);
      setSyncError(error instanceof Error ? error.message : "حذف تصویر پس‌زمینه ناموفق بود.");
    }
  };

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => () => {
    const current = sessionRef.current;
    const startedAt = runningSince.current;
    if (!current || current.status !== "active" || startedAt === null) return;
    const elapsedSecondsAtExit = Math.min(
      current.plannedSeconds,
      current.elapsedSeconds + Math.floor((Date.now() - startedAt) / 1000)
    );
    void saveStudySessionProgress({
      onlineLinkId,
      session: current,
      elapsedSeconds: elapsedSecondsAtExit,
      status: "paused"
    }).catch((error: unknown) => {
      console.error("Pausing the study timer during navigation failed:", error);
    });
  }, [onlineLinkId]);

  useEffect(() => {
    if (!active) return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") void handlePause();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [active, handlePause]);

  const ringStyle = {
    "--timer-progress": `${timerProgress * 100}%`
  } as CSSProperties;
  const surfaceStyle = backgroundUrl
    ? { "--study-background-image": `url("${backgroundUrl}")` } as CSSProperties
    : undefined;
  const currentTime = new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(tick));

  return (
    <section
      ref={timerSurface}
      className={`${styles.studyRoom} ${isFullscreen ? styles.fullscreen : ""}`}
      style={surfaceStyle}
      dir="rtl"
      aria-label="اتاق ساعت مطالعه"
    >
      <div className={styles.ambientGlow} aria-hidden="true" />
      <header className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.eyebrow}><Sparkles size={14} /> تمرکز هدفمند</span>
          <h2>اتاق ساعت مطالعه</h2>
          <p>زمان هر تسک از برنامهٔ هفتگی انتخاب می‌شود و پس از مکث یا پایان ذخیره خواهد شد.</p>
        </div>
        <div className={styles.headerActions}>
          <label className={styles.backgroundButton}>
            <ImagePlus size={16} />
            تصویر پس‌زمینه
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => void handleBackgroundSelection(event.target.files?.[0])}
            />
          </label>
          {backgroundUrl && (
            <button type="button" className={styles.clearBackground} onClick={() => void resetBackground()}>
              حذف تصویر
            </button>
          )}
          <button type="button" className={styles.fullscreenButton} onClick={() => void handleFullscreen()}>
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            {isFullscreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
          </button>
        </div>
      </header>

      {scheduleSyncError && (
        <p className={styles.scheduleSyncNotice} role="status">
          به‌روزرسانی آنلاین برنامه ناموفق بود؛ داده‌های ذخیره‌شده نمایش داده می‌شوند. {scheduleSyncError}
        </p>
      )}

      {loadError ? (
        <div className={styles.stateMessage} role="status">{loadError}</div>
      ) : loading ? (
        <div className={styles.stateMessage}>در حال هماهنگ‌سازی برنامهٔ هفته...</div>
      ) : tasks.length === 0 ? (
        <div className={styles.stateMessage}>
          <BookOpenText size={23} />
          <strong>تسک زمان‌بندی‌شده‌ای برای مطالعه پیدا نشد</strong>
          <span>از مشاورت بخواه در جدول هفتگی، برای تسک یک روز و بازهٔ زمانی ثبت کند.</span>
        </div>
      ) : (
        <div className={styles.workspace}>
          <aside className={styles.taskSidebar}>
            <div className={styles.taskListHeading}>
              <div><small>برنامهٔ شما</small><strong>تسک‌های مطالعه</strong></div>
              <span><Clock3 size={14} /> {currentTime}</span>
            </div>
            <div className={styles.taskList}>
              {tasks.map((task) => {
                const selected = selectedTask?.cell.id === task.cell.id;
                const scheduledNow = currentTask?.cell.id === task.cell.id;
                const liveSeconds = active && task.cell.id === session?.cellId
                  ? Math.max(0, elapsedSeconds - (session?.elapsedSeconds ?? 0))
                  : 0;
                return (
                  <button
                    type="button"
                    key={task.cell.id}
                    className={`${styles.taskCard} ${selected ? styles.taskCardSelected : ""}`}
                    onClick={() => {
                      if (canChangeTask) {
                        setSelectedCellId(task.cell.id);
                        setPhase("focus");
                      }
                    }}
                    disabled={!canChangeTask && !selected}
                    aria-pressed={selected}
                  >
                    <span className={styles.taskCardTop}>
                      <strong>{task.cell.title}</strong>
                      {scheduledNow && <small>اکنون</small>}
                    </span>
                    <span>{task.day.title} · {task.time.title}</span>
                    <span className={styles.taskCardBottom}>
                      <span>{formatDuration((task.cell.actualStudySeconds ?? 0) + liveSeconds)} مطالعه</span>
                      {task.cell.isCompleted && <Check size={14} aria-label="تکمیل‌شده" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className={styles.timerColumn}>
            {selectedTask ? (
              <article className={styles.timerCard}>
                <div className={styles.timerTopline}>
                  <span className={styles.liveStatus}>
                    <i /> {active ? "در حال مطالعه" : paused ? "تایمر مکث شده" : phase === "break" ? "زمان استراحت" : "آمادهٔ تمرکز"}
                  </span>
                  <span className={styles.timerMode}>{MODE_LABELS[displayedSession?.mode ?? mode]}</span>
                </div>

                <div className={styles.taskIdentity}>
                  <small>تسک انتخاب‌شده</small>
                  <h3>{selectedTask.cell.title}</h3>
                  <span>{selectedTask.day.title} · {selectedTask.time.title}</span>
                </div>

                <div className={styles.timerFace} style={ringStyle}>
                  <div className={styles.timerOrb}>
                    {phase === "break" ? <Coffee size={22} /> : <Timer size={22} />}
                    <strong>{formatTime(timerRemaining)}</strong>
                    <span>{phase === "break" ? "استراحت کوتاه" : active || paused ? "زمان باقی‌مانده" : "زمان هدف"}</span>
                  </div>
                </div>

                <div className={styles.timerMetrics}>
                  <span><small>زمان مطالعهٔ این تسک</small><strong>{formatTime((selectedTask.cell.actualStudySeconds ?? 0) + elapsedSeconds - (displayedSession?.elapsedSeconds ?? 0))}</strong></span>
                  <span><small>مدت این نوبت</small><strong>{formatDuration(elapsedSeconds)}</strong></span>
                </div>

                <div className={styles.modePicker} aria-label="روش زمان‌سنجی">
                  {(["countdown", "pomodoro25", "pomodoro45"] as const).map((item) => (
                    <button
                      type="button"
                      key={item}
                      className=                      {(displayedSession?.mode ?? mode) === item ? styles.modeActive : styles.modeButton}
                      disabled={!canChangeTask}
                      onClick={() => {
                        setMode(item);
                        if (!sessionIsOpen) setSession(null);
                        setPhase("focus");
                      }}
                    >
                      {MODE_LABELS[item]}
                    </button>
                  ))}
                </div>

                <div className={styles.timerControls}>
                  {!active && !paused && phase !== "break" && (
                    <button type="button" className={styles.startButton} onClick={() => void handleStart()}>
                      <Play size={17} fill="currentColor" />
                      شروع مطالعه
                    </button>
                  )}
                  {active && (
                    <button type="button" className={styles.pauseButton} onClick={() => void handlePause()}>
                      <Pause size={17} fill="currentColor" />
                      مکث
                    </button>
                  )}
                  {paused && (
                    <button type="button" className={styles.startButton} onClick={() => void handleResume()}>
                      <Play size={17} fill="currentColor" />
                      ادامه
                    </button>
                  )}
                  {active && (
                    <button type="button" className={styles.stopButton} onClick={() => void finishSession("stopped")}>
                      <Square size={15} fill="currentColor" />
                      پایان و ذخیره
                    </button>
                  )}
                  {paused && (
                    <button type="button" className={styles.stopButton} onClick={() => void finishSession("stopped")}>
                      <Square size={15} fill="currentColor" />
                      پایان و ذخیره
                    </button>
                  )}
                  {phase === "break" && (
                    <>
                      <button
                        type="button"
                        className={styles.pauseButton}
                        onClick={() => setBreakSeconds((seconds) => Math.max(0, seconds - 60))}
                      >
                        <RotateCcw size={16} /> یک دقیقه کمتر
                      </button>
                      <button type="button" className={styles.startButton} onClick={() => {
                        setPhase("focus");
                        breakStartedAt.current = null;
                        setSession(null);
                        setMode((current) => current === "countdown" ? "pomodoro25" : current);
                      }}>
                        <Play size={17} fill="currentColor" /> شروع چرخهٔ بعد
                      </button>
                    </>
                  )}
                  {phase === "complete" && session?.status === "completed" && (
                    <span className={styles.completedMessage}><Check size={16} /> این نوبت ذخیره شد</span>
                  )}
                </div>
                {syncError && (
                  <div className={styles.syncError} role="alert">
                    <span>{syncError}</span>
                    {session && (active || paused) && (
                      <button type="button" onClick={() => void handleRetrySync()}>
                        تلاش دوباره برای ذخیره
                      </button>
                    )}
                  </div>
                )}
              </article>
            ) : (
              <article className={styles.noTaskCard}>
                <BookOpenText size={27} />
                <h3>تسکی برای زمان‌سنجی انتخاب کن</h3>
                <p>تسک فعال جدول هفتگی به‌صورت خودکار انتخاب می‌شود؛ یا یکی از تسک‌ها را از فهرست باز کن.</p>
              </article>
            )}
            <div className={styles.timerHint}>
              <Sparkles size={16} />
              <span>فقط زمان مطالعهٔ فعال ذخیره می‌شود؛ زمان استراحت پومودورو جزو زمان تسک نیست.</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
