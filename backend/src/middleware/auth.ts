import { createClient } from "@supabase/supabase-js";
import type { Context, MiddlewareHandler } from "hono";
import type { AppEnv, SessionUser } from "../types";
import { isValidCommunityCode, randomCommunityCode } from "../shared/crypto";

type JsonRecord = Record<string, unknown>;

export interface SupabaseIdentity {
  id: string;
  email: string;
  displayName: string;
  communityRole: "student" | "advisor";
}

type IdentityResult =
  | { ok: true; identity: SupabaseIdentity }
  | { ok: false; reason: "missing" | "invalid" | "unavailable" };

type ProfileResult =
  | { ok: true; user: SessionUser }
  | { ok: false; reason: "inactive" | "email_conflict" };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRetryableAuthError(error: unknown): boolean {
  if (!isRecord(error)) return false;
  const status = error.status;
  return error.name === "AuthRetryableFetchError" ||
    (typeof status === "number" && (status === 0 || status === 429 || status >= 500));
}

function normalizeDisplayName(claims: JsonRecord, email: string): string {
  const metadata = isRecord(claims.user_metadata) ? claims.user_metadata : {};
  const candidate = metadata.full_name ?? metadata.name;
  if (typeof candidate === "string") {
    const trimmed = candidate.trim();
    if (trimmed.length > 0) return trimmed.slice(0, 80);
  }
  return email.slice(0, email.indexOf("@")).slice(0, 80);
}

function normalizeCommunityRole(claims: JsonRecord): "student" | "advisor" {
  const metadata = isRecord(claims.user_metadata) ? claims.user_metadata : {};
  return metadata.community_role === "advisor" ? "advisor" : "student";
}

export function readBearerToken(authorization: string | undefined): string | null {
  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization?.trim() ?? "");
  return match?.[1] ?? null;
}

export async function verifySupabaseToken(
  env: AppEnv["Bindings"],
  token: string
): Promise<IdentityResult> {
  const url = env.SUPABASE_URL?.replace(/\/+$/, "");
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) return { ok: false, reason: "unavailable" };

  const supabase = createClient(url, publishableKey, {
    global: { fetch: globalThis.fetch },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });

  let claims: unknown;
  try {
    const result = await supabase.auth.getClaims(token);
    if (result.error) {
      if (isRetryableAuthError(result.error)) {
        console.warn({
          event: "supabase_auth_unavailable",
          operation: "getClaims",
          errorName: result.error.name
        });
        return { ok: false, reason: "unavailable" };
      }
      return { ok: false, reason: "invalid" };
    }
    claims = result.data?.claims;
  } catch (error) {
    if (isRetryableAuthError(error)) {
      console.warn({
        event: "supabase_auth_unavailable",
        operation: "getClaims",
        errorName: error instanceof Error ? error.name : "Error"
      });
      return { ok: false, reason: "unavailable" };
    }
    throw error;
  }

  if (!isRecord(claims)) return { ok: false, reason: "invalid" };
  const audience = claims.aud;
  const validAudience = audience === "authenticated" ||
    (Array.isArray(audience) && audience.includes("authenticated"));
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  if (
    claims.iss !== `${url}/auth/v1` ||
    !validAudience ||
    typeof claims.sub !== "string" ||
    !uuidPattern.test(claims.sub) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254
  ) {
    return { ok: false, reason: "invalid" };
  }

  return {
    ok: true,
    identity: {
      id: claims.sub,
      email,
      displayName: normalizeDisplayName(claims, email),
      communityRole: normalizeCommunityRole(claims)
    }
  };
}

export function authFailureResponse(
  c: Context<AppEnv>,
  reason: "missing" | "invalid" | "unavailable"
): Response {
  if (reason === "unavailable") {
    return c.json({
      error: {
        code: "AUTH_SERVICE_UNAVAILABLE",
        message: "سامانهٔ احراز هویت موقتاً در دسترس نیست."
      }
    }, 503);
  }
  return c.json({
    error: {
      code: "UNAUTHORIZED",
      message: reason === "missing" ? "ورود لازم است." : "نشست معتبر نیست."
    }
  }, 401);
}

export async function authenticateRequest(c: Context<AppEnv>): Promise<IdentityResult> {
  const token = readBearerToken(c.req.header("Authorization"));
  if (!token) return { ok: false, reason: "missing" };
  return verifySupabaseToken(c.env, token);
}

function isDuplicateEmailError(error: unknown): boolean {
  return error instanceof Error &&
    /UNIQUE constraint failed:\s*users\.email(?:$|[\s:])/i.test(error.message);
}

function isDuplicateCommunityCodeError(error: unknown): boolean {
  return error instanceof Error &&
    /UNIQUE constraint failed:\s*users\.community_code(?:$|[\s:])/i.test(error.message);
}

async function ensureCommunityCode(db: D1Database, userId: string): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const profile = await db.prepare(
      "SELECT community_code FROM users WHERE id=?"
    ).bind(userId).first<{ community_code: string | null }>();
    if (!profile) throw new Error("Cannot assign a community code to a missing user.");
    if (profile.community_code && isValidCommunityCode(profile.community_code)) {
      return profile.community_code;
    }

    const code = randomCommunityCode();
    try {
      const updated = await db.prepare(
        "UPDATE users SET community_code=? WHERE id=? AND community_code IS ?"
      ).bind(code, userId, profile.community_code).run();
      if (updated.meta.changes === 1) return code;
    } catch (error) {
      if (!isDuplicateCommunityCodeError(error)) throw error;
    }
  }
  throw new Error("Unable to allocate a unique community code.");
}

export async function syncUserProfile(
  db: D1Database,
  identity: SupabaseIdentity
): Promise<ProfileResult> {
  const existing = await db.prepare(
    "SELECT id,email,role,community_role,display_name,is_active,created_at FROM users WHERE id=?"
  ).bind(identity.id).first<{
    id: string;
    email: string;
    role: "user" | "admin";
    community_role: "student" | "advisor";
    display_name: string;
    is_active: number;
    created_at: string;
  }>();

  if (existing?.is_active === 0) return { ok: false, reason: "inactive" };

  try {
    if (existing) {
      await db.prepare(
        "UPDATE users SET email=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND is_active=1"
      ).bind(identity.email, identity.id).run();
    } else {
      await db.prepare(
        "INSERT INTO users(id,email,display_name,role,community_role) VALUES(?,?,?,'user',?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')"
      ).bind(identity.id, identity.email, identity.displayName, identity.communityRole).run();
    }
  } catch (error) {
    if (isDuplicateEmailError(error)) return { ok: false, reason: "email_conflict" };
    throw error;
  }

  const communityCode = await ensureCommunityCode(db, identity.id);
  const profile = await db.prepare(
    "SELECT id,email,role,community_role,community_role_change_used,community_code,display_name,is_active,created_at FROM users WHERE id=?"
  ).bind(identity.id).first<{
    id: string;
    email: string;
    role: "user" | "admin";
    community_role: "student" | "advisor";
    community_role_change_used: number;
    community_code: string;
    display_name: string;
    is_active: number;
    created_at: string;
  }>();
  if (!profile || profile.is_active !== 1) return { ok: false, reason: "inactive" };
  return {
    ok: true,
    user: {
      id: profile.id,
      email: profile.email,
      role: profile.role,
      communityRole: profile.community_role,
      communityRoleChangeUsed: profile.community_role_change_used === 1,
      communityCode: profile.community_code || communityCode,
      displayName: profile.display_name,
      isActive: true,
      createdAt: profile.created_at
    }
  };
}

function profileFailureResponse(
  c: Context<AppEnv>,
  reason: "inactive" | "email_conflict"
): Response {
  return reason === "inactive"
    ? c.json({ error: { code: "ACCOUNT_DISABLED", message: "این حساب غیرفعال است." } }, 403)
    : c.json({ error: { code: "PROFILE_CONFLICT", message: "اطلاعات حساب با پروفایل موجود سازگار نیست." } }, 409);
}

export function profileSyncFailureResponse(
  c: Context<AppEnv>,
  reason: "inactive" | "email_conflict"
): Response {
  return profileFailureResponse(c, reason);
}

export const auth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const result = await authenticateRequest(c);
  if (!result.ok) return authFailureResponse(c, result.reason);

  const profile = await c.env.DB.prepare(
    "SELECT id,email,role,community_role,community_role_change_used,community_code,display_name,is_active,created_at FROM users WHERE id=?"
  ).bind(result.identity.id).first<{
    id: string;
    email: string;
    role: "user" | "admin";
    community_role: "student" | "advisor";
    community_role_change_used: number;
    community_code: string | null;
    display_name: string;
    is_active: number;
    created_at: string;
  }>();
  if (!profile) {
    return c.json({
      error: {
        code: "PROFILE_NOT_SYNCED",
        message: "پروفایل حساب هنوز آماده نیست."
      }
    }, 403);
  }
  if (profile.is_active !== 1) {
    return c.json({
      error: {
        code: "ACCOUNT_DISABLED",
        message: "این حساب غیرفعال است."
      }
    }, 403);
  }

  c.set("user", {
    id: profile.id,
    email: profile.email,
    role: profile.role,
    communityRole: profile.community_role,
    communityRoleChangeUsed: profile.community_role_change_used === 1,
    communityCode: profile.community_code ?? "",
    displayName: profile.display_name,
    isActive: true,
    createdAt: profile.created_at
  });
  await next();
};

export const adminOnly: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.get("user").role !== "admin") {
    return c.json({
      error: {
        code: "FORBIDDEN",
        message: "دسترسی مدیر لازم است."
      }
    }, 403);
  }
  await next();
};
