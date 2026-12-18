import { useEffect, useMemo, useRef, useState, type FormEvent, type ChangeEvent } from "react";
import {
  Ban,
  Check,
  ClipboardList,
  Copy,
  Image,
  Link2,
  LockKeyhole,
  RotateCw,
  Shield,
  ShieldCheck,
  UserMinus,
  UserPlus,
  UsersRound,
  Trash2,
  X
} from "lucide-react";
import { toast } from "sonner";

import type {
  ChatAdminSettings,
  ChatConversationRecord,
  CommunityProfileRecord
} from "../../storage/models/storage.types";
import {
  DEFAULT_CHAT_ADMIN_SETTINGS,
  moderateConversationMember,
  respondToConversationJoinRequest,
  rotateConversationInvite,
  saveChatAdminConfiguration,
  setConversationAdminRole
} from "../services/communityService";
import styles from "./ChatAdminDialog.module.css";

type AdminTab = "settings" | "members" | "requests" | "activity";

interface ChatAdminDialogProps {
  conversation: ChatConversationRecord;
  profile: CommunityProfileRecord;
  profiles: CommunityProfileRecord[];
  onClose: () => void;
}

function ToggleSetting({
  label,
  description,
  checked,
  onChange
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={styles.toggleSetting}>
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export function ChatAdminDialog({
  conversation,
  profile,
  profiles,
  onClose
}: ChatAdminDialogProps) {
  const [tab, setTab] = useState<AdminTab>("settings");
  const [name, setName] = useState(conversation.name);
  const [description, setDescription] = useState(conversation.description);
  const [publicSlug, setPublicSlug] = useState(conversation.publicSlug ?? "");
  const [visibility, setVisibility] = useState<"public" | "private">(
    conversation.visibility ?? (conversation.publicSlug ? "public" : "private")
  );
  const [avatarBlob, setAvatarBlob] = useState<Blob | undefined>(conversation.avatarBlob);
  const [avatarPreview, setAvatarPreview] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState<Required<ChatAdminSettings>>({
    ...DEFAULT_CHAT_ADMIN_SETTINGS,
    ...conversation.adminSettings
  });
  const [saving, setSaving] = useState(false);
  const [inviteToken, setInviteToken] = useState(conversation.inviteToken ?? "");
  const [bannedWordsInput, setBannedWordsInput] = useState(
    (conversation.adminSettings?.bannedWords ?? []).join(", ")
  );

  useEffect(() => {
    if (!avatarBlob) {
      setAvatarPreview("");
      return;
    }
    const url = URL.createObjectURL(avatarBlob);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarBlob]);

  const memberProfiles = useMemo(
    () => profiles.filter((candidate) =>
      conversation.participantProfileIds?.includes(candidate.id)
    ),
    [profiles, conversation.participantProfileIds]
  );
  const pendingProfiles = useMemo(
    () => profiles.filter((candidate) =>
      conversation.pendingJoinProfileIds?.includes(candidate.id)
    ),
    [profiles, conversation.pendingJoinProfileIds]
  );
  const bannedProfiles = useMemo(
    () => profiles.filter((candidate) =>
      conversation.bannedProfileIds?.includes(candidate.id)
    ),
    [profiles, conversation.bannedProfileIds]
  );
  const admins = new Set([
    ...(conversation.adminProfileIds ?? []),
    ...(conversation.ownerProfileId ? [conversation.ownerProfileId] : [])
  ]);
  const normalizedPublicSlug = publicSlug.trim().replace(/^@/, "").toLowerCase();
  const publicLink = visibility === "public" && normalizedPublicSlug
    ? makeShareUrl("public", normalizedPublicSlug)
    : "";
  const publicLinkSaved = normalizedPublicSlug === (conversation.publicSlug ?? "");
  const inviteLink = inviteToken ? makeShareUrl("invite", inviteToken) : "";

  const patchSettings = <Key extends keyof ChatAdminSettings>(
    key: Key,
    value: NonNullable<ChatAdminSettings[Key]>
  ) => {
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await saveChatAdminConfiguration({
        conversationId: conversation.id,
        actorProfileId: profile.id,
        name,
        description,
        publicSlug,
        visibility,
        avatarBlob,
        settings: {
          ...settings,
          bannedWords: bannedWordsInput
            .split(",")
            .map((word) => word.trim())
            .filter(Boolean)
        }
      });
      toast.success("تنظیمات مدیریت ذخیره شد.");
    } catch (error) {
      console.error("Saving group administration settings failed:", error);
      toast.error(error instanceof Error ? error.message : "ذخیره تنظیمات ناموفق بود.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("فقط فایل تصویری انتخاب کنید.");
      event.target.value = "";
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error("حجم تصویر باید کمتر از ۴ مگابایت باشد.");
      event.target.value = "";
      return;
    }
    setAvatarBlob(file);
  };

  const copyLink = async (link: string) => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("لینک کپی شد.");
    } catch (error) {
      console.error("Copying a community link failed:", error);
      toast.error("کپی لینک ممکن نشد؛ دسترسی کلیپ‌بورد را بررسی کن.");
    }
  };

  const handleRotateInvite = async () => {
    try {
      const nextToken = await rotateConversationInvite(conversation.id, profile.id);
      setInviteToken(nextToken);
      toast.success("لینک دعوت قبلی باطل و لینک تازه ساخته شد.");
    } catch (error) {
      console.error("Rotating the group invite link failed:", error);
      toast.error(error instanceof Error ? error.message : "ساخت لینک دعوت ناموفق بود.");
    }
  };

  const handleAdminRole = async (targetProfileId: string, isAdmin: boolean) => {
    try {
      await setConversationAdminRole({
        conversationId: conversation.id,
        actorProfileId: profile.id,
        targetProfileId,
        isAdmin
      });
      toast.success(isAdmin ? "مدیر جدید تعیین شد." : "دسترسی مدیریت برداشته شد.");
    } catch (error) {
      console.error("Changing a group admin role failed:", error);
      toast.error(error instanceof Error ? error.message : "تغییر نقش ناموفق بود.");
    }
  };

  const handleModeration = async (
    targetProfileId: string,
    action: "kick" | "ban" | "unban" | "mute" | "unmute"
  ) => {
    try {
      await moderateConversationMember({
        conversationId: conversation.id,
        actorProfileId: profile.id,
        targetProfileId,
        action
      });
      toast.success("تغییر عضویت ثبت شد.");
    } catch (error) {
      console.error("Moderating a group member failed:", error);
      toast.error(error instanceof Error ? error.message : "مدیریت عضو ناموفق بود.");
    }
  };

  const handleJoinRequest = async (targetProfileId: string, approve: boolean) => {
    try {
      await respondToConversationJoinRequest({
        conversationId: conversation.id,
        actorProfileId: profile.id,
        targetProfileId,
        approve
      });
      toast.success(approve ? "درخواست عضویت تأیید شد." : "درخواست رد شد.");
    } catch (error) {
      console.error("Reviewing a group join request failed:", error);
      toast.error(error instanceof Error ? error.message : "بررسی درخواست ناموفق بود.");
    }
  };

  const sections: Array<[AdminTab, string, typeof Shield]> = [
    ["settings", "تنظیمات", Shield],
    ["members", "اعضا", UsersRound],
    ["requests", `درخواست‌ها ${pendingProfiles.length || ""}`, UserPlus],
    ["activity", "گزارش مدیریت", ClipboardList]
  ];

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={`مدیریت ${conversation.name}`}
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.headerIcon}><ShieldCheck size={19} /></span>
            <span>
              <strong>مدیریت {conversation.type === "channel" ? "کانال" : "گروه"}</strong>
              <small>{conversation.name} · {memberProfiles.length} عضو</small>
            </span>
          </div>
          <button type="button" className={styles.closeButton} onClick={onClose} aria-label="بستن مدیریت">
            <X size={18} />
          </button>
        </header>

        <nav className={styles.tabs} aria-label="بخش‌های مدیریت">
          {sections.map(([id, label, Icon]) => (
            <button
              type="button"
              key={id}
              className={tab === id ? styles.tabActive : styles.tab}
              onClick={() => setTab(id)}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </nav>

        <div className={styles.content}>
          {tab === "settings" && (
            <form className={styles.settingsForm} onSubmit={(event) => void handleSave(event)}>
              <section className={styles.section}>
                <h3>هویت و لینک عمومی</h3>
                <span className={styles.managementCount}>۲۵ امکان مدیریت برای گروه و کانال</span>
                <label className={styles.field}>
                  <span>نام گروه یا کانال</span>
                  <input value={name} onChange={(event) => setName(event.target.value)} maxLength={70} />
                </label>
                <label className={styles.field}>
                  <span>معرفی کوتاه</span>
                  <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} maxLength={180} />
                </label>
                <div className={styles.identityTools}>
                  <div className={styles.avatarPreview}>
                    {avatarPreview ? <img src={avatarPreview} alt="" /> : <Image size={24} />}
                  </div>
                  <div className={styles.avatarActions}>
                    <strong>تصویر گروه یا کانال</strong>
                    <small>تصویر مربعی، حداکثر ۴ مگابایت</small>
                    <div>
                      <button type="button" className={styles.secondaryAction} onClick={() => fileInputRef.current?.click()}><Image size={14} /> انتخاب تصویر</button>
                      {avatarBlob && <button type="button" className={styles.removeImage} onClick={() => { setAvatarBlob(undefined); if (fileInputRef.current) fileInputRef.current.value = ""; }}><Trash2 size={14} /> حذف تصویر</button>}
                    </div>
                    <input ref={fileInputRef} className={styles.hiddenInput} type="file" accept="image/*" onChange={handleAvatarChange} />
                  </div>
                </div>
                <div className={styles.visibilityPicker} role="group" aria-label="نوع دسترسی">
                  <button type="button" className={visibility === "public" ? styles.visibilityActive : styles.visibilityOption} onClick={() => setVisibility("public")}>
                    <UsersRound size={15} /><span><strong>عمومی</strong><small>قابل پیدا کردن و پیوستن با لینک</small></span>
                  </button>
                  <button type="button" className={visibility === "private" ? styles.visibilityActive : styles.visibilityOption} onClick={() => setVisibility("private")}>
                    <LockKeyhole size={15} /><span><strong>خصوصی</strong><small>فقط با لینک دعوت</small></span>
                  </button>
                </div>
                {visibility === "public" && <>
                <label className={styles.field}>
                  <span>نام لینک عمومی انگلیسی</span>
                  <div className={styles.slugInput}>
                    <span>@</span>
                    <input value={publicSlug} onChange={(event) => setPublicSlug(event.target.value.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 32))} placeholder="study-room" dir="ltr" />
                  </div>
                </label>
                {publicLink && (
                  <div className={styles.linkCard}>
                    <Link2 size={15} />
                    <code>{publicLink}</code>
                    <button
                      type="button"
                      onClick={() => void copyLink(publicLink)}
                      disabled={!publicLinkSaved}
                      aria-label={publicLinkSaved ? "کپی لینک عمومی" : "ابتدا لینک را ذخیره کن"}
                      title={publicLinkSaved ? "کپی لینک عمومی" : "برای فعال‌شدن لینک، ابتدا تنظیمات را ذخیره کن"}
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                )}
                <ToggleSetting
                  label="نمایش در جستجوی عمومی محلی"
                  description="کاربران همین مرورگر می‌توانند این فضا را پیدا کنند."
                  checked={settings.publicSearchable}
                  onChange={(checked) => patchSettings("publicSearchable", checked)}
                />
                </>}
                <div className={styles.linkCard}>
                  <Link2 size={15} />
                  <code>{inviteLink || "هنوز لینک دعوتی ساخته نشده"}</code>
                  {inviteLink && <button type="button" onClick={() => void copyLink(inviteLink)} aria-label="کپی لینک دعوت"><Copy size={14} /></button>}
                  <button type="button" onClick={() => void handleRotateInvite()} aria-label="ساخت لینک دعوت تازه"><RotateCw size={14} /></button>
                </div>
                <p className={styles.localNotice}>لینک‌ها فعلاً فقط در همین مرورگر قابل استفاده‌اند؛ برای انتشار عمومی بین دستگاه‌ها، سرور لازم است.</p>
              </section>

              <section className={styles.section}>
                <h3>عضویت و دسترسی</h3>
                <ToggleSetting label="تأیید درخواست عضویت" description="پیوستن کاربران جدید تا بررسی مدیر معلق می‌ماند." checked={settings.requireJoinApproval} onChange={(checked) => patchSettings("requireJoinApproval", checked)} />
                <ToggleSetting label="پذیرش لینک‌های دعوت" description="کاربران با لینک دعوت بتوانند به این فضا بپیوندند." checked={settings.allowMemberInvites} onChange={(checked) => patchSettings("allowMemberInvites", checked)} />
                <ToggleSetting label="توقف موقت پیام‌ها" description="اعضا نمی‌توانند پیام بفرستند؛ مدیران همچنان می‌توانند." checked={settings.paused} onChange={(checked) => patchSettings("paused", checked)} />
                <ToggleSetting label="ارسال پیام توسط اعضای کانال" description="در کانال‌ها به‌طور پیش‌فرض فقط مدیران می‌نویسند." checked={settings.memberPostingEnabled} onChange={(checked) => patchSettings("memberPostingEnabled", checked)} />
                <ToggleSetting label="مخفی‌کردن اطلاعات اعضا از نمای عمومی" description="تعداد اعضا از سربرگ گفت‌وگو برای اعضای عادی پنهان می‌شود." checked={settings.hideMemberList} onChange={(checked) => patchSettings("hideMemberList", checked)} />
              </section>

              <section className={styles.section}>
                <h3>گفت‌وگو و محتوا</h3>
                <label className={styles.field}>
                  <span>حالت آهسته برای هر عضو</span>
                  <select value={settings.slowModeSeconds} onChange={(event) => patchSettings("slowModeSeconds", Number(event.target.value))}>
                    <option value={0}>خاموش</option>
                    <option value={5}>هر ۵ ثانیه</option>
                    <option value={10}>هر ۱۰ ثانیه</option>
                    <option value={30}>هر ۳۰ ثانیه</option>
                    <option value={60}>هر دقیقه</option>
                    <option value={120}>هر ۲ دقیقه</option>
                  </select>
                </label>
                <ToggleSetting label="اجازه ارسال فایل" description="پیوست‌های معمولی و اسناد." checked={settings.allowFileAttachments} onChange={(checked) => patchSettings("allowFileAttachments", checked)} />
                <ToggleSetting label="اجازه پیام صوتی" description="ضبط و ارسال پیام صوتی." checked={settings.allowVoiceMessages} onChange={(checked) => patchSettings("allowVoiceMessages", checked)} />
                <ToggleSetting label="اجازه واکنش" description="واکنش‌های تصویری روی پیام‌ها." checked={settings.allowReactions} onChange={(checked) => patchSettings("allowReactions", checked)} />
                <ToggleSetting label="محافظت از محتوا" description="فوروارد پیام‌های این فضا را مسدود می‌کند." checked={settings.protectContent} onChange={(checked) => patchSettings("protectContent", checked)} />
                <ToggleSetting label="اعضای عادی بتوانند پیام را ویرایش کنند" description="مالک پیام همیشه می‌تواند پیام خودش را ویرایش کند." checked={settings.memberCanEditMessages} onChange={(checked) => patchSettings("memberCanEditMessages", checked)} />
                <ToggleSetting label="اعضای عادی بتوانند پیام را حذف کنند" description="مالک پیام همیشه می‌تواند پیام خودش را حذف کند." checked={settings.memberCanDeleteMessages} onChange={(checked) => patchSettings("memberCanDeleteMessages", checked)} />
                <label className={styles.field}>
                  <span>حداکثر طول پیام ({settings.maxMessageCharacters})</span>
                  <input type="range" min={100} max={10000} step={100} value={settings.maxMessageCharacters} onChange={(event) => patchSettings("maxMessageCharacters", Number(event.target.value))} />
                </label>
              </section>

              <section className={styles.section}>
                <h3>خوش‌آمدگویی و پالایش</h3>
                <label className={styles.field}>
                  <span>پیام خوش‌آمدگویی</span>
                  <textarea value={settings.welcomeMessage} onChange={(event) => patchSettings("welcomeMessage", event.target.value)} rows={2} maxLength={300} />
                </label>
                <label className={styles.field}>
                  <span>قوانین فضا</span>
                  <textarea value={settings.rules} onChange={(event) => patchSettings("rules", event.target.value)} rows={3} maxLength={600} />
                </label>
                <label className={styles.field}>
                  <span>واژه‌های مسدود (با ویرگول جدا کن)</span>
                  <textarea value={bannedWordsInput} onChange={(event) => setBannedWordsInput(event.target.value)} rows={2} maxLength={500} />
                </label>
                <ToggleSetting label="فیلتر لینک‌های بیرونی" description="پیام‌های متنی دارای لینک وب را رد می‌کند." checked={settings.filterExternalLinks} onChange={(checked) => patchSettings("filterExternalLinks", checked)} />
                <ToggleSetting label="پالایش خودکار هرزنامه" description="پیام‌های تکراری یا دارای الگوی هرزنامه را رد می‌کند." checked={settings.autoModerationEnabled} onChange={(checked) => patchSettings("autoModerationEnabled", checked)} />
                <ToggleSetting label="اعلان به مدیران هنگام پیوستن عضو" description="برای هر پیوستن، اعلان محلی ایجاد شود." checked={settings.notifyAdminsOnJoin} onChange={(checked) => patchSettings("notifyAdminsOnJoin", checked)} />
              </section>
              <footer className={styles.formFooter}>
                <button type="button" className={styles.cancelButton} onClick={onClose}>بستن</button>
                <button type="submit" className={styles.saveButton} disabled={saving}>
                  <Check size={15} /> {saving ? "در حال ذخیره..." : "ذخیره تنظیمات"}
                </button>
              </footer>
            </form>
          )}

          {tab === "members" && (
            <section className={styles.memberSection}>
              <div className={styles.sectionIntro}>
                <h3>اعضا و مدیران</h3>
                <span>{memberProfiles.length.toLocaleString("fa-IR")} نفر</span>
              </div>
              {memberProfiles.map((member) => {
                const isOwner = member.id === conversation.ownerProfileId;
                const isAdmin = admins.has(member.id);
                const isMuted = conversation.mutedProfileIds?.includes(member.id) ?? false;
                return (
                  <article className={styles.memberCard} key={member.id}>
                    <span className={styles.memberAvatar}><UsersRound size={16} /></span>
                    <span className={styles.memberInfo}>
                      <strong>{member.name}</strong>
                      <small>{isOwner ? "مالک" : isAdmin ? "مدیر" : "عضو"} · {member.role === "advisor" ? "مشاور" : "محصل"}</small>
                    </span>
                    {!isOwner && member.id !== profile.id && (
                      <details className={styles.memberActions}>
                        <summary aria-label={`مدیریت ${member.name}`}><ClipboardList size={15} /></summary>
                        <div>
                          <button type="button" onClick={() => void handleAdminRole(member.id, !isAdmin)}>
                            {isAdmin ? <Shield size={14} /> : <ShieldCheck size={14} />}
                            {isAdmin ? "برداشتن مدیریت" : "ارتقای مدیر"}
                          </button>
                          <button type="button" onClick={() => void handleModeration(member.id, isMuted ? "unmute" : "mute")}>
                            <LockKeyhole size={14} /> {isMuted ? "رفع سکوت" : "بی‌صدا کردن"}
                          </button>
                          <button type="button" onClick={() => void handleModeration(member.id, "kick")}>
                            <UserMinus size={14} /> اخراج از فضا
                          </button>
                          <button type="button" className={styles.banAction} onClick={() => void handleModeration(member.id, "ban")}>
                            <Ban size={14} /> مسدودکردن از فضا
                          </button>
                        </div>
                      </details>
                    )}
                  </article>
                );
              })}
              {bannedProfiles.length > 0 && (
                <div className={styles.bannedList}>
                  <h4>محدودشده‌ها</h4>
                  {bannedProfiles.map((member) => (
                    <div className={styles.bannedRow} key={member.id}>
                      <span>{member.name}</span>
                      <button type="button" onClick={() => void handleModeration(member.id, "unban")}>رفع مسدودیت</button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === "requests" && (
            <section className={styles.memberSection}>
              <div className={styles.sectionIntro}>
                <h3>درخواست‌های عضویت</h3>
                <span>{pendingProfiles.length.toLocaleString("fa-IR")}</span>
              </div>
              {pendingProfiles.map((candidate) => (
                <article className={styles.memberCard} key={candidate.id}>
                  <span className={styles.memberAvatar}><UserPlus size={16} /></span>
                  <span className={styles.memberInfo}>
                    <strong>{candidate.name}</strong>
                    <small>{candidate.role === "advisor" ? "مشاور" : "محصل"} · درخواست عضویت</small>
                  </span>
                  <button type="button" className={styles.approveButton} onClick={() => void handleJoinRequest(candidate.id, true)}>پذیرش</button>
                  <button type="button" className={styles.rejectButton} onClick={() => void handleJoinRequest(candidate.id, false)}>رد</button>
                </article>
              ))}
              {pendingProfiles.length === 0 && <p className={styles.emptyState}>درخواست معلقی وجود ندارد.</p>}
            </section>
          )}

          {tab === "activity" && (
            <section className={styles.memberSection}>
              <div className={styles.sectionIntro}>
                <h3>گزارش فعالیت مدیران</h3>
                <span>{conversation.adminLog?.length ?? 0}</span>
              </div>
              {[...(conversation.adminLog ?? [])].reverse().map((entry) => (
                <article className={styles.logEntry} key={entry.id}>
                  <span className={styles.logDot} />
                  <span>
                    <strong>{profiles.find((candidate) => candidate.id === entry.actorProfileId)?.name ?? "مدیر"}</strong>
                    <small>{entry.action}</small>
                  </span>
                  <time>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "short" }).format(entry.createdAt)}</time>
                </article>
              ))}
              {!conversation.adminLog?.length && <p className={styles.emptyState}>هنوز فعالیت مدیریتی ثبت نشده است.</p>}
            </section>
          )}
        </div>
      </section>
    </div>
  );
}

function makeShareUrl(key: "public" | "invite", value: string): string {
  const url = new URL(window.location.href);
  url.searchParams.delete(key === "public" ? "invite" : "public");
  url.searchParams.set(key, value);
  return url.toString();
}
