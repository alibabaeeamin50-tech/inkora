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
  DocumentModel,
  DocumentPage
} from "../../documents/models/document.types";

import type {
  DocumentElement,
  IconElement
} from "../../documents/models/element.types";

import type {
  InkStyle
} from "../models/ink.types";

import { PageSurface } from "./PageSurface";

vi.mock("../../documents/hooks/useNearViewport", () => ({
  useNearViewport: () => ({
    targetRef: { current: null },
    isNearViewport: false
  })
}));

vi.mock("../../page-backgrounds/components/PageLineLayer", () => ({
  PageLineLayer: () => null
}));

vi.mock("../../icons/components/DocumentIconLayer", () => ({
  DocumentIconLayer: () => null
}));

vi.mock("../../tables/components/DocumentTableLayer", () => ({
  DocumentTableLayer: () => null
}));

vi.mock("../../tree-diagrams/components/TreeDiagramLayer", () => ({
  TreeDiagramLayer: () => null
}));

vi.mock("../../audio/components/DocumentAudioLayer", () => ({
  DocumentAudioLayer: () => null
}));

vi.mock("../../media/components/DocumentMediaLayer", () => ({
  DocumentMediaLayer: () => null
}));

vi.mock("../../planner/components/TaskListLayer", () => ({
  TaskListLayer: () => null
}));

vi.mock("../../pdf/components/PdfPageBackground", () => ({
  PdfPageBackground: () => null
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PageSurface selection", () => {
  it("links a selected element to another element by its ten-digit code", () => {
    const first: IconElement = {
      id: "icon-first",
      linkCode: "1234567890",
      type: "icon",
      iconName: "star",
      color: "#695CFA",
      position: { x: 50, y: 50 },
      size: { width: 40, height: 40 },
      rotation: 0,
      zIndex: 1
    };
    const second: IconElement = {
      id: "icon-second",
      linkCode: "9876543210",
      type: "icon",
      iconName: "heart",
      color: "#f00",
      position: { x: 120, y: 120 },
      size: { width: 40, height: 40 },
      rotation: 0,
      zIndex: 2
    };
    const page: DocumentPage = {
      id: "page-1",
      pageNumber: 1,
      background: { type: "plain", color: "#ffffff" },
      elements: [first, second]
    };
    const document: DocumentModel = {
      id: "document-1",
      kind: "note",
      title: "Test",
      pages: [page],
      createdAt: 0,
      updatedAt: 0,
      schemaVersion: 1
    };
    const onLinkElements = vi.fn();
    const onOpenRoadmaps = vi.fn();
    const onEditElement = vi.fn();
    const { container } = render(
      <PageSurface
        document={document}
        page={page}
        zoom={1}
        horizontalScrollExtent={0}
        verticalScrollExtent={0}
        style={{
          color: "#25243B",
          width: 2,
          opacity: 1,
          smoothing: 0.5,
          thinning: 0.5,
          tool: "ballpoint"
        }}
        activeTool="select"
        interactionMode="navigation"
        eraserMode="stroke"
        eraserSize={24}
        autoShapeRecognition={false}
        onAddElement={vi.fn()}
        onAddElements={vi.fn()}
        onUpdateElement={vi.fn()}
        onErase={vi.fn()}
        onMoveElement={vi.fn()}
        onMoveElements={vi.fn()}
        onUpdateElements={vi.fn()}
        onDeleteElement={vi.fn()}
        onDeleteElements={vi.fn()}
        onEditElement={onEditElement}
        onLinkElements={onLinkElements}
        onUnlinkElements={vi.fn()}
        onNavigateToElement={vi.fn()}
        onOpenRoadmaps={onOpenRoadmaps}
        navigationRequest={null}
      />
    );
    const board = container.querySelector<HTMLDivElement>(
      "[data-page-id='page-1']"
    );
    const background = container.querySelector<HTMLDivElement>(
      "[data-background='plain']"
    );
    if (!board || !background) {
      throw new Error("Expected page surface elements to render");
    }

    vi.spyOn(board, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 794, 1123)
    );
    Object.defineProperty(board, "setPointerCapture", {
      configurable: true,
      value: vi.fn()
    });
    Object.defineProperty(board, "releasePointerCapture", {
      configurable: true,
      value: vi.fn()
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    fireEvent.pointerDown(background, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      clientX: 55,
      clientY: 55
    });
    fireEvent.pointerUp(background, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      clientX: 55,
      clientY: 55
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "ساخت نقشه راه برای جزء انتخاب‌شده"
      })
    );

    expect(onOpenRoadmaps).toHaveBeenCalledWith(
      "page-1",
      "icon-first"
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "لینک کردن جزء انتخاب‌شده"
      })
    );
    fireEvent.change(
      screen.getByRole("textbox", {
        name: "کد عددی جزء مقصد"
      }),
      { target: { value: "9876543210" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "اتصال" }));

    expect(onLinkElements).toHaveBeenCalledWith(
      "icon-first",
      "icon-second"
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "ویرایش عنصر انتخاب‌شده"
      })
    );
    expect(onEditElement).toHaveBeenCalledWith("page-1", first);
  });

  it("selects fully enclosed elements with a rectangle and supports moving the group", () => {
    const createIcon = (
      id: string,
      x: number,
      y: number
    ): IconElement => ({
      id,
      type: "icon",
      iconName: "star",
      color: "#695CFA",
      position: { x, y },
      size: { width: 12, height: 12 },
      rotation: 0,
      zIndex: 1
    });
    const elements = [
      createIcon("icon-1", 50, 50),
      createIcon("icon-2", 75, 70),
      createIcon("icon-outside", 180, 180)
    ];
    const page: DocumentPage = {
      id: "page-1",
      pageNumber: 1,
      background: { type: "plain", color: "#ffffff" },
      elements
    };
    const document: DocumentModel = {
      id: "document-1",
      kind: "note",
      title: "Test",
      pages: [page],
      createdAt: 0,
      updatedAt: 0,
      schemaVersion: 1
    };
    const onMoveElements = vi.fn();
    const onAddElements = vi.fn(
      (_pageId: string, _elements: DocumentElement[]) => {}
    );
    const { container } = render(
      <PageSurface
        document={document}
        page={page}
        zoom={1}
        horizontalScrollExtent={0}
        verticalScrollExtent={0}
        style={{
          color: "#25243B",
          width: 2,
          opacity: 1,
          smoothing: 0.5,
          thinning: 0.5,
          tool: "ballpoint"
        }}
        activeTool="select"
        interactionMode="navigation"
        eraserMode="stroke"
        eraserSize={24}
        autoShapeRecognition={false}
        onAddElement={vi.fn()}
        onAddElements={onAddElements}
        onUpdateElement={vi.fn()}
        onErase={vi.fn()}
        onMoveElement={vi.fn()}
        onMoveElements={onMoveElements}
        onUpdateElements={vi.fn()}
        onDeleteElement={vi.fn()}
        onDeleteElements={vi.fn()}
        onLinkElements={vi.fn()}
        onUnlinkElements={vi.fn()}
        onNavigateToElement={vi.fn()}
        onOpenRoadmaps={vi.fn()}
        navigationRequest={null}
      />
    );
    const board = container.querySelector<HTMLDivElement>(
      "[data-page-id='page-1']"
    );
    const background = container.querySelector<HTMLDivElement>(
      "[data-background='plain']"
    );
    if (!board || !background) {
      throw new Error("Expected page surface elements to render");
    }

    vi.spyOn(board, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 794, 1123)
    );
    Object.defineProperty(board, "setPointerCapture", {
      configurable: true,
      value: vi.fn()
    });
    Object.defineProperty(board, "releasePointerCapture", {
      configurable: true,
      value: vi.fn()
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    const selectionPath = [
      [30, 30],
      [100, 30],
      [100, 100]
    ];
    fireEvent.pointerDown(background, {
      pointerId: 1,
      pointerType: "pen",
      button: 0,
      clientX: selectionPath[0][0],
      clientY: selectionPath[0][1]
    });
    for (const [clientX, clientY] of selectionPath.slice(1, -1)) {
      fireEvent.pointerMove(board, {
        pointerId: 1,
        pointerType: "pen",
        button: 0,
        clientX,
        clientY
      });
    }
    fireEvent.pointerUp(board, {
      pointerId: 1,
      pointerType: "pen",
      button: 0,
      clientX: selectionPath[2][0],
      clientY: selectionPath[2][1]
    });

    const groupHandle = screen.getByRole("button", {
      name: "جابه‌جایی گروه انتخاب‌شده"
    });
    expect(groupHandle.textContent).toContain("۲");

    fireEvent.pointerDown(groupHandle, {
      pointerId: 2,
      pointerType: "pen",
      button: 0,
      clientX: 60,
      clientY: 60
    });
    fireEvent.pointerMove(board, {
      pointerId: 2,
      pointerType: "pen",
      button: 0,
      clientX: 75,
      clientY: 85
    });
    fireEvent.pointerUp(board, {
      pointerId: 2,
      pointerType: "pen",
      button: 0,
      clientX: 75,
      clientY: 85
    });

    expect(onMoveElements).toHaveBeenCalledWith(
      "page-1",
      ["icon-1", "icon-2"],
      expect.closeTo(15),
      expect.closeTo(25)
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "کپی موارد انتخاب‌شده"
      })
    );
    const [, copiedElements] = onAddElements.mock.calls[0];
    expect(copiedElements).toHaveLength(2);
    expect(copiedElements.map((element) => element.id)).not.toEqual([
      "icon-1",
      "icon-2"
    ]);
    expect(copiedElements[0].position).toEqual({ x: 74, y: 74 });
  });

  it("moves canvas-rendered icons when dragging from the page background", () => {
    const icon: IconElement = {
      id: "icon-1",
      type: "icon",
      iconName: "star",
      color: "#695CFA",
      position: { x: 100, y: 100 },
      size: { width: 40, height: 40 },
      rotation: 0,
      zIndex: 1
    };

    const page: DocumentPage = {
      id: "page-1",
      pageNumber: 1,
      background: {
        type: "plain",
        color: "#ffffff"
      },
      elements: [icon]
    };

    const document: DocumentModel = {
      id: "document-1",
      kind: "note",
      title: "Test",
      pages: [page],
      createdAt: 0,
      updatedAt: 0,
      schemaVersion: 1
    };

    const style: InkStyle = {
      color: "#25243B",
      width: 2,
      opacity: 1,
      smoothing: 0.5,
      thinning: 0.5,
      tool: "ballpoint"
    };

    const onMoveElement = vi.fn();
    const { container } = render(
      <PageSurface
        document={document}
        page={page}
        zoom={1}
        horizontalScrollExtent={0}
        verticalScrollExtent={0}
        style={style}
        activeTool="select"
        interactionMode="navigation"
        eraserMode="stroke"
        eraserSize={24}
        autoShapeRecognition={false}
        onAddElement={vi.fn()}
        onAddElements={vi.fn()}
        onUpdateElement={vi.fn()}
        onErase={vi.fn()}
        onMoveElement={onMoveElement}
        onMoveElements={vi.fn()}
        onUpdateElements={vi.fn()}
        onDeleteElement={vi.fn()}
        onDeleteElements={vi.fn()}
        onLinkElements={vi.fn()}
        onUnlinkElements={vi.fn()}
        onNavigateToElement={vi.fn()}
        onOpenRoadmaps={vi.fn()}
        navigationRequest={null}
      />
    );

    const board = container.querySelector<HTMLDivElement>(
      "[data-page-id='page-1']"
    );
    const background = container.querySelector<HTMLDivElement>(
      "[data-background='plain']"
    );

    if (!board || !background) {
      throw new Error("Expected page surface elements to render");
    }

    vi.spyOn(board, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 794, 1123)
    );
    Object.defineProperty(board, "setPointerCapture", {
      configurable: true,
      value: vi.fn()
    });
    Object.defineProperty(board, "releasePointerCapture", {
      configurable: true,
      value: vi.fn()
    });
    vi.spyOn(
      HTMLCanvasElement.prototype,
      "getContext"
    ).mockReturnValue(null);

    fireEvent.pointerDown(background, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      clientX: 120,
      clientY: 120
    });
    fireEvent.pointerMove(background, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      clientX: 140,
      clientY: 150
    });
    fireEvent.pointerUp(background, {
      pointerId: 1,
      pointerType: "mouse",
      button: 0,
      clientX: 140,
      clientY: 150
    });

    expect(onMoveElement).toHaveBeenCalledTimes(1);
    expect(onMoveElement.mock.calls[0]?.slice(0, 2)).toEqual([
      "page-1",
      "icon-1"
    ]);
    expect(onMoveElement.mock.calls[0]?.[2]).toBeCloseTo(20);
    expect(onMoveElement.mock.calls[0]?.[3]).toBeCloseTo(30);
  });
});

describe("PageSurface drawing", () => {
  it("allows mouse drawing on an interactive element in ink mode", () => {
    const page: DocumentPage = {
      id: "page-ink",
      pageNumber: 1,
      background: { type: "plain", color: "#ffffff" },
      elements: []
    };
    const documentModel: DocumentModel = {
      id: "document-ink",
      kind: "note",
      title: "Ink test",
      pages: [page],
      createdAt: 0,
      updatedAt: 0,
      schemaVersion: 1
    };
    const onAddElement = vi.fn();
    const { container } = render(
      <PageSurface
        document={documentModel}
        page={page}
        zoom={1}
        horizontalScrollExtent={0}
        verticalScrollExtent={0}
        style={{
          color: "#25243B",
          width: 3,
          opacity: 1,
          smoothing: 0.6,
          thinning: 0.4,
          tool: "ballpoint"
        }}
        activeTool="ballpoint"
        interactionMode="ink"
        eraserMode="stroke"
        eraserSize={24}
        autoShapeRecognition={false}
        onAddElement={onAddElement}
        onAddElements={vi.fn()}
        onUpdateElement={vi.fn()}
        onErase={vi.fn()}
        onMoveElement={vi.fn()}
        onMoveElements={vi.fn()}
        onUpdateElements={vi.fn()}
        onDeleteElement={vi.fn()}
        onDeleteElements={vi.fn()}
        onLinkElements={vi.fn()}
        onUnlinkElements={vi.fn()}
        onNavigateToElement={vi.fn()}
        onOpenRoadmaps={vi.fn()}
        navigationRequest={null}
      />
    );
    const board = container.querySelector<HTMLDivElement>(
      "[data-page-id='page-ink']"
    );
    if (!board) throw new Error("Expected page surface to render");

    vi.spyOn(board, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 794, 1123)
    );
    Object.defineProperty(board, "setPointerCapture", {
      configurable: true,
      value: vi.fn()
    });
    Object.defineProperty(board, "releasePointerCapture", {
      configurable: true,
      value: vi.fn()
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    const chartControl = document.createElement("button");
    board.append(chartControl);
    fireEvent.pointerDown(chartControl, {
      pointerId: 7,
      pointerType: "mouse",
      button: 0,
      clientX: 80,
      clientY: 90
    });
    fireEvent.pointerUp(chartControl, {
      pointerId: 7,
      pointerType: "mouse",
      button: 0,
      clientX: 100,
      clientY: 110
    });

    expect(onAddElement).toHaveBeenCalledWith(
      "page-ink",
      expect.objectContaining({ type: "stroke" })
    );
  });
});
