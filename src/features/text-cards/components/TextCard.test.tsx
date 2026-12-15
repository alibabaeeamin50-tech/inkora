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

import type {
  TextCardElement
} from "../../documents/models/element.types";

import { TextCard } from "./TextCard";

afterEach(cleanup);

describe("TextCard", () => {
  it("loads saved rich text and exposes formatting controls on focus", async () => {
    const element: TextCardElement = {
      id: "text-card",
      type: "text-card",
      content: "<p>یادداشت</p>",
      templateId: "soft",
      colorId: "violet",
      textColor: "#35276F",
      position: { x: 0, y: 0 },
      size: { width: 420, height: 240 },
      rotation: 0,
      zIndex: 1
    };

    render(
      <TextCard
        element={element}
        pageId="page-1"
        pageWidth={794}
        pageHeight={1123}
        activeTool="ballpoint"
        onUpdate={vi.fn()}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const editor = await screen.findByLabelText("متن کادر");

    expect(editor.textContent).toContain("یادداشت");

    fireEvent.focus(editor);

    expect(
      screen.getByRole("button", { name: "پررنگ" })
    ).toBeTruthy();
    expect(
      screen.getByRole("combobox", { name: "اندازه متن" })
        .querySelectorAll("option")
    ).toHaveLength(10);
  });
});
