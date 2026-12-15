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
  addTreeChild,
  createTreeDiagram
} from "../services/treeDiagramUtils";

import { TreeDiagramElement } from "./TreeDiagramElement";

afterEach(cleanup);

describe("TreeDiagramElement branch labels", () => {
  it("toggles branch name inputs to keep them out of the way", () => {
    const rootDiagram = createTreeDiagram("موضوع اصلی");
    const root = rootDiagram.nodes[0];

    if (!root) {
      throw new Error("Expected a root node");
    }

    const diagram = addTreeChild(
      rootDiagram,
      root.id,
      "زیرموضوع",
      "نام شاخه"
    );

    render(
      <TreeDiagramElement
        element={diagram}
        pageId="page-1"
        pageWidth={794}
        pageHeight={1123}
        getPageRect={() => new DOMRect(0, 0, 794, 1123)}
        onUpdate={vi.fn()}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(
      screen.queryByRole("textbox", { name: "نام این ارتباط" })
    ).toBeNull();

    fireEvent.focus(screen.getAllByRole("textbox", { name: "نام گره" })[0]!);
    fireEvent.click(
      screen.getByRole("button", { name: "نمایش نام شاخه‌ها" })
    );

    expect(
      screen.getByRole("textbox", { name: "نام این ارتباط" })
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "مخفی کردن نام شاخه‌ها" })
    );

    expect(
      screen.queryByRole("textbox", { name: "نام این ارتباط" })
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "شاخه" }));

    expect(
      screen.getAllByRole("textbox", { name: "نام این ارتباط" })
    ).toHaveLength(2);
  });
});
