// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const supabaseMocks = vi.hoisted(() => ({
  configured: vi.fn(),
  accessToken: vi.fn()
}));

vi.mock("../../lib/supabase/client", () => ({
  isSupabaseConfigured: supabaseMocks.configured,
  getSupabaseAccessToken: supabaseMocks.accessToken
}));

describe("API bearer authentication", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test/api/v1");
    supabaseMocks.configured.mockReset();
    supabaseMocks.accessToken.mockReset();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the current access token from Supabase without copying it into browser storage", async () => {
    supabaseMocks.configured.mockReturnValue(true);
    supabaseMocks.accessToken.mockResolvedValue("supabase-access-token");
    const fetchMock = vi.fn<typeof fetch>(async (_input, _init) =>
      new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );
    vi.stubGlobal("fetch", fetchMock);
    const { apiRequest } = await import("./client");

    await expect(apiRequest("/private")).resolves.toMatchObject({ data: { ok: true } });

    const requestInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(requestInit.headers).get("Authorization"))
      .toBe("Bearer supabase-access-token");
    expect(requestInit.credentials).toBe("omit");
    expect(window.sessionStorage.length).toBe(0);
    expect(supabaseMocks.accessToken).toHaveBeenCalledOnce();
  });

  it("does not add an Authorization header when the SDK has no session", async () => {
    supabaseMocks.configured.mockReturnValue(true);
    supabaseMocks.accessToken.mockResolvedValue(null);
    const fetchMock = vi.fn<typeof fetch>(async (_input, _init) =>
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);
    const { apiRequest } = await import("./client");

    await apiRequest("/health");

    const requestInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(requestInit.headers).has("Authorization")).toBe(false);
  });
});
