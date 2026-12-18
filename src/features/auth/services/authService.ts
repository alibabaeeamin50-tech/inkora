import { getSupabaseClient } from "../../../lib/supabase/client";

export type CommunityRole = "student" | "advisor";

function authErrorCode(error: unknown): string {
  if (typeof error !== "object" || error === null || !("code" in error)) return "";
  return typeof error.code === "string" ? error.code : "";
}

function authErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) return undefined;
  return typeof error.status === "number" ? error.status : undefined;
}

function safeAuthError(error: unknown, fallback: string): Error {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : "";
  const code = authErrorCode(error);
  const status = authErrorStatus(error);

  if (name === "AuthRetryableFetchError" || name === "TypeError") {
    return new Error("ارتباط با سامانهٔ احراز هویت برقرار نشد. دوباره تلاش کن.");
  }
  if (code === "signup_disabled") {
    return new Error("ثبت‌نام در Supabase غیرفعال است؛ گزینهٔ Allow new users to sign up را در تنظیمات Auth فعال کن.");
  }
  if (code === "email_provider_disabled") {
    return new Error("ثبت‌نام ایمیلی در Supabase فعال نیست؛ تنظیمات Email provider را بررسی کن.");
  }
  if (code === "email_exists" || code === "user_already_exists") {
    return new Error("برای این ایمیل ممکن است حسابی وجود داشته باشد؛ ورود یا بازیابی گذرواژه را امتحان کن.");
  }
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || status === 429) {
    return new Error("تعداد درخواست‌ها زیاد است؛ کمی صبر کن و دوباره تلاش کن.");
  }
  if (code === "captcha_failed") {
    return new Error("بررسی امنیتی درخواست ناموفق بود؛ تنظیمات CAPTCHA در Supabase را بررسی کن.");
  }
  if (
    code === "redirect_url_not_allowed" ||
    code === "redirect_to_not_allowed" ||
    /redirect_to.*(not allowed|not permitted)|redirect.*url.*(allow|permitted)/i.test(message)
  ) {
    return new Error("آدرس بازگشت در Redirect URLs مجاز Supabase نیست.");
  }
  if (code === "weak_password" || /password.*(weak|short)|weak password/i.test(message)) {
    return new Error("گذرواژه ضعیف است؛ یک گذرواژهٔ قوی‌تر انتخاب کن.");
  }
  if (code === "email_address_invalid" || /email.*(invalid|not valid)|invalid email/i.test(message)) {
    return new Error("نشانی ایمیل معتبر نیست.");
  }
  if (/invalid login credentials/i.test(message)) {
    return new Error("ایمیل یا گذرواژه درست نیست.");
  }
  return new Error(
    /^[a-z0-9_]{1,60}$/i.test(code) ? `${fallback} (کد خطا: ${code})` : fallback
  );
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await getSupabaseClient().auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password
  });
  if (error) throw safeAuthError(error, "ورود ناموفق بود. دوباره تلاش کن.");
}

export async function signUpWithPassword(
  displayName: string,
  email: string,
  password: string,
  communityRole: CommunityRole
): Promise<{ confirmationRequired: boolean }> {
  const redirectTo = new URL(import.meta.env.BASE_URL || "/", window.location.origin);
  const { data, error } = await getSupabaseClient().auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { full_name: displayName.trim(), community_role: communityRole },
      emailRedirectTo: redirectTo.toString()
    }
  });
  if (error) throw safeAuthError(error, "ساخت حساب انجام نشد. دوباره تلاش کن.");
  return { confirmationRequired: !data.session };
}

export async function signOutFromSupabase(): Promise<void> {
  const { error } = await getSupabaseClient().auth.signOut({ scope: "local" });
  if (error) throw safeAuthError(error, "خروج از حساب ناموفق بود.");
}

export async function requestPasswordReset(email: string): Promise<void> {
  const redirectTo = new URL(import.meta.env.BASE_URL || "/", window.location.origin);
  redirectTo.searchParams.set("auth", "recovery");
  const { error } = await getSupabaseClient().auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    { redirectTo: redirectTo.toString() }
  );
  if (error) throw safeAuthError(error, "ارسال ایمیل بازیابی ناموفق بود.");
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await getSupabaseClient().auth.updateUser({ password });
  if (error) throw safeAuthError(error, "به‌روزرسانی گذرواژه ناموفق بود.");
}
