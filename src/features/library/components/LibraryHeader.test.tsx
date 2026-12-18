// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LibraryHeader } from "./LibraryHeader";

afterEach(cleanup);

describe("LibraryHeader", () => {
  it("disables file import and exposes progress while importing", () => {
    render(
      <LibraryHeader
        query=""
        onQueryChange={vi.fn()}
        onCreateNote={vi.fn()}
        onImportFile={vi.fn()}
        importing
      />
    );

    expect(
      screen.getByRole("button", { name: "در حال افزودن..." })
        .getAttribute("disabled")
    ).not.toBeNull();
  });

  it("forwards search text changes", () => {
    const onQueryChange = vi.fn();

    render(
      <LibraryHeader
        query=""
        onQueryChange={onQueryChange}
        onCreateNote={vi.fn()}
        onImportFile={vi.fn()}
        importing={false}
      />
    );

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "جلسه" }
    });

    expect(onQueryChange).toHaveBeenCalledWith("جلسه");
  });
});
