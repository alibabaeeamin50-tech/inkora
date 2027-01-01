// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { APP_THEMES, useThemePreference } from "./useThemePreference";

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

function ThemeControls() {
  const { theme, setTheme } = useThemePreference();

  return (
    <div>
      <output>{theme}</output>
      {APP_THEMES.map((option) => (
        <button key={option.id} type="button" onClick={() => setTheme(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

describe("useThemePreference", () => {
  it("applies and persists the selected theme", () => {
    render(<ThemeControls />);

    fireEvent.click(screen.getByRole("button", { name: "دریای آرام" }));

    expect(screen.getByText("calm-sea")).toBeTruthy();
    expect(document.documentElement.dataset.theme).toBe("calm-sea");
    expect(localStorage.getItem("inkora-theme")).toBe("calm-sea");
  });

  it("migrates the previous dark preference to the galaxy theme", () => {
    localStorage.setItem("inkora-theme", "dark");

    render(<ThemeControls />);

    expect(screen.getByText("galaxy")).toBeTruthy();
    expect(document.documentElement.dataset.theme).toBe("galaxy");
    expect(localStorage.getItem("inkora-theme")).toBe("galaxy");
  });
});
