import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowDownLeft,
  ArrowUpLeft,
  Check,
  CircleCheck,
  CircleX,
  Copy,
  GraduationCap,
  Link2,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UsersRound,
  UserRound
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { Toaster, toast } from "sonner";

import type {
  CommunityProfileRecord,
  CommunityProfileRole,
  ConsultationLinkRecord,
  MorningReportRecord,
  EndOfDayReportRecord
} from "../../storage/models/storage.types";
import { inkoraDB } from "../../storage/db/inkora.db";
import {
  getConsultationLinkForStudent,
  getConsultationLinksForAdvisor
} from "../services/communityService";
import { WeeklyPlanner } from "../../counselor-room/weekly-planner/components/WeeklyPlanner";
import { StudyRoom } from "../../counselor-room/study-room/components/StudyRoom";
import { ExamCenter } from "../../counselor-room/exams/components/ExamCenter";
import {
  apiCreateCounselorLink,
  apiListCounselorLinks,
  apiRespondToCounselorLink,
  type ApiCounselorLink
} from "../../../services/api/inkoraApi";
import { isApiConfigured } from "../../../services/api/client";
import { isValidCommunityCode, sanitizeCommunityCodeInput } from "../services/communityCode";
import { selectOnlineCounselorLink } from "../services/onlineCounselorLink";
import styles from "./AdvisorRoom.module.css";

const EMPTY_CONSULTATION_LINKS: ConsultationLinkRecord[] = [];
const EMPTY_COMMUNITY_PROFILES: CommunityProfileRecord[] = [];

interface AdvisorRoomProps {
  profile?: CommunityProfileRecord;
  onOpenProfile: () => void;
}

export function AdvisorRoom({ profile, onOpenProfile }: AdvisorRoomProps) {
  const links = useLiveQuery(
    () => {
      if (!profile) return Promise.resolve([] as ConsultationLinkRecord[]);
      return profile.role === "advisor"
        ? getConsultationLinksForAdvisor(profile.canonicalCode)
        : getConsultationLinkForStudent(profile.id).then(
            (link) => link ? [link] : []
          );
    },
    [profile?.id, profile?.canonicalCode, profile?.role]
  ) ?? EMPTY_CONSULTATION_LINKS;
  const profileDirectory = useLiveQuery(
    () => inkoraDB.communityProfiles.toArray(),
    []
  ) ?? EMPTY_COMMUNITY_PROFILES;
  const morningReports = useLiveQuery(
    () => profile
      ? inkoraDB.morningReports
          .where(profile.role === "advisor" ? "advisorProfileId" : "studentProfileId")
          .equals(profile.id)
          .toArray()
      : Promise.resolve([] as MorningReportRecord[]),
    [profile?.id, profile?.role]
  ) ?? [];
  const endOfDayReports = useLiveQuery(
    () => profile
      ? inkoraDB.endOfDayReports
          .where(profile.role === "advisor" ? "advisorProfileId" : "studentProfileId")
          .equals(profile.id)
          .toArray()
      : Promise.resolve([] as EndOfDayReportRecord[]),
    [profile?.id, profile?.role]
  ) ?? [];
  const [selectedStudentProfileId, setSelectedStudentProfileId] = useState<string | null>(null);
  const [advisorCodeInput, setAdvisorCodeInput] = useState("");
  const [onlineLinks, setOnlineLinks] = useState<ApiCounselorLink[] | null>(null);
  const [onlineLinksError, setOnlineLinksError] = useState<string | null>(null);
  const [connectionSubmitting, setConnectionSubmitting] = useState(false);
  const [selectedOnlineLinkId, setSelectedOnlineLinkId] = useState<string | null>(null);
  const profileId = profile?.id;

  const refreshOnlineLinks = useCallback(async () => {
    if (!profileId || !isApiConfigured()) return;
    try {
      const response = await apiListCounselorLinks();
      setOnlineLinks(response.data);
      setOnlineLinksError(null);
    } catch (error) {
      console.error("Loading online counselor links failed:", error);
      setOnlineLinksError(error instanceof Error ? error.message : "دریافت پیوندها ناموفق بود.");
      setOnlineLinks([]);
    }
  }, [profileId]);

  useEffect(() => {
    if (!profileId || !isApiConfigured()) return;
    void refreshOnlineLinks();
    const refreshInterval = window.setInterval(() => {
      void refreshOnlineLinks();
    }, 15_000);
    return () => {
      window.clearInterval(refreshInterval);
    };
  }, [profileId, refreshOnlineLinks]);

  const handleRequestAdvisor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (connectionSubmitting) return;
    const code = sanitizeCommunityCodeInput(advisorCodeInput);
    if (!isValidCommunityCode(code)) {
      toast.error("کد باید شامل ۶ رقم انگلیسی و ۴ حرف انگلیسی باشد.");
      return;
    }
    setConnectionSubmitting(true);
    try {
      await apiCreateCounselorLink(code);
      setAdvisorCodeInput("");
      toast.success("درخواست اتصال برای مشاور فرستاده شد.");
      await refreshOnlineLinks();
    } catch (error) {
      console.error("Requesting an online counselor link failed:", error);
      toast.error(error instanceof Error ? error.message : "ارسال درخواست اتصال ناموفق بود.");
    } finally {
      setConnectionSubmitting(false);
    }
  };

  const handleLinkDecision = async (link: ApiCounselorLink, decision: "accept" | "reject") => {
    try {
      await apiRespondToCounselorLink(link.id, decision);
      toast.success(decision === "accept" ? "اتصال با محصل برقرار شد." : "درخواست اتصال رد شد.");
      await refreshOnlineLinks();
    } catch (error) {
      console.error("Responding to an online counselor link failed:", error);
      toast.error(error instanceof Error ? error.message : "به‌روزرسانی درخواست ناموفق بود.");
    }
  };

  const selectedStudentProfile = useMemo(() => {
    if (profile?.role !== "advisor") return undefined;
    const selectedLink = links.find((link) =>
      link.studentProfileId === selectedStudentProfileId
    ) ?? links[0];
    if (!selectedLink) return undefined;
    return profileDirectory.find((candidate) =>
      candidate.id === selectedLink.studentProfileId
    ) ?? {
      id: selectedLink.studentProfileId,
      name: selectedLink.studentName,
      code: selectedLink.studentCode,
      canonicalCode: selectedLink.studentCode,
      role: "student" as const,
      createdAt: selectedLink.createdAt
    };
  }, [links, profile?.role, profileDirectory, selectedStudentProfileId]);

  const studentAdvisorProfile = useMemo(() => {
    if (profile?.role !== "student") return undefined;
    const link = links[0];
    if (!link) return undefined;
    return profileDirectory.find((candidate) =>
      candidate.id === link.advisorProfileId
    ) ?? {
      id: link.advisorProfileId ?? "",
      name: link.advisorName ?? "مشاور ثبت‌شده",
      code: link.advisorCode,
      canonicalCode: link.advisorCodeCanonical,
      role: "advisor" as const,
      createdAt: link.createdAt
    };
  }, [links, profile?.role, profileDirectory]);

  const onlineSelection = useMemo(
    () => selectOnlineCounselorLink(onlineLinks ?? [], profile, selectedOnlineLinkId),
    [onlineLinks, profile, selectedOnlineLinkId]
  );
  const plannerStudent = profile?.role === "advisor"
    ? isApiConfigured()
      ? onlineSelection?.counterpart
      : selectedStudentProfile
    : undefined;
  const plannerAdvisor = profile?.role === "student"
    ? isApiConfigured()
      ? onlineSelection?.counterpart
      : studentAdvisorProfile
    : undefined;

  const handleCopyCode = async () => {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.code);
      toast.success("کد کپی شد.");
    } catch (error) {
      console.error("Copying the consultation code failed:", error);
      toast.error("کپی خودکار ممکن نشد؛ کد را انتخاب و دستی کپی کن.");
    }
  };

  return (
    <section className={styles.page} dir="rtl">
      <Toaster position="top-center" dir="rtl" richColors />
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>ارتباط هدفمند</span>
          <h1>اتاق مشاور</h1>
          <p>کد اختصاصی، پیوند محصل و مشاور و فضای مدیریت ارتباط.</p>
        </div>
        <button
          type="button"
          className={styles.newProfileButton}
          onClick={onOpenProfile}
        >
          <UserRound size={17} />
          مشاهده پروفایل
        </button>
      </header>

      <div className={styles.localNotice}>
        <span><ShieldCheck size={17} /></span>
        <p>
          پیوند با کد مشاور در سرور ذخیره می‌شود و پس از تأیید طرف مقابل فعال خواهد شد.
        </p>
      </div>

      {profile && (
        <section className={styles.onlineConnections} aria-labelledby="online-connections-heading">
          <header className={styles.onlineConnectionsHeader}>
            <div>
              <h2 id="online-connections-heading">اتصال آنلاین محصل و مشاور</h2>
              <p>{profile.role === "student" ? "کد مشاور را وارد کن." : "درخواست‌ها و پیوندهای فعال؛ انتخاب محصل، برنامه هفتگی‌اش را باز می‌کند."}</p>
            </div>
            <button type="button" onClick={() => void refreshOnlineLinks()} disabled={!isApiConfigured()} aria-label="به‌روزرسانی پیوندها">
              <RefreshCw size={15} />
              به‌روزرسانی
            </button>
          </header>

          {profile.role === "student" && (
            <form className={styles.codeRequestForm} onSubmit={(event) => void handleRequestAdvisor(event)}>
              <label htmlFor="advisor-code-input">کد مشاور</label>
              <div>
                <input
                  id="advisor-code-input"
                  value={advisorCodeInput}
                  onChange={(event) => setAdvisorCodeInput(sanitizeCommunityCodeInput(event.target.value))}
                  inputMode="text"
                  autoComplete="off"
                  dir="ltr"
                  maxLength={10}
                  placeholder="۶ رقم + ۴ حرف انگلیسی"
                  aria-describedby="advisor-code-hint"
                  disabled={!isApiConfigured() || connectionSubmitting}
                />
                <button type="submit" disabled={!isApiConfigured() || connectionSubmitting || !isValidCommunityCode(advisorCodeInput)}>
                  <Send size={15} />
                  {connectionSubmitting ? "در حال ارسال..." : "درخواست اتصال"}
                </button>
              </div>
              <small id="advisor-code-hint">
                {isApiConfigured()
                  ? "پس از ارسال، مشاور درخواست را تأیید می‌کند."
                  : "اتصال آنلاین در این نسخه پیکربندی نشده است."}
              </small>
            </form>
          )}

          {onlineLinksError && <p className={styles.onlineLinksError} role="alert">{onlineLinksError}</p>}
          {(onlineLinks?.length ?? 0) > 0 ? (
            <div className={styles.onlineLinkList}>
              {onlineLinks?.map((link) => {
                const counterpartName = profile.role === "advisor" ? link.student_name : link.advisor_name;
                const canRespond = link.status === "pending" && (
                  link.requested_by_user_id
                    ? link.requested_by_user_id !== profile.id
                    : profile.role === "student"
                );
                const isSelectable = profile.role === "advisor" && link.status === "active";
                const isSelected = onlineSelection?.link.id === link.id;
                return (
                  <article
                    className={`${styles.onlineLinkCard} ${isSelected ? styles.onlineLinkCardSelected : ""}`}
                    key={link.id}
                    role={isSelectable ? "button" : undefined}
                    tabIndex={isSelectable ? 0 : undefined}
                    aria-pressed={isSelectable ? isSelected : undefined}
                    onClick={isSelectable ? () => setSelectedOnlineLinkId(link.id) : undefined}
                    onKeyDown={isSelectable ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedOnlineLinkId(link.id);
                      }
                    } : undefined}
                  >
                    <span className={styles.connectionAvatar}>
                      {profile.role === "advisor" ? <GraduationCap size={18} /> : <ShieldCheck size={18} />}
                    </span>
                    <strong>{counterpartName || (profile.role === "advisor" ? "محصل" : "مشاور")}</strong>
                    <span className={link.status === "active" ? styles.connectedBadge : styles.pendingBadge}>
                      {link.status === "active" ? "متصل" : link.status === "pending" ? "در انتظار تأیید" : link.status === "rejected" ? "ردشده" : "لغوشده"}
                    </span>
                    {canRespond && (
                      <div className={styles.linkActions}>
                        <button type="button" onClick={() => void handleLinkDecision(link, "accept")} aria-label="پذیرفتن درخواست اتصال">
                          <CircleCheck size={16} /> پذیرش
                        </button>
                        <button type="button" onClick={() => void handleLinkDecision(link, "reject")} aria-label="رد درخواست اتصال">
                          <CircleX size={16} /> رد
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : onlineLinks !== null && !onlineLinksError ? (
            <p className={styles.noOnlineLinks}>هنوز پیوند آنلاین یا درخواست اتصالی ثبت نشده است.</p>
          ) : null}
        </section>
      )}

      {profile && !isApiConfigured() && (
        <div className={styles.dashboard}>
          <section className={styles.identityCard}>
            <div className={styles.identityTop}>
              <span className={profile.role === "advisor" ? styles.identityIcon : styles.studentIcon}>
                {profile.role === "advisor" ? <ShieldCheck size={21} /> : <GraduationCap size={21} />}
              </span>
              <span className={profile.role === "advisor" ? styles.roleBadge : styles.studentBadge}>
                {profile.role === "advisor" ? "مشاور" : "محصل"}
              </span>
            </div>
            <h2>{profile.name}</h2>
            <p>
              {profile.role === "advisor"
                ? "این کد را با محصل به‌اشتراک بگذار تا درخواست پیوند بسازد."
                : "کد مشاور ثبت‌شده در پروفایل محلی تو."}
            </p>
            <div className={styles.codeBox}>
              <span className={styles.codeLabel}>
                {profile.role === "advisor" ? "کد مشاور تو" : "کد اختصاصی تو"}
              </span>
              <div className={styles.codeValue} dir="ltr" aria-label={`کد ${profile.code}`}>
                {profile.code.split("").map((digit, index) => (
                  <span key={`${index}-${digit}`}>{digit}</span>
                ))}
              </div>
              <button type="button" className={styles.copyButton} onClick={() => void handleCopyCode()}>
                <Copy size={15} /> کپی کد
              </button>
              <small>۱۰ نویسه · ۶ رقم و ۴ حرف انگلیسی</small>
            </div>
          </section>

          <section className={styles.connections}>
            <div className={styles.connectionsHeader}>
              <span className={styles.connectionsIcon}>
                {profile.role === "advisor" ? <UsersRound size={18} /> : <Link2 size={18} />}
              </span>
              <div>
                <h2>{profile.role === "advisor" ? "محصل‌های پیوندشده" : "مشاور من"}</h2>
                <p>
                  {profile.role === "advisor"
                    ? `${links.length.toLocaleString("fa-IR")} پیوند محلی`
                    : "وضعیت پیوند با کد واردشده"}
                </p>
              </div>
            </div>

            {links.length > 0 ? (
              <div className={styles.connectionList}>
                {links.map((link) => (
                  <ConnectionCard
                    key={link.id}
                    link={link}
                    role={profile.role}
                    selected={
                      profile.role === "advisor"
                        ? selectedStudentProfile?.id === link.studentProfileId
                        : undefined
                    }
                    onSelect={
                      profile.role === "advisor"
                        ? () => setSelectedStudentProfileId(link.studentProfileId)
                        : undefined
                    }
                  />
                ))}
              </div>
            ) : (
              <div className={styles.emptyConnections}>
                <span><Link2 size={22} /></span>
                <strong>
                  {profile.role === "advisor"
                    ? "هنوز محصلی پیوند نشده"
                    : "پیوند محلی در انتظار است"}
                </strong>
                <p>
                  {profile.role === "advisor"
                    ? "کد مشاوره‌ات را به اشتراک بگذار؛ با ثبت آن، پیوند این دستگاه در اینجا دیده می‌شود."
                    : "محصل هنگام ساخت حساب، کد یک مشاور ثبت‌شده در همین مرورگر را وارد می‌کند."}
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {profile?.role === "advisor" && plannerStudent && (
        <WeeklyPlanner
          key={`${onlineSelection?.link.id ?? "local"}:${plannerStudent.id}`}
          profile={profile}
          advisor={profile}
          student={plannerStudent}
          onlineLinkId={onlineSelection?.link.id}
          morningReports={morningReports}
          endOfDayReports={endOfDayReports}
        />
      )}

      {profile?.role === "student" && (
        <StudyRoom
          student={profile}
          onlineLinkId={onlineSelection?.link.id}
          advisorProfileId={plannerAdvisor?.id || studentAdvisorProfile?.id}
        />
      )}

      {profile?.role === "student" && plannerAdvisor && (
        <WeeklyPlanner
          key={`${onlineSelection?.link.id ?? "local"}:${profile.id}`}
          profile={profile}
          advisor={plannerAdvisor}
          student={profile}
          onlineLinkId={onlineSelection?.link.id}
          morningReports={morningReports}
          endOfDayReports={endOfDayReports}
        />
      )}

      {profile && (
        <ExamCenter
          profile={profile}
          advisor={profile.role === "advisor" ? profile : studentAdvisorProfile}
          student={profile.role === "advisor" ? selectedStudentProfile : profile}
        />
      )}

      <section className={styles.howItWorks}>
        <div className={styles.howHeading}>
          <span><Sparkles size={17} /></span>
          <div>
            <h2>شروع ارتباط</h2>
            <p>فرایند اتصال محلی در سه قدم</p>
          </div>
        </div>
        <div className={styles.steps}>
          <Step
            number="۰۱"
            title="مشاور کد می‌سازد"
            description="کد ۱۰نویسه‌ای از پروفایل مشاور کپی می‌شود."
            icon={<ArrowUpLeft size={17} />}
          />
          <Step
            number="۰۲"
            title="محصل درخواست می‌فرستد"
            description="محصل کد ۱۰نویسه‌ای را در همین اتاق وارد می‌کند."
            icon={<ArrowDownLeft size={17} />}
          />
          <Step
            number="۰۳"
            title="مشاور تأیید می‌کند"
            description="پس از پذیرش، پیوند در D1 برای هر دو حساب فعال می‌شود."
            icon={<Check size={17} />}
          />
        </div>
      </section>

    </section>
  );
}

function ConnectionCard({
  link,
  role,
  selected,
  onSelect
}: {
  link: ConsultationLinkRecord;
  role: CommunityProfileRole;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const mainName = role === "advisor"
    ? link.studentName
    : link.advisorName ?? "مشاور ثبت‌شده";
  const code = role === "advisor" ? link.studentCode : link.advisorCode;
  const isLocal = role === "advisor" || Boolean(link.advisorProfileId);

  return (
    <article
      className={`${styles.connectionCard} ${selected ? styles.connectionCardSelected : ""}`}
      onClick={onSelect}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={onSelect ? (event) => {
        if (event.key === "Enter" || event.key === " ") onSelect();
      } : undefined}
    >
      <span className={styles.connectionAvatar}>
        {role === "advisor" ? <GraduationCap size={18} /> : <ShieldCheck size={18} />}
      </span>
      <div className={styles.connectionInfo}>
        <strong>{mainName}</strong>
        <span dir="ltr">کد {code}</span>
      </div>
      <span className={isLocal ? styles.connectedBadge : styles.pendingBadge}>
        {isLocal ? "محلی" : "ثبت‌شده"}
      </span>
    </article>
  );
}

function Step({
  number,
  title,
  description,
  icon
}: {
  number: string;
  title: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <article className={styles.step}>
      <span className={styles.stepNumber}>{number}</span>
      <span className={styles.stepIcon}>{icon}</span>
      <strong>{title}</strong>
      <p>{description}</p>
    </article>
  );
}
