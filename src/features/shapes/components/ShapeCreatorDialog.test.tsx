// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DocumentPage } from "../../documents/models/document.types";
import { ShapeCreatorDialog } from "./ShapeCreatorDialog";

describe("ShapeCreatorDialog", () => {
  it("adds the selected shape with its color, design, and target page", () => {
    const onCreate = vi.fn();
    const onClose = vi.fn();
    const pages: DocumentPage[] = [{
      id: "page-1",
      pageNumber: 1,
      background: { type: "plain", color: "#fff" },
      elements: []
    }];

    render(
      <ShapeCreatorDialog
        pages={pages}
        onCreate={onCreate}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "چرخ‌دنده 8 دندانه" }));
    fireEvent.click(screen.getByRole("button", { name: "نئون" }));
    fireEvent.click(screen.getByRole("button", { name: "رنگ قرمز 1" }));
    fireEvent.click(screen.getByRole("button", { name: "افزودن شکل به صفحه" }));

    expect(onCreate).toHaveBeenCalledOnce();
    expect(onCreate).toHaveBeenCalledWith(
      "page-1",
      expect.objectContaining({
        type: "shape",
        shapeKind: "gear-8",
        designId: "neon",
        fill: expect.any(String),
        vertices: expect.any(Array)
      })
    );
    expect(onClose).toHaveBeenCalledOnce();
  });
});
