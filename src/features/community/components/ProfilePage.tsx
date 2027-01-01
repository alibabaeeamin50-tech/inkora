import { useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  GraduationCap,
  LockKeyhole,
  Mail,
  Palette,
  ShieldCheck,
  UserRound
} from "lucide-react";
import { toast } from "sonner";

import type { CommunityProfileRecord } from "../../storage/models/storage.types";
import type { CommunitySession } from "../services/communityService";
import { updateCommunityProfileName } from "../services/communityService";
import { requestPasswordReset } from "../../auth/services/authService";
import { apiUpdateProfile, type ApiUser } from "../../../services/api/inkoraApi";
import { APP_THEMES, type AppTheme } from "../../../shared/hooks/useThemePreference";
import { CommunityRoleChange } from "./CommunityRoleChange";
import styles from "./ProfilePage.module.css";

interface ProfilePageProps {
  session: CommunitySession;
  profile: CommunityProfileRecord;
  onProfileUpdated: (profile: CommunityProfileRecord) => void;
  onlineUser?: ApiUser | null;
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
}

export function ProfilePage({
  session,
  profile,
  onProfileUpdated,
  onlineUser,
  theme,
  onThemeChange
}: ProfilePageProps) {
  const [name, setName] = useState(profile.name);
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const handleSaveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || cleanName === profile.name || saving) return;

    setSaving(true);
    try {
      await apiUpdateProfile(cleanName);
      await updateCommunityProfileName(profile.id, cleanName);
      onProfileUpdated({ ...profile, name: cleanName });
      toast.success("نام پروفایل به‌روز شد.");
    } catch (error) {
      console.error("Updating the account profile failed:", error);
      toast.error(
        error instanceof Error ? error.message : "ذخیره تغییر نام ناموفق بود."
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    if (sendingReset) return;
    setSendingReset(true);
    try {
      await requestPasswordReset(session.account.normalizedEmail);
      toast.success("اگر ایمیل در سامانه ثبت شده باشد، پیوند بازیابی برای آن ارسال می‌شود.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ارسال ایمیل بازیابی ناموفق بود.");
    } finally {
      setSendingReset(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.code);
      toast.success("کد پروفایل کپی شد.");
    } catch (error) {
      console.error("Copying the profile code failed:", error);
      toast.error("کپی خودکار ممکن نشد؛ کد را انتخاب و دستی کپی کن.");
    }
  };

  const roleLabel = profile.role === "advisor" ? "مشاور" : "محصل";
  const RoleIcon = profile.role === "advisor" ? ShieldCheck : GraduationCap;
  const createdDate = new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(new Date(session.account.createdAt));

  return (
    <section className={styles.page} dir="rtl">
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>حساب و هویت</span>
          <h1>پروفایل من</h1>
          <p>اطلاعات حساب و نقش خودت را مدیریت کن.</p>
        </div>
        <span className={styles.localBadge}><LockKeyhole size={14} /> حساب امن</span>
      </header>

      <div className={styles.grid}>
        <section className={styles.identityCard}>
          <div className={styles.avatar}><RoleIcon size={28} /></div>
          <span className={profile.role === "advisor" ? styles.advisorBadge : styles.studentBadge}>
            {roleLabel}
          </span>
          <h2>{profile.name}</h2>
          <p>عضو INKORA از {createdDate}</p>
          <div className={styles.accountEmail} dir="ltr">
            <Mail size={16} />
            <span>{session.account.normalizedEmail}</span>
          </div>
        </section>

        <section className={styles.detailsCard}>
          <div className={styles.sectionHeading}>
            <span><UserRound size={17} /></span>
            <div><h2>اطلاعات پروفایل</h2><p>این نام در پیام‌ها و اتاق مشاوره نمایش داده می‌شود.</p></div>
          </div>

          <form className={styles.nameForm} onSubmit={(event) => void handleSaveName(event)}>
            <label htmlFor="account-display-name">نام نمایشی</label>
            <div>
              <input
                id="account-display-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                required
              />
              <button
                type="submit"
                disabled={saving || !name.trim() || name.trim() === profile.name}
              >
                {saving ? "در حال ذخیره..." : "ذخیره"}
              </button>
            </div>
          </form>

          <div className={styles.readonlyField}>
            <span>ایمیل حساب</span>
            <strong dir="ltr">{session.account.normalizedEmail}</strong>
            <small>برای تغییر ایمیل با مدیر سامانه تماس بگیر.</small>
          </div>

          <div className={styles.readonlyField}>
            <span>نقش حساب</span>
            <strong>{roleLabel}</strong>
              <small>نقش از پروفایل معتبر D1 خوانده می‌شود.</small>
          </div>
            {onlineUser && <CommunityRoleChange user={onlineUser} />}

            {onlineUser && (
              <div className={styles.readonlyField}>
                <span>دسترسی سامانه</span>
                <strong>{onlineUser.role === "admin" ? "مدیر" : "کاربر"}</strong>
                <small>این سطح دسترسی فقط از رکورد D1 خوانده می‌شود.</small>
              </div>
            )}

            <div className={styles.readonlyField}>
              <span>گذرواژه</span>
              <button type="button" onClick={() => void handlePasswordReset()} disabled={sendingReset}>
                {sendingReset ? "در حال ارسال..." : "ارسال پیوند بازیابی"}
              </button>
              <small>تغییر گذرواژه از طریق ایمیل امن Supabase انجام می‌شود.</small>
            </div>
        </section>

        <section className={styles.codeCard}>
          <div className={styles.sectionHeading}>
            <span><RoleIcon size={17} /></span>
            <div>
              <h2>{profile.role === "advisor" ? "کد اختصاصی مشاور" : "کد پروفایل من"}</h2>
              <p>
                {profile.role === "advisor"
                  ? "این کد را برای پیوند محصل در اختیارش بگذار."
                  : "این کد، هویت محلی تو را مشخص می‌کند."}
              </p>
            </div>
          </div>
          <div className={styles.codeBox}>
            <div dir="ltr" className={styles.codeDigits} aria-label={`کد ${profile.code}`}>
              {profile.code.split("").map((digit, index) => (
                <span key={`${index}-${digit}`}>{digit}</span>
              ))}
            </div>
            <small>۱۰ نویسه · ۶ رقم و ۴ حرف انگلیسی</small>
            <button type="button" onClick={() => void handleCopyCode()}>
              <Copy size={15} /> کپی کد
            </button>
          </div>
        </section>

        <section className={styles.themeCard} aria-labelledby="appearance-settings-heading">
          <div className={styles.sectionHeading}>
            <span><Palette size={17} /></span>
            <div>
              <h2 id="appearance-settings-heading">تنظیمات ظاهر</h2>
              <p>تم انتخابی روی تمام بخش‌های برنامه اعمال می‌شود.</p>
            </div>
          </div>
          <div className={styles.themeOptions} role="group" aria-label="انتخاب تم برنامه">
            {APP_THEMES.map((option) => (
              <button
                key={option.id}
                type="button"
                className={theme === option.id ? styles.themeOptionSelected : styles.themeOption}
                aria-pressed={theme === option.id}
                onClick={() => onThemeChange(option.id)}
              >
                <span className={styles.themePreview} aria-hidden="true">
                  {option.preview.map((color) => (
                    <span key={color} style={{ background: color }} />
                  ))}
                </span>
                <span className={styles.themeInfo}>
                  <strong>{option.label}</strong>
                  <small>{option.description}</small>
                </span>
                {theme === option.id && <Check size={16} aria-label="تم انتخاب‌شده" />}
              </button>
            ))}
          </div>
        </section>

        <aside className={styles.notice}>
          <span><Check size={17} /></span>
          <p>
            احراز هویت و گذرواژه توسط Supabase مدیریت می‌شوند؛ داده‌های کتابخانه و برخی قابلیت‌های محلی همچنان در همین مرورگر نگهداری می‌شوند.
          </p>
        </aside>
      </div>
    </section>
  );
}
