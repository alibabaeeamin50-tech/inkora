// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@supabase/supabase-js";

const authMocks = vi.hoisted(() => ({
  configured: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn()
}));
const apiMocks = vi.hoisted(() => ({
  getMe: vi.fn()
}));

vi.mock("../../../lib/supabase/client", () => ({
  isSupabaseConfigured: authMocks.configured,
  getSupabaseClient: () => ({ auth: authMocks })
}));
vi.mock("../../../services/api/inkoraApi", () => ({
  apiGetMe: apiMocks.getMe
}));

import { AuthProvider, useAuth } from "./AuthProvider";

function AuthStateProbe() {
  const { status, user } = useAuth();
  return <p>{`${status}:${user?.role ?? "none"}`}</p>;
}

describe("AuthProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMocks.configured.mockReturnValue(true);
    authMocks.getSession.mockResolvedValue({
      data: {
        session: {
          access_token: "supabase-test-token",
          refresh_token: "refresh-test-token",
          expires_in: 3600,
          token_type: "bearer",
          user: { id: "supabase-user-id", email: "user@example.test" }
        } as Session
      },
      error: null
    });
    authMocks.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } }
    });
    apiMocks.getMe.mockResolvedValue({
      data: {
        id: "supabase-user-id",
        email: "user@example.test",
        role: "admin",
        communityRole: "advisor",
        communityRoleChangeUsed: false,
        communityCode: "0123456789",
        displayName: "D1 Administrator",
        isActive: true,
        createdAt: "2026-01-01T00:00:00.000Z"
      }
    });
  });

  it("restores the SDK session and gets the authorization role from D1", async () => {
    render(
      <AuthProvider>
        <AuthStateProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("authenticated:admin")).toBeTruthy();
    });
    expect(apiMocks.getMe).toHaveBeenCalledOnce();
    expect(authMocks.onAuthStateChange).toHaveBeenCalledOnce();
  });

  it("blocks application access when Supabase configuration is missing", async () => {
    authMocks.configured.mockReturnValue(false);
    render(
      <AuthProvider>
        <AuthStateProbe />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("error:none")).toBeTruthy();
    });
    expect(apiMocks.getMe).not.toHaveBeenCalled();
  });
});
