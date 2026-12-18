import { useState, type FormEvent } from "react";
import { ArrowLeft, Mail } from "lucide-react";

import { requestPasswordReset } from "../services/authService";
import styles from "../../community/components/AuthScreen.module.css";

export function ForgotPasswordForm({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setMessage("اگر این ایمیل در سامانه ثبت شده باشد، پیام بازیابی برای آن ارسال می‌شود.");
    } catch (submitError) {
      setError(submitError instanceof Error
        ? submitError.message
        : "ارسال ایمیل بازیابی ناموفق بود.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
      <label className={styles.field}>
        <span>ایمیل حساب</span>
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
      {message && <p className={styles.success} role="status">{message}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="submit" className={styles.submit} disabled={submitting}>
        {submitting ? "در حال ارسال..." : "ارسال ایمیل بازیابی"}
        {!submitting && <ArrowLeft size={17} />}
      </button>
      <button type="button" className={styles.backButton} onClick={onBack}>
        بازگشت به ورود
      </button>
    </form>
  );
}
