import { useState, type FormEvent } from "react";
import { ArrowLeft, LockKeyhole, Mail } from "lucide-react";

import { signInWithPassword } from "../services/authService";
import styles from "../../community/components/AuthScreen.module.css";

export function LoginForm({
  onForgotPassword,
  onSignUp
}: {
  onForgotPassword: () => void;
  onSignUp: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await signInWithPassword(email, password);
    } catch (submitError) {
      setError(submitError instanceof Error
        ? submitError.message
        : "ورود ناموفق بود. دوباره تلاش کن.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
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
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            maxLength={128}
            required
          />
        </span>
      </label>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="submit" className={styles.submit} disabled={submitting}>
        {submitting ? "در حال بررسی..." : "ورود به INKORA"}
        {!submitting && <ArrowLeft size={17} />}
      </button>
      <button type="button" className={styles.backButton} onClick={onForgotPassword}>
        گذرواژه‌ات را فراموش کرده‌ای؟
      </button>
      <button type="button" className={styles.backButton} onClick={onSignUp}>
        حساب نداری؟ ثبت‌نام کن
      </button>
    </form>
  );
}
