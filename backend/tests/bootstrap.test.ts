import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Miniflare } from "miniflare";
import { readFile } from "node:fs/promises";

import app from "../src/index";
import { sha256 } from "../src/shared/crypto";
import {
  createSupabaseToken,
  DEFAULT_USER_ID,
  installJwksFetchMock,
  SUPABASE_URL,
  TEST_PUBLISHABLE_KEY
} from "./helpers/supabaseToken";

let miniflare: Miniflare;
let env: Record<string, unknown>;

const request = (path: string, init: RequestInit = {}) =>
  app.request(`/api/v1${path}`, init, env as never);
const authorization = (token: string) => ({ Authorization: `Bearer ${token}` });
const getDatabase = () => env.DB as D1Database;

beforeAll(async () => {
  installJwksFetchMock();
  miniflare = new Miniflare({
    modules: true,
    script: "export default { fetch(){ return new Response('ok') } }",
    d1Databases: ["DB"]
  });
  const DB = await miniflare.getD1Database("DB");
  for (const migrationName of [
    "0001_initial.sql",
    "0002_communication.sql",
    "0003_study_and_chat.sql",
    "0004_supabase_auth.sql",
    "0005_community_role_change.sql",
    "0006_community_codes.sql"
  ]) {
    const migration = await readFile(
      new URL(`../migrations/${migrationName}`, import.meta.url),
      "utf8"
    );
    for (const statement of migration.split(";").map((part) => part.trim()).filter(Boolean)) {
      await DB.exec(`${statement};`);
    }
  }
  env = {
    DB,
    APP_ORIGINS: "http://localhost:5173",
    MAX_UPLOAD_BYTES: "10485760",
    MAX_USER_FILES: "50",
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: TEST_PUBLISHABLE_KEY
  };
});

beforeEach(async () => {
  await getDatabase().exec("DELETE FROM users; DELETE FROM rate_limit_attempts;");
  installJwksFetchMock();
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await miniflare?.dispose();
});

describe("Supabase Auth Worker integration", () => {
  it("verifies signed claims and creates a least-privilege D1 profile", async () => {
    const token = createSupabaseToken({
      user_metadata: { full_name: "New User", role: "admin" },
      app_metadata: { role: "admin" }
    });
    const response = await request("/auth/me", { headers: authorization(token) });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      data: {
        id: DEFAULT_USER_ID,
        email: "student@example.test",
        displayName: "New User",
        role: "user",
        communityRole: "student",
        isActive: true
      }
    });
    const row = await getDatabase()
      .prepare("SELECT role,community_role FROM users WHERE id=?")
      .bind(DEFAULT_USER_ID)
      .first<{ role: string; community_role: string }>();
    expect(row).toMatchObject({ role: "user", community_role: "student" });
    const columns = await getDatabase()
      .prepare("PRAGMA table_info(users)")
      .all<{ name: string }>();
    expect(columns.results.map((column) => column.name)).not.toContain("password_hash");
  });

  it("preserves an existing D1 admin role when profile claims are synchronized", async () => {
    await getDatabase()
      .prepare("INSERT INTO users(id,email,display_name,role) VALUES(?,?,?,'admin')")
      .bind(DEFAULT_USER_ID, "student@example.test", "Existing Admin")
      .run();

    const response = await request("/auth/me", {
      headers: authorization(createSupabaseToken({
        user_metadata: { full_name: "Untrusted Name", role: "user" }
      }))
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      data: { displayName: "Existing Admin", role: "admin", communityRole: "student" }
    });
  });

  it("stores the selected community role for a new profile and preserves D1 on later syncs", async () => {
    const token = createSupabaseToken({
      user_metadata: { community_role: "advisor" },
      app_metadata: { community_role: "student" }
    });
    const first = await request("/auth/me", { headers: authorization(token) });
    expect(await first.json()).toMatchObject({
      data: { role: "user", communityRole: "advisor" }
    });

    const row = await getDatabase()
      .prepare("SELECT role,community_role FROM users WHERE id=?")
      .bind(DEFAULT_USER_ID)
      .first<{ role: string; community_role: string }>();
    expect(row).toMatchObject({ role: "user", community_role: "advisor" });

    const changedMetadataToken = createSupabaseToken({
      user_metadata: { community_role: "student" }
    });
    const updatedResponse = await request("/auth/me", {
      headers: authorization(changedMetadataToken)
    });
    expect(await updatedResponse.json()).toMatchObject({
      data: { role: "user", communityRole: "advisor" }
    });
    const updated = await getDatabase()
      .prepare("SELECT community_role FROM users WHERE id=?")
      .bind(DEFAULT_USER_ID)
      .first<{ community_role: string }>();
    expect(updated?.community_role).toBe("advisor");
  });

  it("defaults an invalid selected community role to student and never accepts admin as app role", async () => {
    const token = createSupabaseToken({
      user_metadata: { community_role: "admin", role: "admin" },
      app_metadata: { role: "admin", community_role: "advisor" }
    });
    const response = await request("/auth/me", { headers: authorization(token) });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      data: { role: "user", communityRole: "student" }
    });
  });

  it("allows one atomic community-role change and preserves the platform role", async () => {
    const token = createSupabaseToken({
      user_metadata: { community_role: "student" }
    });
    const headers = {
      ...authorization(token),
      "Content-Type": "application/json"
    };
    await request("/auth/me", { headers });

    const unchanged = await request("/auth/me/community-role", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ communityRole: "student" })
    });
    expect(unchanged.status).toBe(200);
    expect(await unchanged.json()).toMatchObject({
      data: { role: "user", communityRole: "student", communityRoleChangeUsed: false }
    });

    const changed = await request("/auth/me/community-role", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ communityRole: "advisor" })
    });
    expect(changed.status).toBe(200);
    expect(await changed.json()).toMatchObject({
      data: { role: "user", communityRole: "advisor", communityRoleChangeUsed: true }
    });

    const repeated = await request("/auth/me/community-role", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ communityRole: "student" })
    });
    expect(repeated.status).toBe(409);
    expect(await repeated.json()).toMatchObject({
      error: { code: "ROLE_CHANGE_ALREADY_USED" }
    });
  });

  it("rejects invalid community roles", async () => {
    const token = createSupabaseToken();
    const headers = {
      ...authorization(token),
      "Content-Type": "application/json"
    };
    await request("/auth/me", { headers });
    const response = await request("/auth/me/community-role", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ communityRole: "admin" })
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "VALIDATION_ERROR" }
    });
  });

  it("does not claim a profile when the signed email belongs to another D1 user", async () => {
    await getDatabase()
      .prepare("INSERT INTO users(id,email,display_name) VALUES(?,?,?)")
      .bind(
        "different-supabase-id",
        "student@example.test",
        "Existing account"
      )
      .run();

    const response = await request("/auth/me", {
      headers: authorization(createSupabaseToken())
    });

    expect(response.status).toBe(409);
    expect((await response.json() as { error: { code: string } }).error.code)
      .toBe("PROFILE_CONFLICT");
    expect(await getDatabase()
      .prepare("SELECT id,display_name FROM users WHERE email=?")
      .bind("student@example.test")
      .first<{ id: string; display_name: string }>()).toMatchObject({
      id: "different-supabase-id",
      display_name: "Existing account"
    });
  });

  it("rejects missing, malformed, expired, wrong-issuer and wrong-audience credentials", async () => {
    const malformedToken = "not-a-jwt";
    const expiredToken = createSupabaseToken({ exp: Math.floor(Date.now() / 1000) - 5 });
    const wrongIssuer = createSupabaseToken({ iss: "https://attacker.example/auth/v1" });
    const wrongAudience = createSupabaseToken({ aud: "anonymous" });

    expect((await request("/auth/me")).status).toBe(401);
    expect((await request("/auth/me", { headers: authorization(malformedToken) })).status).toBe(401);
    expect((await request("/auth/me", { headers: authorization(expiredToken) })).status).toBe(401);
    expect((await request("/auth/me", { headers: authorization(wrongIssuer) })).status).toBe(401);
    expect((await request("/auth/me", { headers: authorization(wrongAudience) })).status).toBe(401);
    expect(await getDatabase()
      .prepare("SELECT COUNT(*) AS count FROM users")
      .first<{ count: number }>()).toMatchObject({ count: 0 });
  });

  it("rejects a tampered JWT signature", async () => {
    const token = createSupabaseToken();
    const parts = token.split(".");
    parts[2] = `${parts[2].startsWith("A") ? "B" : "A"}${parts[2].slice(1)}`;

    const response = await request("/auth/me", {
      headers: authorization(parts.join("."))
    });
    expect(response.status).toBe(401);
    expect(await getDatabase()
      .prepare("SELECT COUNT(*) AS count FROM users")
      .first<{ count: number }>()).toMatchObject({ count: 0 });
  });

  it("returns 503 when Supabase verification is temporarily unavailable", async () => {
    const token = createSupabaseToken();
    const configuredEnv = env;
    env = { ...env, SUPABASE_URL: "https://unavailable-test.supabase.co" };
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new TypeError("network failure containing a bearer token");
    }));

    try {
      const response = await request("/auth/me", { headers: authorization(token) });
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({
        error: { code: "AUTH_SERVICE_UNAVAILABLE" }
      });
      expect(JSON.stringify(log.mock.calls)).not.toContain(token);
      expect(JSON.stringify(log.mock.calls)).not.toContain("student@example.test");
    } finally {
      log.mockRestore();
      env = configuredEnv;
      installJwksFetchMock();
    }
  });

  it("returns 503 when Supabase Worker bindings are missing", async () => {
    const configuredEnv = env;
    env = { ...env, SUPABASE_URL: undefined };
    try {
      const response = await request("/auth/me", {
        headers: authorization(createSupabaseToken())
      });
      expect(response.status).toBe(503);
      expect((await response.json() as { error: { code: string } }).error.code)
        .toBe("AUTH_SERVICE_UNAVAILABLE");
    } finally {
      env = configuredEnv;
    }
  });

  it("synchronizes concurrent first logins atomically", async () => {
    const token = createSupabaseToken();
    const responses = await Promise.all([
      request("/auth/me", { headers: authorization(token) }),
      request("/auth/me", { headers: authorization(token) })
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(await getDatabase()
      .prepare("SELECT COUNT(*) AS count FROM users WHERE id=?")
      .bind(DEFAULT_USER_ID)
      .first<{ count: number }>()).toMatchObject({ count: 1 });
  });

  it("protects private routes until profile sync and denies inactive accounts", async () => {
    const token = createSupabaseToken();
    expect((await request("/reports", { headers: authorization(token) })).status).toBe(403);
    expect((await request("/auth/me", { headers: authorization(token) })).status).toBe(200);
    expect((await request("/reports", { headers: authorization(token) })).status).toBe(200);

    await getDatabase()
      .prepare("UPDATE users SET is_active=0 WHERE id=?")
      .bind(DEFAULT_USER_ID)
      .run();
    const denied = await request("/reports", { headers: authorization(token) });
    expect(denied.status).toBe(403);
    expect((await denied.json() as { error: { code: string } }).error.code)
      .toBe("ACCOUNT_DISABLED");
  });

  it("does not accept legacy D1 session tokens", async () => {
    await request("/auth/me", { headers: authorization(createSupabaseToken()) });
    const legacyToken = "legacy-session-token";
    await getDatabase()
      .prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,datetime('now','+1 day'))")
      .bind("legacy-session", DEFAULT_USER_ID, await sha256(legacyToken))
      .run();

    const response = await request("/auth/me", { headers: authorization(legacyToken) });
    expect(response.status).toBe(401);
  });

  it("permanently disables internal registration, login, password, logout and bootstrap routes", async () => {
    const disabledRoutes: Array<[string, string]> = [
      ["POST", "/auth/register"],
      ["POST", "/auth/login"],
      ["POST", "/auth/logout"],
      ["PATCH", "/auth/password"],
      ["POST", "/admin/bootstrap"]
    ];
    for (const [method, path] of disabledRoutes) {
      const response = await request(path, { method });
      expect(response.status).toBe(410);
      expect((await response.json() as { error: { code: string } }).error.code)
        .toBe("AUTH_PROVIDER_REQUIRED");
    }
    expect(await getDatabase()
      .prepare("SELECT COUNT(*) AS count FROM users")
      .first<{ count: number }>()).toMatchObject({ count: 0 });
  });

  it("updates only the current profile display name and ignores no extra role fields", async () => {
    const token = createSupabaseToken();
    await request("/auth/me", { headers: authorization(token) });
    const invalid = await request("/auth/me", {
      method: "PATCH",
      headers: { ...authorization(token), "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Name", role: "admin" })
    });
    expect(invalid.status).toBe(400);

    const updated = await request("/auth/me", {
      method: "PATCH",
      headers: { ...authorization(token), "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Updated Name" })
    });
    expect(updated.status).toBe(200);
    expect(await updated.json()).toMatchObject({
      data: { displayName: "Updated Name", role: "user", communityRole: "student" }
    });
  });

  it("uses only the D1 role for administrator access", async () => {
    const token = createSupabaseToken({
      user_metadata: { role: "admin" },
      app_metadata: { role: "admin" }
    });
    await request("/auth/me", { headers: authorization(token) });
    expect((await request("/admin/users", { headers: authorization(token) })).status).toBe(403);

    await getDatabase()
      .prepare("UPDATE users SET role='admin' WHERE id=?")
      .bind(DEFAULT_USER_ID)
      .run();
    expect((await request("/admin/users", { headers: authorization(token) })).status).toBe(200);
  });
});
