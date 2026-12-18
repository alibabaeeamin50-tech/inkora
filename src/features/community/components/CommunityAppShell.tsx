import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  BookOpenText,
  CheckCheck,
  MessageCircle,
  ShieldCheck,
  UsersRound,
  ChevronDown,
  Sparkles,
  LogOut,
  MessageSquareText,
  ClipboardCheck,
  FileImage,
  Settings2,
  X
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";

import { EditorWorkspace } from "../../editor/components/EditorWorkspace";
import { LibraryHome } from "../../library/components/LibraryHome";
import {
  createCommunitySession,
  getCommunityNotifications,
  markAllCommunityNotificationsRead,
  markCommunityNotificationRead,
  type CommunitySession
} from "../services/communityService";
import type { CommunityNotificationRecord } from "../../storage/models/storage.types";
import { AuthScreen } from "./AuthScreen";
import { ProfilePage } from "./ProfilePage";
import { AccountSettingsPage } from "./AccountSettingsPage";
import { ChatRoom } from "./ChatRoom";
import { sendQuickContextMessage } from "../services/communityService";
import type { ChatLinkContext } from "../../storage/models/storage.types";
import { AdvisorRoom } from "./AdvisorRoom";
import { AnswerSheetBuilder } from "../../answer-sheets/components/AnswerSheetBuilder";
import { OnlineReports } from "../../reports/components/OnlineReports";
import { isApiConfigured } from "../../../services/api/client";
import { isValidCommunityCode, normalizeCommunityCode } from "../services/communityCode";
import { useAuth } from "../../auth/context/AuthProvider";
import styles from "./CommunityAppShell.module.css";

type AppSection = "library" | "chat" | "advisor" | "answer-sheet" | "profile" | "reports" | "settings";

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  description: string;
  icon: typeof BookOpenText;
}> = [
  {
    id: "library",
    label: "یادداشت و کتابخانه",
    description: "اسناد و فضای کار",
    icon: BookOpenText
  },
  {
    id: "chat",
    label: "چت‌روم",
    description: "گفت‌وگو و اشتراک فایل",
    icon: MessageCircle
  },
  {
    id: "advisor",
    label: "اتاق مشاور",
    description: "پیوند محصل و مشاور",
    icon: ShieldCheck
  },
  {
    id: "answer-sheet",
    label: "پاسخ‌برگ‌ساز",
    description: "ساخت و دانلود پاسخ‌برگ آزمون",
    icon: FileImage
  },
  {
    id: "reports",
    label: "گزارش کار",
    description: "گزارش آنلاین و بررسی مدیر",
    icon: ClipboardCheck
  },
  {
    id: "profile",
    label: "پروفایل",
    description: "حساب و اطلاعات شخصی",
    icon: UsersRound
  },
  {
    id: "settings",
    label: "تنظیمات",
    description: "تنظیم نوع حساب",
    icon: Settings2
  }
];

export function CommunityAppShell() {
  const {
    status: authStatus,
    user: onlineUser,
    error: authError,
    recoveryMode,
    signOut,
    refreshProfile,
    retry
  } = useAuth();
  const [activeSection, setActiveSection] = useState<AppSection>("library");
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [session, setSession] = useState<CommunitySession | null>();
  const [profileSetupError, setProfileSetupError] = useState<string | null>(null);
  const [profileSetupAttempt, setProfileSetupAttempt] = useState(0);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [chatTargetConversationId, setChatTargetConversationId] = useState<string | null>(null);
  const clearChatTarget = useCallback(
    () => setChatTargetConversationId(null),
    []
  );
  const notifications = useLiveQuery(
    () => session
      ? getCommunityNotifications(session.profile.id)
      : Promise.resolve([] as CommunityNotificationRecord[]),
    [session?.profile.id]
  ) ?? [];
  const unreadNotificationCount = notifications.filter(
    (notification) => notification.readAt === undefined
  ).length;
  const communityRole = onlineUser?.communityRole ?? session?.profile.role;
  const displayedSection = communityRole !== "advisor" && activeSection === "answer-sheet"
    ? "advisor"
    : activeSection;

  useEffect(() => {
    let cancelled = false;
    if (authStatus !== "authenticated" || !onlineUser) {
      setSession(authStatus === "unauthenticated" ? null : undefined);
      setProfileSetupError(null);
      return () => {
        cancelled = true;
      };
    }

    setSession(undefined);
    setProfileSetupError(null);
    void createCommunitySession(onlineUser)
      .then((currentSession) => {
        if (!cancelled) setSession(currentSession);
      })
      .catch((error: unknown) => {
        console.error("Preparing the local community profile failed.");
        if (!cancelled) {
          setProfileSetupError(
            error instanceof Error ? error.message : "آماده‌سازی پروفایل محلی ناموفق بود."
          );
          setSession(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authStatus, onlineUser, profileSetupAttempt]);

  const handleLogout = async () => {
    try {
      await signOut();
      setActiveSection("library");
      setActiveDocumentId(null);
    } catch (error) {
      console.error("Signing out failed.");
      window.alert(
        error instanceof Error ? error.message : "خروج از حساب ناموفق بود."
      );
    }
  };

  const handleProfileUpdated = (profile: CommunitySession["profile"]) => {
    setSession((current) =>
      current ? { ...current, profile } : current
    );
    void refreshProfile().catch(() => {
      console.error("Refreshing the signed-in profile failed.");
      window.alert("نام ذخیره شد؛ بازخوانی اطلاعات حساب ناموفق بود. صفحه را دوباره بارگذاری کن.");
    });
  };

  const navigateToSection = (section: AppSection) => {
    if (section === "answer-sheet" && session?.profile.role !== "advisor") return;
    setNotificationsOpen(false);
    if (activeDocumentId) {
      setActiveDocumentId(null);
    }
    setActiveSection(section);
  };

  const handleQuickContextMessage = async (recipientProfileId: string, context: ChatLinkContext) => {
    if (!session) return;
    try {
      const conversation = await sendQuickContextMessage({
        senderProfileId: session.profile.id,
        senderName: session.profile.name,
        recipientProfileId,
        context
      });
      setChatTargetConversationId(conversation.id);
      setActiveSection("chat");
      setActiveDocumentId(null);
    } catch (error) {
      console.error("Sending a linked quick message failed:", error);
      window.alert(error instanceof Error ? error.message : "ارسال پیام فوری ناموفق بود.");
    }
  };

  const openNotification = async (notification: CommunityNotificationRecord) => {
    if (!session) return;
    try {
      if (notification.readAt === undefined) {
        await markCommunityNotificationRead(notification.id, session.profile.id);
      }
      if (notification.conversationId) {
        setChatTargetConversationId(notification.conversationId);
        setActiveSection("chat");
        setActiveDocumentId(null);
      } else if (notification.kind.includes("exam")) {
        setActiveSection("advisor");
        setActiveDocumentId(null);
      }
      setNotificationsOpen(false);
    } catch (error) {
      console.error("Opening a local notification failed:", error);
      window.alert(error instanceof Error ? error.message : "باز کردن اعلان ناموفق بود.");
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!session) return;
    try {
      await markAllCommunityNotificationsRead(session.profile.id);
    } catch (error) {
      console.error("Marking local notifications as read failed:", error);
      window.alert(error instanceof Error ? error.message : "به‌روزرسانی اعلان‌ها ناموفق بود.");
    }
  };

  const resolvedProfile = useMemo(() => {
    if (!session) return null;
    if (!onlineUser) return session.profile;
    const communityCode = onlineUser.communityCode && isValidCommunityCode(onlineUser.communityCode)
      ? onlineUser.communityCode
      : session.profile.code;
    if (
      onlineUser.communityRole === session.profile.role &&
      communityCode === session.profile.code
    ) {
      return session.profile;
    }
    return {
      ...session.profile,
      role: onlineUser.communityRole,
      code: communityCode,
      canonicalCode: communityCode === session.profile.code
        ? session.profile.canonicalCode
        : normalizeCommunityCode(communityCode)
    };
  }, [session, onlineUser]);

  if (recoveryMode) {
    return <AuthScreen />;
  }

  if (authStatus === "loading" || authStatus === "synchronizing") {
    return (
      <div className={styles.state} dir="rtl">
        <Sparkles size={24} />
        <span>در حال بررسی نشست امن...</span>
      </div>
    );
  }

  if (authStatus === "error") {
    return (
      <div className={styles.state} dir="rtl" role="alert">
        <h1>بررسی حساب ناموفق بود</h1>
        <p>{authError}</p>
        <button type="button" onClick={retry}>تلاش دوباره</button>
        <button type="button" onClick={() => void handleLogout()}>خروج از حساب</button>
      </div>
    );
  }

  if (authStatus === "unauthenticated") {
    return <AuthScreen />;
  }

  if (profileSetupError) {
    return (
      <div className={styles.state} dir="rtl" role="alert">
        <h1>آماده‌سازی فضای محلی ناموفق بود</h1>
        <p>{profileSetupError}</p>
        <button type="button" onClick={() => setProfileSetupAttempt((attempt) => attempt + 1)}>
          تلاش دوباره
        </button>
        <button type="button" onClick={() => void handleLogout()}>خروج از حساب</button>
      </div>
    );
  }

  if (session === undefined) {
    return (
      <div className={styles.state} dir="rtl">
        <Sparkles size={24} />
        <span>در حال آماده‌سازی فضای کاری...</span>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  const activeProfile = resolvedProfile ?? session.profile;
  const visibleNavItems = NAV_ITEMS.filter((item) =>
    (item.id !== "answer-sheet" || activeProfile.role === "advisor") &&
    (item.id !== "reports" || isApiConfigured())
  );

  return (
    <div
      className={styles.app}
      dir="rtl"
      data-editor-open={activeDocumentId ? "true" : undefined}
      data-chat-open={displayedSection === "chat" ? "true" : undefined}
    >
      <header className={styles.topbar}>
        <a className={styles.brand} href="#" onClick={(event) => {
          event.preventDefault();
          navigateToSection("library");
        }}>
          <span className={styles.brandMark}><Sparkles size={19} /></span>
          <span>
            <strong>INKORA</strong>
            <small>فضای مشاوره و همکاری</small>
          </span>
        </a>

        {!activeDocumentId && <nav className={styles.topNavigation} aria-label="بخش‌های اصلی">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = displayedSection === item.id;
            return (
              <button
                type="button"
                key={item.id}
                className={active ? styles.navActive : styles.navButton}
                onClick={() => navigateToSection(item.id)}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>}

        <div className={styles.profileActions}>
          <div className={styles.notificationAnchor}>
            <button
              type="button"
              className={styles.notificationButton}
              onClick={() => setNotificationsOpen((open) => !open)}
              aria-label={`اعلان‌ها${unreadNotificationCount ? `، ${unreadNotificationCount} خوانده‌نشده` : ""}`}
              aria-expanded={notificationsOpen}
              title="اعلان‌ها"
            >
              <Bell size={17} />
              {unreadNotificationCount > 0 && (
                <span className={styles.notificationBadge}>
                  {unreadNotificationCount > 99 ? "۹۹+" : unreadNotificationCount.toLocaleString("fa-IR")}
                </span>
              )}
            </button>
            {notificationsOpen && (
              <section className={styles.notificationsPanel} aria-label="اعلان‌ها">
                <header className={styles.notificationsHeader}>
                  <div>
                    <strong>اعلان‌ها</strong>
                    <small>{unreadNotificationCount
                      ? `${unreadNotificationCount.toLocaleString("fa-IR")} اعلان خوانده‌نشده`
                      : "همه اعلان‌ها خوانده شده‌اند"}</small>
                  </div>
                  <span>
                    <button
                      type="button"
                      onClick={() => void handleMarkAllNotificationsRead()}
                      disabled={!unreadNotificationCount}
                      aria-label="خواندن همه اعلان‌ها"
                      title="خواندن همه"
                    >
                      <CheckCheck size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      aria-label="بستن اعلان‌ها"
                    >
                      <X size={16} />
                    </button>
                  </span>
                </header>
                <div className={styles.notificationsList}>
                  {notifications.length ? notifications.map((notification) => {
                    const Icon = notification.kind.includes("exam")
                      ? ClipboardCheck
                      : notification.kind === "message"
                      ? MessageSquareText
                      : notification.kind === "member-joined" || notification.kind === "join-request"
                        ? UsersRound
                        : ShieldCheck;
                    return (
                      <button
                        type="button"
                        key={notification.id}
                        className={notification.readAt === undefined
                          ? styles.notificationUnread
                          : styles.notificationItem}
                        onClick={() => void openNotification(notification)}
                      >
                        <span className={styles.notificationIcon}><Icon size={16} /></span>
                        <span className={styles.notificationContent}>
                          <strong>{notification.title}</strong>
                          <small>{notification.body}</small>
                          <time>{new Intl.DateTimeFormat("fa-IR", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          }).format(notification.createdAt)}</time>
                        </span>
                        {notification.readAt === undefined && <i aria-hidden="true" />}
                      </button>
                    );
                  }) : (
                    <div className={styles.notificationsEmpty}>
                      <Bell size={21} />
                      <span>فعلاً اعلانی نداری.</span>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
          <button
            type="button"
            className={styles.profileSelect}
            onClick={() => navigateToSection("profile")}
            aria-label={`پروفایل ${activeProfile.name}`}
          >
            <UsersRound size={17} />
            <span className={styles.profileIdentity}>
              <strong>{activeProfile.name}</strong>
              <small>{activeProfile.role === "advisor" ? "مشاور" : "محصل"}</small>
            </span>
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className={styles.logoutButton}
            onClick={() => void handleLogout()}
            aria-label="خروج از حساب"
            title="خروج از حساب"
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <div className={styles.main}>
        {activeDocumentId ? (
          <EditorWorkspace
            key={activeDocumentId}
            documentId={activeDocumentId}
            onBack={() => setActiveDocumentId(null)}
          />
        ) : displayedSection === "library" ? (
          <LibraryHome onOpenDocument={setActiveDocumentId} />
        ) : displayedSection === "chat" ? (
          <ChatRoom
            profile={activeProfile}
            targetConversationId={chatTargetConversationId}
            onTargetConversationConsumed={clearChatTarget}
          />
        ) : displayedSection === "advisor" ? (
          <AdvisorRoom
            profile={activeProfile}
            onOpenProfile={() => navigateToSection("profile")}
            onQuickMessage={(recipientId, context) => void handleQuickContextMessage(recipientId, context)}
          />
        ) : displayedSection === "answer-sheet" ? (
          activeProfile.role === "advisor" ? <AnswerSheetBuilder profile={activeProfile} /> : <AdvisorRoom profile={activeProfile} onOpenProfile={() => navigateToSection("profile")} onQuickMessage={(recipientId, context) => void handleQuickContextMessage(recipientId, context)} />
        ) : displayedSection === "reports" && isApiConfigured() ? (
          <OnlineReports isAdmin={onlineUser?.role === "admin"} />
        ) : displayedSection === "settings" && onlineUser ? (
          <AccountSettingsPage user={onlineUser} />
        ) : displayedSection === "profile" ? (
          <ProfilePage
            key={`${activeProfile.id}:${activeProfile.name}:${activeProfile.role}`}
            session={session}
            profile={activeProfile}
            onProfileUpdated={handleProfileUpdated}
            onlineUser={onlineUser}
          />
        ) : (
          <LibraryHome onOpenDocument={setActiveDocumentId} />
        )}
      </div>

      {!activeDocumentId && <nav className={styles.mobileNavigation} aria-label="بخش‌های اصلی">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = displayedSection === item.id;
          return (
            <button
              type="button"
              key={item.id}
              className={active ? styles.mobileNavActive : styles.mobileNavButton}
              onClick={() => navigateToSection(item.id)}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>}
    </div>
  );
}
