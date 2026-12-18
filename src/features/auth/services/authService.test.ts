// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn()
}));

vi.mock("../../../lib/supabase/client", () => ({
  getSupabaseClient: () => ({ auth: authMocks })
}));

import {
  requestPasswordReset,
  signInWithPassword,
  signUpWithPassword,
  signOutFromSupabase,
  updatePassword
} from "./authService";

describe("Supabase Auth service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMocks.signInWithPassword.mockResolvedValue({ error: null });
    authMocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    authMocks.signOut.mockResolvedValue({ error: null });
    authMocks.resetPasswordForEmail.mockResolvedValue({ error: null });
    authMocks.updateUser.mockResolvedValue({ error: null });
  });

  it("uses Supabase password sign-in and normalizes the email", async () => {
    await signInWithPassword("  User@Example.test ", "test-password");
    expect(authMocks.signInWithPassword).toHaveBeenCalledWith({
      email: "user@example.test",
      password: "test-password"
    });
  });

  it("creates a regular Supabase account and directs confirmation to the app base path", async () => {
    await signUpWithPassword("  Test Student ", " User@Example.test ", "a-secure-password", "advisor");

    const [input] = authMocks.signUp.mock.calls[0] as [{
      email: string;
      password: string;
      options: { data: { full_name: string; community_role: "student" | "advisor" }; emailRedirectTo: string };
    }];
    const redirect = new URL(input.options.emailRedirectTo);

    expect(input.email).toBe("user@example.test");
    expect(input.password).toBe("a-secure-password");
    expect(input.options.data).toEqual({ full_name: "Test Student", community_role: "advisor" });
    expect(redirect.origin).toBe(window.location.origin);
    expect(redirect.pathname).toBe(import.meta.env.BASE_URL);
    expect(authMocks.signUp).toHaveBeenCalledOnce();
  });

  it("reports when a new account needs email confirmation", async () => {
    await expect(signUpWithPassword("Student", "student@example.test", "a-secure-password", "student"))
      .resolves.toEqual({ confirmationRequired: true });

    authMocks.signUp.mockResolvedValueOnce({
      data: { session: { access_token: "test-token" } },
      error: null
    });
    await expect(signUpWithPassword("Student", "student@example.test", "a-secure-password", "student"))
      .resolves.toEqual({ confirmationRequired: false });
  });

  it("explains when Supabase public signup is disabled", async () => {
    authMocks.signUp.mockResolvedValueOnce({
      data: { session: null },
      error: Object.assign(new Error("Signups not allowed for this instance"), {
        code: "signup_disabled",
        status: 422
      })
    });

    await expect(signUpWithPassword("Student", "student@example.test", "a-secure-password", "student"))
      .rejects.toThrow("ثبت‌نام در Supabase غیرفعال است");
  });

  it("surfaces the safe provider error code for unclassified signup failures", async () => {
    authMocks.signUp.mockResolvedValueOnce({
      data: { session: null },
      error: Object.assign(new Error("Unexpected provider error"), {
        code: "unexpected_failure",
        status: 500
      })
    });

    await expect(signUpWithPassword("Student", "student@example.test", "a-secure-password", "student"))
      .rejects.toThrow("کد خطا: unexpected_failure");
  });

  it("sends a reset link back to the configured app base path", async () => {
    await requestPasswordReset(" User@Example.test ");
    const [email, options] = authMocks.resetPasswordForEmail.mock.calls[0] as [
      string,
      { redirectTo: string }
    ];
    const redirect = new URL(options.redirectTo);

    expect(email).toBe("user@example.test");
    expect(redirect.origin).toBe(window.location.origin);
    expect(redirect.searchParams.get("auth")).toBe("recovery");
  });

  it("updates the password and signs out through the Supabase SDK", async () => {
    await updatePassword("a-new-secure-password");
    await signOutFromSupabase();

    expect(authMocks.updateUser).toHaveBeenCalledWith({ password: "a-new-secure-password" });
    expect(authMocks.signOut).toHaveBeenCalledOnce();
  });

  it("returns a generic sign-in error instead of exposing provider details", async () => {
    authMocks.signInWithPassword.mockResolvedValueOnce({
      error: new Error("Invalid login credentials for sensitive@example.test")
    });

    await expect(signInWithPassword("sensitive@example.test", "wrong-password"))
      .rejects.toThrow("ایمیل یا گذرواژه درست نیست.");
  });
});
