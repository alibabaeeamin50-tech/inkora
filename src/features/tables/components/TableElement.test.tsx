// @vitest-environment jsdom

import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen
} from "@testing-library/react";

import {
  createTableElement
} from "../services/tableUtils";

import { TableElement } from "./TableElement";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("TableElement planner mode", () => {
  it("updates task checkboxes and the completion progress", () => {
    const element = createTableElement(
      2,
      2,
      "classic",
      "violet",
      true
    );

    render(
      <TableElement
        element={element}
        pageId="page"
        pageWidth={794}
        pageHeight={1123}
        zoom={1}
        getPageRect={() => null}
        onUpdate={vi.fn()}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "انجام تسک ردیف 2"
      })
    );

    expect(
      screen.getByRole("progressbar", {
        name: "پیشرفت جدول برنامه‌ریزی"
      }).getAttribute("aria-valuenow")
    ).toBe("100");
  });

  it("checks weekly cells and toggles their mint glow", () => {
    const element = createTableElement(
      2,
      1,
      "striped",
      "mint",
      false,
      true
    );

    render(
      <TableElement
        element={element}
        pageId="page"
        pageWidth={794}
        pageHeight={1123}
        zoom={1}
        getPageRect={() => null}
        onUpdate={vi.fn()}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "انجام شنبه، مورد 1"
      })
    );

    expect(
      screen.getByRole("progressbar", {
        name: "پیشرفت برنامه هفتگی"
      }).getAttribute("aria-valuenow")
    ).toBe("100");

    fireEvent.click(
      screen.getByRole("button", {
        name: "گزینه‌های شنبه، مورد 1"
      })
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "افزودن هاله نئونی"
      })
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "گزینه‌های شنبه، مورد 1"
      })
    );

    expect(
      screen.getByRole("button", {
        name: "حذف هاله نئونی"
      }).getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("closes and reopens individual weekly planner cells", () => {
    const element = createTableElement(
      2,
      1,
      "striped",
      "mint",
      false,
      true
    );

    render(
      <TableElement
        element={element}
        pageId="page"
        pageWidth={794}
        pageHeight={1123}
        zoom={1}
        getPageRect={() => null}
        onUpdate={vi.fn()}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const checkbox = screen.getByRole("checkbox", {
      name: "انجام شنبه، مورد 1"
    });

    fireEvent.click(checkbox);
    expect(
      screen.getByRole("progressbar", {
        name: "پیشرفت برنامه هفتگی"
      }).getAttribute("aria-valuenow")
    ).toBe("100");

    fireEvent.click(
      screen.getByRole("button", {
        name: "گزینه‌های شنبه، مورد 1"
      })
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "بستن بازه"
      })
    );

    expect(checkbox).toHaveProperty("disabled", true);
    expect(
      screen.getByRole("textbox", {
        name: "متن شنبه، مورد 1"
      })
    ).toHaveProperty("disabled", true);
    expect(
      screen.getByRole("progressbar", {
        name: "پیشرفت برنامه هفتگی"
      }).getAttribute("aria-valuenow")
    ).toBe("0");

    fireEvent.click(
      screen.getByRole("button", {
        name: "گزینه‌های شنبه، مورد 1"
      })
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "بازکردن بازه"
      })
    );

    expect(checkbox).toHaveProperty("disabled", false);
    expect(
      screen.getByRole("progressbar", {
        name: "پیشرفت برنامه هفتگی"
      }).getAttribute("aria-valuenow")
    ).toBe("100");
  });

  it("sizes weekly cell text areas to their wrapped content", () => {
    vi.spyOn(
      HTMLTextAreaElement.prototype,
      "scrollHeight",
      "get"
    ).mockReturnValue(76);

    const element = createTableElement(
      2,
      1,
      "striped",
      "mint",
      false,
      true
    );

    render(
      <TableElement
        element={element}
        pageId="page"
        pageWidth={794}
        pageHeight={1123}
        zoom={1}
        getPageRect={() => null}
        onUpdate={vi.fn()}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(
      screen.getByRole("textbox", {
        name: "متن شنبه، مورد 1"
      }).getAttribute("style")
    ).toContain("height: 76px");
  });

  it("does not grow saved table dimensions when the editor zoom changes", () => {
    class MockResizeObserver implements ResizeObserver {
      private readonly callback: ResizeObserverCallback;

constructor(callback: ResizeObserverCallback) {
  this.callback = callback;
}

      observe() {
        this.callback([], this);
      }

      unobserve() {}

      disconnect() {}
    }

    vi.stubGlobal("ResizeObserver", MockResizeObserver);
    vi.spyOn(HTMLTableElement.prototype, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(0, 0, 1748, 216));

    const element = createTableElement(
      3,
      7,
      "striped",
      "mint",
      false,
      true
    );
    element.size.height = 500;
    const onUpdate = vi.fn();

    render(
      <TableElement
        element={element}
        pageId="page"
        pageWidth={794}
        pageHeight={1123}
        zoom={2}
        getPageRect={() => null}
        onUpdate={onUpdate}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("shows editable time ranges without counting them as tasks", () => {
    const onUpdate = vi.fn();
    const element = createTableElement(
      2,
      1,
      "striped",
      "mint",
      false,
      true
    );

    render(
      <TableElement
        element={element}
        pageId="page"
        pageWidth={794}
        pageHeight={1123}
        zoom={1}
        getPageRect={() => null}
        onUpdate={onUpdate}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const startTime = screen.getByLabelText(
      "شروع بازه زمانی ردیف 1"
    );
    const endTime = screen.getByLabelText(
      "پایان بازه زمانی ردیف 1"
    );

    expect(startTime).toHaveProperty("value", "08:00");
    expect(endTime).toHaveProperty("value", "09:00");
    expect(
      screen.getByRole("progressbar", {
        name: "پیشرفت برنامه هفتگی"
      }).getAttribute("aria-valuenow")
    ).toBe("0");

    fireEvent.change(startTime, {
      target: { value: "09:30" }
    });
    fireEvent.blur(startTime);

    expect(onUpdate).toHaveBeenLastCalledWith(
      "page",
      element.id,
      expect.objectContaining({
        rows: expect.arrayContaining([
          expect.arrayContaining([
            expect.objectContaining({
              startTime: "09:30"
            })
          ])
        ])
      })
    );
  });
});
