import { useState, type FormEvent } from "react";
import { ArrowLeft, GraduationCap, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react";

import { signUpWithPassword, type CommunityRole } from "../services/authService";
import styles from "../../community/components/AuthScreen.module.css";

export function SignUpForm({ onBack }: { onBack: () => void }) {
  const [communityRole, setCommunityRole] = useState<CommunityRole>("student");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    if (!displayName.trim()) {
      setError("نام نمایشی را وارد کن.");
      return;
    }
    if (password !== confirmation) {
      setError("تکرار گذرواژه با گذرواژه یکسان نیست.");
      return;
    }
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const result = await signUpWithPassword(displayName, email, password, communityRole);
      setMessage(result.confirmationRequired
        ? "حساب ساخته شد. برای تأیید ایمیل، پیوند ارسال‌شده را باز کن."
        : "حساب ساخته شد؛ در حال ورود...");
    } catch (submitError) {
      setError(submitError instanceof Error
        ? submitError.message
        : "ساخت حساب انجام نشد. دوباره تلاش کن.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
      <div className={styles.field}>
        <span className={styles.roleLabel}>نوع حساب</span>
        <div className={styles.roleChoices} role="radiogroup" aria-label="نوع حساب">
          <button
            type="button"
            role="radio"
            aria-checked={communityRole === "student"}
            className={communityRole === "student" ? styles.roleActive : styles.roleButton}
            onClick={() => setCommunityRole("student")}
            disabled={submitting}
          >
            <span><GraduationCap size={16} /></span>
            <strong>محصل</strong>
            <small>برای یادگیری و پیگیری برنامه</small>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={communityRole === "advisor"}
            className={communityRole === "advisor" ? styles.roleActive : styles.roleButton}
            onClick={() => setCommunityRole("advisor")}
            disabled={submitting}
          >
            <span><ShieldCheck size={16} /></span>
            <strong>مشاور</strong>
            <small>برای راهنمایی و ارتباط با محصل</small>
          </button>
        </div>
      </div>
      <label className={styles.field}>
        <span>نام نمایشی</span>
        <span className={styles.inputWrap} dir="rtl">
          <UserRound size={17} />
          <input
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            maxLength={80}
            required
          />
        </span>
      </label>
      <label className={styles.field}>
        <span>ایمیل</span>
        <span className={styles.inputWrap} dir="ltr">
          <Mail size={17} />
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            maxLength={254}
            required
          />
        </span>
      </label>
      <label className={styles.field}>
        <span>گذرواژه</span>
        <span className={styles.inputWrap} dir="ltr">
          <LockKeyhole size={17} />
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={12}
            maxLength={128}
            required
          />
        </span>
      </label>
      <label className={styles.field}>
        <span>تکرار گذرواژه</span>
        <span className={styles.inputWrap} dir="ltr">
          <LockKeyhole size={17} />
          <input
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            minLength={12}
            maxLength={128}
            required
          />
        </span>
      </label>
      <p className={styles.fieldHint}>گذرواژه باید دست‌کم ۱۲ نویسه داشته باشد.</p>
      {message && <p className={styles.success} role="status">{message}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="submit" className={styles.submit} disabled={submitting}>
        {submitting ? "در حال ساخت حساب..." : "ساخت حساب"}
        {!submitting && <ArrowLeft size={17} />}
      </button>
      <button type="button" className={styles.backButton} onClick={onBack}>
        قبلاً حساب ساخته‌ای؟ ورود
      </button>
    </form>
  );
}
