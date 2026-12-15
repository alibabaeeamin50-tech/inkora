// @vitest-environment jsdom

import {
  fireEvent,
  render,
  screen,
  within
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DocumentPage } from "../../documents/models/document.types";
import { EditorHeader } from "./EditorHeader";

describe("EditorHeader scroll extent controls", () => {
  it("applies a custom scroll range to the selected page only", () => {
    const onScrollExtentChange = vi.fn();
    const pages: Pick<
      DocumentPage,
      "id" | "pageNumber" | "background" | "scrollExtent"
    >[] = [
      {
        id: "page-1",
        pageNumber: 1,
        background: { type: "plain", color: "#fff" }
      },
      {
        id: "page-2",
        pageNumber: 2,
        background: { type: "plain", color: "#fff" }
      }
    ];

    render(
      <EditorHeader
        title="Test"
        kind="note"
        saveStatus="saved"
        isExporting={false}
        canUndo={false}
        canRedo={false}
        zoom={100}
        horizontalScrollExtent={320}
        verticalScrollExtent={480}
        toolbarPosition="top"
        toolbarSize="standard"
        interactionMode="ink"
        onBack={vi.fn()}
        onExport={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        onAddPage={vi.fn()}
        onZoomChange={vi.fn()}
        onScrollExtentChange={onScrollExtentChange}
        onToolbarPositionChange={vi.fn()}
        onToolbarSizeChange={vi.fn()}
        onInteractionModeChange={vi.fn()}
        onApplyLineStyle={vi.fn()}
        pages={pages}
        onApplyBackground={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText("محدوده پیمایش"));
    fireEvent.change(screen.getByLabelText("اعمال برای"), {
      target: { value: "page" }
    });
    fireEvent.change(screen.getByLabelText("صفحه"), {
      target: { value: "page-2" }
    });
    fireEvent.change(screen.getByLabelText("افقی (px)"), {
      target: { value: "850" }
    });
    fireEvent.change(screen.getByLabelText("عمودی (px)"), {
      target: { value: "1200" }
    });
    fireEvent.click(screen.getByRole("button", { name: "اعمال محدوده" }));

    expect(onScrollExtentChange).toHaveBeenCalledWith(
      850,
      1200,
      "page",
      "page-2"
    );
  });

  it("calls the export handler from the transfer button", () => {
    const onExport = vi.fn();

    const { container } = render(
      <EditorHeader
        title="Test"
        kind="note"
        saveStatus="saved"
        isExporting={false}
        canUndo={false}
        canRedo={false}
        zoom={100}
        horizontalScrollExtent={320}
        verticalScrollExtent={480}
        toolbarPosition="top"
        toolbarSize="standard"
        interactionMode="ink"
        onBack={vi.fn()}
        onExport={onExport}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        onAddPage={vi.fn()}
        onZoomChange={vi.fn()}
        onScrollExtentChange={vi.fn()}
        onToolbarPositionChange={vi.fn()}
        onToolbarSizeChange={vi.fn()}
        onInteractionModeChange={vi.fn()}
        onApplyLineStyle={vi.fn()}
        pages={[]}
        onApplyBackground={vi.fn()}
      />
    );

    fireEvent.click(
      within(container).getByRole("button", {
        name: "خروجی و اشتراک‌گذاری سند"
      })
    );

    expect(onExport).toHaveBeenCalledOnce();
  });
});
