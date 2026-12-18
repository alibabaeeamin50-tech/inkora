import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";

import { ApiError } from "../../../services/api/client";
import { apiGetMe, type ApiUser } from "../../../services/api/inkoraApi";
import {
  getSupabaseClient,
  isSupabaseConfigured
} from "../../../lib/supabase/client";
import { signOutFromSupabase } from "../services/authService";

export type AuthStatus =
  | "loading"
  | "unauthenticated"
  | "synchronizing"
  | "authenticated"
  | "error";

interface AuthContextValue {
  status: AuthStatus;
  user: ApiUser | null;
  error: string | null;
  recoveryMode: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  acceptProfile: (user: ApiUser) => void;
  clearRecoveryMode: () => void;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function messageForProfileError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 503) return "سامانهٔ احراز هویت یا API موقتاً در دسترس نیست.";
    if (error.status === 403 && error.code === "ACCOUNT_DISABLED") {
      return "این حساب غیرفعال شده است. برای دسترسی با مدیر سامانه تماس بگیر.";
    }
  }
  return "بررسی پروفایل حساب ناموفق بود. اتصال را بررسی و دوباره تلاش کن.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionInitializationFailed, setSessionInitializationFailed] = useState(false);
  const [user, setUser] = useState<ApiUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [sessionRetryCount, setSessionRetryCount] = useState(0);

  useEffect(() => {
    setSessionReady(false);
    setSessionInitializationFailed(false);
    setStatus("loading");
    if (!isSupabaseConfigured()) {
      setError("تنظیمات Supabase در این نسخه کامل نشده است.");
      setStatus("error");
      setSessionReady(true);
      return;
    }

    let client: SupabaseClient;
    try {
      client = getSupabaseClient();
    } catch {
      setError("تنظیمات Supabase در این نسخه معتبر نیست.");
      setStatus("error");
      setSessionReady(true);
      return;
    }
    if (new URLSearchParams(window.location.search).get("auth") === "recovery") {
      setRecoveryMode(true);
    }
    let active = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      setError(null);
    });

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) {
        setSessionInitializationFailed(true);
        setError("خواندن نشست Supabase ناموفق بود. دوباره تلاش کن.");
        setStatus("error");
      } else {
        setSessionInitializationFailed(false);
        setSession(data.session);
      }
      setSessionReady(true);
    }).catch(() => {
      if (!active) return;
      setSessionInitializationFailed(true);
      setError("خواندن نشست Supabase ناموفق بود. دوباره تلاش کن.");
      setStatus("error");
      setSessionReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [sessionRetryCount]);

  useEffect(() => {
    if (!sessionReady) return;
    if (sessionInitializationFailed) return;
    if (!isSupabaseConfigured()) {
      setUser(null);
      setError("تنظیمات Supabase در این نسخه کامل نشده است.");
      setStatus("error");
      return;
    }
    if (!session?.access_token) {
      setUser(null);
      setError(null);
      setStatus("unauthenticated");
      return;
    }

    let active = true;
    setStatus("synchronizing");
    setError(null);
    void apiGetMe().then((response) => {
      if (!active) return;
      setUser(response.data);
      setStatus("authenticated");
    }).catch((profileError: unknown) => {
      if (!active) return;
      setUser(null);
      setError(messageForProfileError(profileError));
      setStatus("error");
      if (profileError instanceof ApiError && profileError.status === 401) {
        void getSupabaseClient().auth.signOut({ scope: "local" });
      }
    });

    return () => {
      active = false;
    };
  }, [session?.access_token, sessionReady, sessionInitializationFailed, retryCount]);

  const signOut = useCallback(async () => {
    await signOutFromSupabase();
    setUser(null);
    setError(null);
    setStatus("unauthenticated");
  }, []);

  const refreshProfile = useCallback(async () => {
    const response = await apiGetMe();
    setUser(response.data);
    setStatus("authenticated");
    setError(null);
  }, []);

  const acceptProfile = useCallback((nextUser: ApiUser) => {
    setUser(nextUser);
    setStatus("authenticated");
    setError(null);
  }, []);

  const clearRecoveryMode = useCallback(() => {
    setRecoveryMode(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("auth");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const retry = useCallback(() => {
    setError(null);
    setSessionRetryCount((count) => count + 1);
    setRetryCount((count) => count + 1);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    status,
    user,
    error,
    recoveryMode,
    signOut,
    refreshProfile,
    acceptProfile,
    clearRecoveryMode,
    retry
  }), [status, user, error, recoveryMode, signOut, refreshProfile, acceptProfile, clearRecoveryMode, retry]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider.");
  return value;
}
