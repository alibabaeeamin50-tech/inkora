import { useState, type FormEvent } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";

import { updatePassword } from "../services/authService";
import styles from "../../community/components/AuthScreen.module.css";

export function UpdatePasswordForm({ onComplete }: { onComplete: () => void }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    if (password !== confirmation) {
      setError("تکرار گذرواژه با گذرواژه یکسان نیست.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await updatePassword(password);
      onComplete();
    } catch (submitError) {
      setError(submitError instanceof Error
        ? submitError.message
        : "به‌روزرسانی گذرواژه ناموفق بود.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)}>
      <label className={styles.field}>
        <span>گذرواژهٔ جدید</span>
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
        <span>تکرار گذرواژهٔ جدید</span>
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
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="submit" className={styles.submit} disabled={submitting}>
        {submitting ? "در حال ذخیره..." : "ذخیرهٔ گذرواژهٔ جدید"}
        {!submitting && <ArrowLeft size={17} />}
      </button>
    </form>
  );
}
