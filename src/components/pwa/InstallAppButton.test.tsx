// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InstallAppButton } from "./InstallAppButton";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("InstallAppButton", () => {
  it("shows Add to Home Screen instructions on iOS", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false }))
    );
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"
    });
    render(<InstallAppButton />);

    fireEvent.click(await screen.findByRole("button", { name: "راهنمای نصب" }));

    expect(screen.getByText(/افزودن به صفحهٔ اصلی/)).toBeTruthy();
  });

  it("shows browser menu instructions when its install prompt is unavailable", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false }))
    );
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0"
    });
    render(<InstallAppButton />);

    fireEvent.click(await screen.findByRole("button", { name: "نصب اینکورا" }));

    expect(screen.getByText(/منوی مرورگر/)).toBeTruthy();
  });

  it("uses the browser install prompt when it becomes available", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false }))
    );
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0"
    });
    render(<InstallAppButton />);

    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" as const, platform: "web" })
    });
    const preventDefault = vi.spyOn(event, "preventDefault");
    window.dispatchEvent(event);

    expect(preventDefault).toHaveBeenCalledOnce();
    fireEvent.click(await screen.findByRole("button", { name: "نصب اینکورا" }));

    await waitFor(() => {
      expect(prompt).toHaveBeenCalledOnce();
      expect(screen.queryByRole("button", { name: "نصب اینکورا" })).toBeNull();
    });
  });
});
