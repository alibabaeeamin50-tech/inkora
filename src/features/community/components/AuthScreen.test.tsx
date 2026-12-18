// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => ({
  recoveryMode: false,
  clearRecoveryMode: vi.fn()
}));
const authActions = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUpWithPassword: vi.fn(),
  requestPasswordReset: vi.fn(),
  updatePassword: vi.fn()
}));

vi.mock("../../auth/context/AuthProvider", () => ({
  useAuth: () => authState
}));
vi.mock("../../auth/services/authService", () => authActions);

import { AuthScreen } from "./AuthScreen";

describe("Supabase authentication screens", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.recoveryMode = false;
    authActions.signInWithPassword.mockResolvedValue(undefined);
    authActions.signUpWithPassword.mockResolvedValue({ confirmationRequired: true });
    authActions.requestPasswordReset.mockResolvedValue(undefined);
    authActions.updatePassword.mockResolvedValue(undefined);
  });

  it("shows login, public registration, and password recovery", async () => {
    render(<AuthScreen />);

    expect(screen.getByRole("heading", { name: "به حساب خودت وارد شو" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "حساب نداری؟ ثبت‌نام کن" }));
    expect(screen.getByRole("heading", { name: "حساب تازه بساز" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /مشاور/ }));
    expect(screen.getByRole("radio", { name: /مشاور/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.change(screen.getByLabelText("نام نمایشی"), {
      target: { value: "آزمایشی" }
    });
    fireEvent.change(screen.getByLabelText("ایمیل"), {
      target: { value: "student@example.test" }
    });
    fireEvent.change(screen.getByLabelText("گذرواژه"), {
      target: { value: "a-secure-password" }
    });
    fireEvent.change(screen.getByLabelText("تکرار گذرواژه"), {
      target: { value: "a-secure-password" }
    });
    fireEvent.click(screen.getByRole("button", { name: "ساخت حساب" }));
    await waitFor(() => {
      expect(authActions.signUpWithPassword).toHaveBeenCalledWith(
        "آزمایشی",
        "student@example.test",
        "a-secure-password",
        "advisor"
      );
    });
    expect(screen.getByRole("status").textContent).toContain("پیوند ارسال‌شده");

    fireEvent.click(screen.getByRole("button", { name: "قبلاً حساب ساخته‌ای؟ ورود" }));
    expect(screen.getByRole("heading", { name: "به حساب خودت وارد شو" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "گذرواژه‌ات را فراموش کرده‌ای؟" }));
    expect(screen.getByRole("heading", { name: "بازیابی گذرواژه" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("ایمیل حساب"), {
      target: { value: "user@example.test" }
    });
    fireEvent.click(screen.getByRole("button", { name: "ارسال ایمیل بازیابی" }));

    await waitFor(() => {
      expect(authActions.requestPasswordReset).toHaveBeenCalledWith("user@example.test");
    });
    expect(screen.getByRole("status").textContent).toContain("اگر این ایمیل");
  });

  it("shows the password update form for a recovery session", async () => {
    authState.recoveryMode = true;
    render(<AuthScreen />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "گذرواژهٔ تازه" })).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText("گذرواژهٔ جدید"), {
      target: { value: "a-secure-new-password" }
    });
    fireEvent.change(screen.getByLabelText("تکرار گذرواژهٔ جدید"), {
      target: { value: "a-secure-new-password" }
    });
    fireEvent.click(screen.getByRole("button", { name: "ذخیرهٔ گذرواژهٔ جدید" }));

    await waitFor(() => {
      expect(authActions.updatePassword).toHaveBeenCalledWith("a-secure-new-password");
      expect(authState.clearRecoveryMode).toHaveBeenCalledOnce();
    });
  });
});
