import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpenText,
  GraduationCap,
  LockKeyhole,
  ShieldCheck,
  Sparkles
} from "lucide-react";

import { useAuth } from "../../auth/context/AuthProvider";
import { ForgotPasswordForm } from "../../auth/components/ForgotPasswordForm";
import { LoginForm } from "../../auth/components/LoginForm";
import { SignUpForm } from "../../auth/components/SignUpForm";
import { UpdatePasswordForm } from "../../auth/components/UpdatePasswordForm";
import styles from "./AuthScreen.module.css";

type AuthMode = "login" | "signup" | "forgot" | "update";

export function AuthScreen() {
  const { recoveryMode, clearRecoveryMode } = useAuth();
  const [mode, setMode] = useState<AuthMode>("login");

  useEffect(() => {
    if (recoveryMode) setMode("update");
  }, [recoveryMode]);

  const heading = mode === "forgot"
    ? "بازیابی گذرواژه"
    : mode === "update"
      ? "گذرواژهٔ تازه"
      : mode === "signup"
        ? "حساب تازه بساز"
      : "به حساب خودت وارد شو";
  const description = mode === "forgot"
    ? "ایمیل حساب را وارد کن تا پیوند امن بازیابی برایت ارسال شود."
    : mode === "update"
      ? "یک گذرواژهٔ تازه و امن انتخاب کن."
      : mode === "signup"
        ? "برای شروع، حساب امن INKORA را بساز."
        : "با ایمیل و گذرواژهٔ حساب خودت وارد شو.";

  return (
    <main className={styles.screen} dir="rtl">
      <section className={styles.visualPanel}>
        <a className={styles.brand} href="#" onClick={(event) => event.preventDefault()}>
          <span className={styles.brandIcon}><Sparkles size={20} /></span>
          <span><strong>INKORA</strong><small>یادگیری، همراه با راهنما</small></span>
        </a>

        <div className={styles.visualContent}>
          <span className={styles.visualEyebrow}><BookOpenText size={15} /> فضای رشد و یادگیری</span>
          <h1>یادداشت‌ها و مسیر یادگیری‌ات،<br /><em>همیشه کنار توست.</em></h1>
          <p>
            در فضای شخصی‌ات درس بخوان، با مشاورت ارتباط بگیر و گفت‌وگوهایت را منظم نگه دار.
          </p>
          <div className={styles.visualCard}>
            <span className={styles.avatarStack}>
              <i><GraduationCap size={17} /></i>
              <i><ShieldCheck size={17} /></i>
            </span>
            <span><strong>ورود امن و یکپارچه</strong><small>حساب کاربری تو امن نگهداری می‌شود</small></span>
            <span className={styles.cardSparkle}><Sparkles size={16} /></span>
          </div>
        </div>

        <p className={styles.visualFooter}>حساب‌ها با Supabase Auth مدیریت می‌شوند.</p>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.formCard}>
          <div className={styles.mobileBrand}>
            <span className={styles.brandIcon}><Sparkles size={19} /></span>
            <strong>INKORA</strong>
          </div>
          <div className={styles.heading}>
            <span className={styles.headingIcon}><LockKeyhole size={19} /></span>
            <div>
              <span className={styles.eyebrow}>خوش آمدی</span>
              <h2>{heading}</h2>
              <p>{description}</p>
            </div>
          </div>

          {mode === "login" && (
            <LoginForm
              onForgotPassword={() => setMode("forgot")}
              onSignUp={() => setMode("signup")}
            />
          )}
          {mode === "signup" && (
            <SignUpForm onBack={() => setMode("login")} />
          )}
          {mode === "forgot" && (
            <ForgotPasswordForm onBack={() => setMode("login")} />
          )}
          {mode === "update" && (
            <UpdatePasswordForm onComplete={clearRecoveryMode} />
          )}

          {mode === "update" && (
            <button type="button" className={styles.backButton} onClick={clearRecoveryMode}>
              <ArrowLeft size={15} /> بازگشت
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
