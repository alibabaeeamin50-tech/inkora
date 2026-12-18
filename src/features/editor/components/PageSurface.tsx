
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";

import {
  calculateInfiniteCanvasBounds
} from "../engine/infiniteCanvasLayout";

import {
  TreeDiagramLayer
} from "../../tree-diagrams/components/TreeDiagramLayer";

import {
  TimelineLayer
} from "../../timelines/components/TimelineLayer";

import {
  ChartLayer
} from "../../charts/components/ChartLayer";

import {
  DocumentTableLayer
} from "../../tables/components/DocumentTableLayer";

import {
  PageLineLayer
} from "../../page-backgrounds/components/PageLineLayer";

import { DocumentIconLayer } from
  "../../icons/components/DocumentIconLayer";

import { RoadmapLayer } from
  "../../roadmaps/components/RoadmapLayer";

import { PptxPageBackground } from
  "../../pptx/components/PptxPageBackground";

import { nanoid } from "nanoid";

import {
  MoveDiagonal,
  Pencil,
  Copy,
  Trash2,
  GitBranch,
  Link2,
  Unlink,
  X
} from "lucide-react";

import {
  DocumentAudioLayer
} from "../../audio/components/DocumentAudioLayer";

import {
  DocumentMediaLayer
} from "../../media/components/DocumentMediaLayer";

import {
  TaskListLayer
} from "../../planner/components/TaskListLayer";

import {
  TextCardLayer
} from "../../text-cards/components/TextCardLayer";

import {
  useNearViewport
} from "../../documents/hooks/useNearViewport";

import type {
  DocumentModel,
  DocumentPage
} from "../../documents/models/document.types";

import type {
  DocumentElement,
  StrokeElement
} from "../../documents/models/element.types";

import { drawShape } from "../engine/shapeRenderer";

import type {
  InkPoint,
  InkStyle,
  EditorTool,
  EraserMode
} from "../models/ink.types";

import type {
  InteractionMode
} from "../models/editorPreferences.types";

import {
  drawStroke,
  getStrokePreviewPoints
} from "../engine/strokeRenderer";

import { recognizeStroke } from "../engine/shapeRecognizer";

import {
  findElementAtPoint,
  findElementsInsideBounds,
  duplicateElements,
  getBoundsForElements,
  getElementBounds,
  resizeElementToBounds,
  type ElementBounds
} from "../engine/selectionEngine";

import { PdfPageBackground } from
  "../../pdf/components/PdfPageBackground";

import styles from "./PageSurface.module.css";

const PAGE_WIDTH = 794;
const DEFAULT_PAGE_HEIGHT = 1123;

interface ElementNavigationRequest {
  pageId: string;
  elementId: string;
  requestId: number;
}

function getElementTypeLabel(
  type: DocumentElement["type"]
): string {
  const labels: Record<DocumentElement["type"], string> = {
    stroke: "دست‌نوشته",
    shape: "شکل",
    line: "خط",
    text: "متن",
    media: "رسانه",
    "sticky-note": "یادداشت چسبان",
    table: "جدول",
    chart: "نمودار",
    diagram: "دیاگرام",
    link: "پیوند",
    "task-list": "فهرست کارها",
    "text-card": "کادر متن",
    timeline: "تایم‌لاین",
    roadmap: "نقشه راه",
    icon: "آیکون"
  };

  return labels[type];
}

function normalizeLinkCodeInput(value: string): string {
  const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";

  return value
    .replace(/[۰-۹]/g, (digit) =>
      String(persianDigits.indexOf(digit))
    )
    .replace(/[٠-٩]/g, (digit) =>
      String(arabicDigits.indexOf(digit))
    )
    .replace(/\D/g, "")
    .slice(0, 10);
}

interface PageSurfaceProps {
  document: DocumentModel;
  page: DocumentPage;

  zoom: number;
  horizontalScrollExtent: number;
  verticalScrollExtent: number;

  style: InkStyle;

  activeTool: EditorTool;

  interactionMode: InteractionMode;

  eraserMode: EraserMode;
  eraserSize: number;

  autoShapeRecognition: boolean;

  onAddElement: (
    pageId: string,
    element: DocumentElement
  ) => void;

  onAddElements: (
    pageId: string,
    elements: DocumentElement[]
  ) => void;

  onUpdateElement: (
  pageId: string,
  elementId: string,
  changes: Partial<DocumentElement>
) => void;

  onErase: (
    pageId: string,
    path: InkPoint[],
    radius: number,
    mode: EraserMode
  ) => void;

  onMoveElement: (
    pageId: string,
    elementId: string,
    deltaX: number,
    deltaY: number
  ) => void;

  onMoveElements: (
    pageId: string,
    elementIds: string[],
    deltaX: number,
    deltaY: number
  ) => void;

  onUpdateElements: (
    pageId: string,
    elements: DocumentElement[]
  ) => void;

  onDeleteElement: (
    pageId: string,
    elementId: string
  ) => void;

  onEditElement?: (
    pageId: string,
    element: DocumentElement
  ) => void;

  onDeleteElements: (
    pageId: string,
    elementIds: string[]
  ) => void;

  onLinkElements: (
    firstElementId: string,
    secondElementId: string
  ) => void;

  onUnlinkElements: (
    firstElementId: string,
    secondElementId: string
  ) => void;

  onNavigateToElement: (
    pageId: string,
    elementId: string
  ) => void;

  onOpenRoadmaps: (
    pageId: string,
    sourceElementId: string
  ) => void;

  navigationRequest: ElementNavigationRequest | null;
}

interface StrokeAction {
  kind: "stroke";
  pointerId: number;
  points: InkPoint[];
  style: InkStyle;
}

interface EraserAction {
  kind: "eraser";
  pointerId: number;
  points: InkPoint[];
  size: number;
  mode: EraserMode;
}

interface CanvasBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SelectionAction {
  kind: "selection";
  pointerId: number;
  elementIds: string[];
  startPoint: InkPoint;
  lastPoint: InkPoint;
}

interface SelectionAreaAction {
  kind: "selection-area";
  pointerId: number;
  startPoint: InkPoint;
  lastPoint: InkPoint;
}

interface ResizeAction {
  kind: "resize";
  pointerId: number;
  elementIds: string[];
  startPoint: InkPoint;
  lastPoint: InkPoint;
  initialBounds: ElementBounds;
  minWidth: number;
  minHeight: number;
}

type ActiveAction =
  | StrokeAction
  | EraserAction
  | SelectionAction
  | SelectionAreaAction
  | ResizeAction;

function getActionPreviewBounds(
  action: ActiveAction,
  originX: number,
  originY: number,
  surfaceWidth: number,
  surfaceHeight: number
): CanvasBounds | null {
  let points: InkPoint[];
  let padding: number;

  if (action.kind === "stroke") {
    points = getStrokePreviewPoints(action.points);
    padding = Math.max(
      12,
      action.style.width * 2 +
        (action.style.tool === "neon-pen" ? 10 : 0)
    );
  } else if (action.kind === "eraser") {
    points = action.points.slice(-1);
    padding = action.size / 2 + 4;
  } else if (action.kind === "selection-area") {
    points = [action.startPoint, action.lastPoint];
    padding = 1;
  } else {
    return null;
  }

  if (points.length === 0) return null;

  let minimumX = Number.POSITIVE_INFINITY;
  let minimumY = Number.POSITIVE_INFINITY;
  let maximumX = Number.NEGATIVE_INFINITY;
  let maximumY = Number.NEGATIVE_INFINITY;
  for (const point of points) {
    minimumX = Math.min(minimumX, point.x);
    minimumY = Math.min(minimumY, point.y);
    maximumX = Math.max(maximumX, point.x);
    maximumY = Math.max(maximumY, point.y);
  }

  const left = Math.min(
    surfaceWidth,
    Math.max(0, minimumX + originX - padding)
  );
  const top = Math.min(
    surfaceHeight,
    Math.max(0, minimumY + originY - padding)
  );
  const right = Math.min(
    surfaceWidth,
    Math.max(0, maximumX + originX + padding)
  );
  const bottom = Math.min(
    surfaceHeight,
    Math.max(0, maximumY + originY + padding)
  );

  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top)
  };
}

function getCanvasRatio(
  width: number,
  height: number
): number {
  const maxDeviceRatio = 2;
  const maxCanvasPixels = 8_000_000;

  const deviceRatio = Math.min(
    window.devicePixelRatio || 1,
    maxDeviceRatio
  );

  const safeRatio = Math.sqrt(
    maxCanvasPixels /
    Math.max(1, width * height)
  );

  return Math.min(
    deviceRatio,
    safeRatio
  );
}

function drawSavedElement(
  context: CanvasRenderingContext2D,
  element: DocumentElement
): void {
  if (element.type === "stroke") {
    drawStroke(context, element.points, element.style);
    return;
  }

  if (element.type === "line") {
    context.save();
    context.strokeStyle = element.color;
    context.lineWidth = element.width;
    context.lineCap = "round";

    if (element.lineStyle === "dashed") {
      context.setLineDash([10, 6]);
    } else if (element.lineStyle === "dotted") {
      context.setLineDash([2, 6]);
    }

    context.beginPath();
    context.moveTo(element.start.x, element.start.y);
    context.lineTo(element.end.x, element.end.y);
    context.stroke();
    context.restore();
    return;
  }

  if (element.type === "shape") {
    drawShape(context, element);
  }
}

function createPoint(
  event: PointerEvent,
  rect: DOMRect,
  surfaceWidth: number,
  surfaceHeight: number,
  originX: number,
  originY: number
): InkPoint {
  return {
    x:
      ((event.clientX - rect.left) / rect.width) *
      surfaceWidth -
      originX,

    y:
      ((event.clientY - rect.top) / rect.height) *
      surfaceHeight -
      originY,

    pressure:
      event.pointerType === "pen"
        ? Math.max(0.05, event.pressure)
        : 0.5,

    time: event.timeStamp,

    tiltX: event.tiltX,
    tiltY: event.tiltY
  };
}

function addUniquePoint(
  points: InkPoint[],
  next: InkPoint
): void {
  const previous = points[points.length - 1];

  if (!previous) {
    points.push(next);
    return;
  }

  const distance = Math.hypot(
    next.x - previous.x,
    next.y - previous.y
  );

  if (
    distance >= 0.2 ||
    Math.abs(next.pressure - previous.pressure) >= 0.02
  ) {
    points.push(next);
  }
}

function getResizedBounds(
  bounds: ElementBounds,
  deltaX: number,
  deltaY: number,
  minWidth = 24,
  minHeight = 24
): ElementBounds {
  return {
    ...bounds,
    width: Math.min(5000, Math.max(minWidth, bounds.width + deltaX)),
    height: Math.min(5000, Math.max(minHeight, bounds.height + deltaY))
  };
}

function getMinimumElementSize(
  element: DocumentElement
): { width: number; height: number } {
  if (element.type === "table") {
    return {
      width: element.isWeeklyPlanner
        ? Math.max(
            230,
            174 + Math.max(1, (element.rows[0]?.length ?? 1) - 1) * 100
          )
        : 230,
      height: 150
    };
  }

  if (element.type === "diagram") {
    return { width: 260, height: 170 };
  }

  if (element.type === "timeline") {
    return { width: 420, height: 200 };
  }

  if (element.type === "chart") {
    return { width: 300, height: 220 };
  }

  if (element.type === "task-list") {
    return { width: 220, height: 120 };
  }

  if (element.type === "text-card") {
    return { width: 220, height: 130 };
  }

  if (element.type === "media") {
    return element.mediaType === "audio"
      ? { width: 180, height: 56 }
      : { width: 100, height: 70 };
  }

  return { width: 24, height: 24 };
}

export function PageSurface({
  document,
  page,
  zoom,
  horizontalScrollExtent,
  verticalScrollExtent,
  style,
  activeTool,
  interactionMode,
  eraserMode,
  eraserSize,
  autoShapeRecognition,
  onUpdateElement,
  onAddElement,
  onAddElements,
  onEditElement,
  onErase,
  onMoveElement,
  onMoveElements,
  onUpdateElements,
  onDeleteElement,
  onDeleteElements,
  onLinkElements,
  onUnlinkElements,
  onNavigateToElement,
  onOpenRoadmaps,
  navigationRequest
}: PageSurfaceProps) {
  const inkCanvasRef =
    useRef<HTMLCanvasElement>(null);

  const previewCanvasRef =
    useRef<HTMLCanvasElement>(null);

  const previewBoundsRef =
    useRef<CanvasBounds | null>(null);

  const renderedCanvasStateRef = useRef<{
    elements: DocumentElement[];
    originX: number;
    originY: number;
  } | null>(null);

    const {
  targetRef: pageVisibilityRef,
  isNearViewport
} = useNearViewport<HTMLDivElement>(
  "850px 0px"
);

  const activeActionRef =
    useRef<ActiveAction | null>(null);

  const animationFrameRef =
    useRef<number | null>(null);

  const [pageHeight, setPageHeight] =
    useState(DEFAULT_PAGE_HEIGHT);

  const [selectedElementIds, setSelectedElementIds] =
    useState<string[]>([]);
  const [linkPanelOpen, setLinkPanelOpen] =
    useState(false);
  const [linkCodeDraft, setLinkCodeDraft] =
    useState("");
  const [linkMessage, setLinkMessage] =
    useState<string | null>(null);
  const selectedElementId = selectedElementIds[0] ?? null;

  const setSelection = (elementIds: string[]) => {
    setSelectedElementIds(elementIds);
    setEditPanelOpen(false);
    setLinkPanelOpen(false);
    setLinkCodeDraft("");
    setLinkMessage(null);
  };

  const setSelectedElementId = (elementId: string | null) => {
    setSelection(elementId ? [elementId] : []);
  };

  const [resizePreview, setResizePreview] =
    useState<ElementBounds | null>(null);

  const [editPanelOpen, setEditPanelOpen] =
    useState(false);

  const [dragOffset, setDragOffset] =
    useState({ x: 0, y: 0 });

  const handleDocumentPageHeight = useCallback(
    (height: number) => {
      setPageHeight(Math.ceil(height));
    },
    []
  );

  const isPdfPage =
    document.kind === "pdf" &&
    Boolean(document.source) &&
    page.pdfPageIndex !== undefined;
  const isPptxPage =
    document.kind === "pptx" &&
    Boolean(document.source) &&
    page.pptxSlideIndex !== undefined;

    // ----------------------------------------
// EXPANDING CANVAS BOUNDS
// ----------------------------------------

const canvasBounds = useMemo(() => {
  if (isPdfPage) {
    return {
      left: 0,
      top: 0,

      width: PAGE_WIDTH,
      height: pageHeight,

      originX: 0,
      originY: 0
    };
  }

  return calculateInfiniteCanvasBounds(
    PAGE_WIDTH,
    pageHeight,
    horizontalScrollExtent,
    verticalScrollExtent
  );
}, [
  isPdfPage,
  pageHeight,
  horizontalScrollExtent,
  verticalScrollExtent
]);

const surfaceWidth = canvasBounds.width;
const surfaceHeight = canvasBounds.height;

const originX = canvasBounds.originX;
const originY = canvasBounds.originY;

  // ----------------------------------------
  // SELECTED ELEMENT
  // ----------------------------------------

  const selectedElement = useMemo(
    () =>
      page.elements.find(
        (element) =>
          element.id === selectedElementId
      ) ?? null,
    [page.elements, selectedElementId]
  );

  const selectedElements = useMemo(
    () =>
      selectedElementIds
        .map((id) =>
          page.elements.find((element) => element.id === id)
        )
        .filter((element): element is DocumentElement =>
          Boolean(element)
        ),
    [page.elements, selectedElementIds]
  );

  const linkedTargets = useMemo(() => {
    const linkedIds = new Set(
      selectedElement?.linkedElementIds ?? []
    );

    return document.pages.flatMap((targetPage) =>
      targetPage.elements
        .filter((element) => linkedIds.has(element.id))
        .map((element) => ({
          pageId: targetPage.id,
          pageNumber: targetPage.pageNumber,
          element
        }))
    );
  }, [document.pages, selectedElement]);

  const handledNavigationRequestRef =
    useRef<number | null>(null);

  useEffect(() => {
    if (
      !navigationRequest ||
      navigationRequest.pageId !== page.id ||
      handledNavigationRequestRef.current ===
        navigationRequest.requestId ||
      !page.elements.some(
        (element) => element.id === navigationRequest.elementId
      )
    ) {
      return;
    }

    handledNavigationRequestRef.current =
      navigationRequest.requestId;
    setSelectedElementId(navigationRequest.elementId);
    setResizePreview(null);
    setDragOffset({ x: 0, y: 0 });

    const frame = window.requestAnimationFrame(() => {
      const board = Array.from(
        window.document.querySelectorAll<HTMLElement>(
          "[data-page-id]"
        )
      ).find((element) => element.dataset.pageId === page.id);
      const target = Array.from(
        board?.querySelectorAll<HTMLElement>(
          "[data-element-id]"
        ) ?? []
      ).find(
        (element) =>
          element.dataset.elementId === navigationRequest.elementId
      ) ?? Array.from(
        board?.querySelectorAll<HTMLElement>(
          "[data-selected-element-id]"
        ) ?? []
      ).find(
        (element) =>
          element.dataset.selectedElementId ===
          navigationRequest.elementId
      );

      target?.scrollIntoView?.({
        behavior: "smooth",
        block: "center",
        inline: "center"
      });
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [
    navigationRequest,
    page.id,
    page.elements
  ]);

  const handleLinkByCode = () => {
    if (!selectedElement) return;

    const linkCode = linkCodeDraft.trim();

    if (!/^[1-9]\d{9}$/.test(linkCode)) {
      setLinkMessage("کد باید یک عدد ۱۰ رقمی باشد.");
      return;
    }

    let target: {
      pageId: string;
      pageNumber: number;
      element: DocumentElement;
    } | undefined;

    for (const targetPage of document.pages) {
      const element = targetPage.elements.find(
        (item) => item.linkCode === linkCode
      );

      if (element) {
        target = {
          pageId: targetPage.id,
          pageNumber: targetPage.pageNumber,
          element
        };
        break;
      }
    }

    if (!target) {
      setLinkMessage("جزئی با این کد در این نوت پیدا نشد.");
      return;
    }

    if (target.element.id === selectedElement.id) {
      setLinkMessage("نمی‌توان یک جزء را به خودش لینک کرد.");
      return;
    }

    if (selectedElement.locked || target.element.locked) {
      setLinkMessage("برای لینک‌کردن، هر دو جزء باید باز باشند.");
      return;
    }

    if (
      selectedElement.linkedElementIds?.includes(
        target.element.id
      )
    ) {
      setLinkMessage("این دو جزء از قبل به هم لینک هستند.");
      return;
    }

    onLinkElements(selectedElement.id, target.element.id);
    setLinkCodeDraft("");
    setLinkMessage(
      `لینک دوطرفه با جزء صفحهٔ ${target.pageNumber.toLocaleString("fa-IR")} ساخته شد.`
    );
  };

  const selectedBounds = useMemo(
    () => getBoundsForElements(selectedElements),
    [selectedElements]
  );

  // ----------------------------------------
  // CANVAS PREPARATION
  // ----------------------------------------

  const prepareCanvas = useCallback(
  (canvas: HTMLCanvasElement) => {
    const ratio = getCanvasRatio(
      surfaceWidth,
      surfaceHeight
    );

    const expectedWidth = Math.max(
      1,
      Math.round(surfaceWidth * ratio)
    );

    const expectedHeight = Math.max(
      1,
      Math.round(surfaceHeight * ratio)
    );

    if (
      canvas.width !== expectedWidth ||
      canvas.height !== expectedHeight
    ) {
      canvas.width = expectedWidth;
      canvas.height = expectedHeight;
    }

    const context = canvas.getContext("2d");

    if (!context) return null;

    context.setTransform(
      ratio,
      0,
      0,
      ratio,
      0,
      0
    );

    return context;
  },
  [
    surfaceWidth,
    surfaceHeight
  ]
);

  // ----------------------------------------
  // RENDER SAVED ELEMENTS
  // ----------------------------------------

  

const redrawSavedStrokes = useCallback(() => {
  const canvas = inkCanvasRef.current;

  if (!canvas) return;

  const drawableElements = page.elements.filter(
    (element) =>
      !element.hidden &&
      (
        element.type === "stroke" ||
        element.type === "line" ||
        element.type === "shape"
      )
  );

  if (!isNearViewport) {
    renderedCanvasStateRef.current = null;
    if (canvas.width !== 0 || canvas.height !== 0) {
      canvas.width = 0;
      canvas.height = 0;
    }
    return;
  }

  if (drawableElements.length === 0) {
    renderedCanvasStateRef.current = {
      elements: [],
      originX,
      originY
    };
    if (canvas.width !== 0 || canvas.height !== 0) {
      canvas.width = 0;
      canvas.height = 0;
    }
    return;
  }

  const previousWidth = canvas.width;
  const previousHeight = canvas.height;
  const context = prepareCanvas(canvas);

  if (!context) {
    renderedCanvasStateRef.current = null;
    return;
  }

  const elements = [...drawableElements].sort(
    (a, b) => a.zIndex - b.zIndex
  );
  const previousState = renderedCanvasStateRef.current;
  const canvasResized =
    canvas.width !== previousWidth ||
    canvas.height !== previousHeight;
  const canAppend =
    !canvasResized &&
    previousState !== null &&
    previousState.originX === originX &&
    previousState.originY === originY &&
    previousState.elements.length <= elements.length &&
    previousState.elements.every(
      (element, index) => elements[index] === element
    );

  if (!canAppend) {
    context.clearRect(0, 0, surfaceWidth, surfaceHeight);
  }

  context.save();
  context.translate(originX, originY);
  const firstElementIndex = canAppend && previousState
    ? previousState.elements.length
    : 0;
  for (let index = firstElementIndex; index < elements.length; index += 1) {
    drawSavedElement(context, elements[index]);
  }
  context.restore();

  renderedCanvasStateRef.current = {
    elements,
    originX,
    originY
  };
}, [
  page.elements,
  surfaceWidth,
  surfaceHeight,
  originX,
  originY,
  prepareCanvas,
  isNearViewport
]);



  useEffect(() => {
    redrawSavedStrokes();
  }, [redrawSavedStrokes]);

  // ----------------------------------------
  // CLEAR PREVIEW
  // ----------------------------------------

 const clearPreview = useCallback(() => {
  const canvas = previewCanvasRef.current;

  if (!canvas) return;

  const context = prepareCanvas(canvas);
  const bounds = previewBoundsRef.current;

  if (context && bounds) {
    context.clearRect(
      bounds.x,
      bounds.y,
      bounds.width,
      bounds.height
    );
  } else if (context) {
    context.clearRect(0, 0, surfaceWidth, surfaceHeight);
  }

  previewBoundsRef.current = null;
}, [
  surfaceWidth,
  surfaceHeight,
  prepareCanvas
]);

  // ----------------------------------------
  // PREVIEW RENDERING
  // ----------------------------------------

  
const renderActiveAction = useCallback(() => {
  const action = activeActionRef.current;
  const canvas = previewCanvasRef.current;

  if (!action || !canvas) return;

  const context = prepareCanvas(canvas);

  if (!context) return;

  const previousBounds = previewBoundsRef.current;
  const nextBounds = getActionPreviewBounds(
    action,
    originX,
    originY,
    surfaceWidth,
    surfaceHeight
  );
  if (previousBounds) {
    context.clearRect(
      previousBounds.x,
      previousBounds.y,
      previousBounds.width,
      previousBounds.height
    );
  }
  if (nextBounds) {
    context.clearRect(
      nextBounds.x,
      nextBounds.y,
      nextBounds.width,
      nextBounds.height
    );
  } else if (!previousBounds) {
    context.clearRect(0, 0, surfaceWidth, surfaceHeight);
  }
  previewBoundsRef.current = nextBounds;

  context.save();

  // Draw using the original document coordinates.
  context.translate(originX, originY);

  if (action.kind === "stroke") {
    drawStroke(
      context,
      action.points,
      action.style,
      { preview: true }
    );

    context.restore();
    return;
  }

  if (action.kind === "eraser") {
    const point =
      action.points[action.points.length - 1];

    if (point) {
      context.fillStyle =
        "rgba(105, 92, 250, 0.10)";

      context.strokeStyle = "#695CFA";
      context.lineWidth = 1.5;
      context.setLineDash([4, 3]);

      context.beginPath();

      context.arc(
        point.x,
        point.y,
        action.size / 2,
        0,
        Math.PI * 2
      );

      context.fill();
      context.stroke();
    }
  }

  if (action.kind === "selection-area") {
    const left = Math.min(action.startPoint.x, action.lastPoint.x);
    const top = Math.min(action.startPoint.y, action.lastPoint.y);
    const width = Math.abs(action.lastPoint.x - action.startPoint.x);
    const height = Math.abs(action.lastPoint.y - action.startPoint.y);

    context.fillStyle = "rgba(105, 92, 250, 0.08)";
    context.strokeStyle = "#695CFA";
    context.lineWidth = 1.5;
    context.setLineDash([6, 4]);
    context.fillRect(left, top, width, height);
    context.strokeRect(left, top, width, height);
  }

  context.restore();
}, [
  surfaceWidth,
  surfaceHeight,
  originX,
  originY,
  prepareCanvas
]);


  const schedulePreview = useCallback(() => {
    if (animationFrameRef.current !== null) {
      return;
    }

    animationFrameRef.current =
      window.requestAnimationFrame(() => {
        animationFrameRef.current = null;

        renderActiveAction();
      });
  }, [renderActiveAction]);

  useEffect(() => {
    return () => {
      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(
          animationFrameRef.current
        );
      }

      activeActionRef.current = null;
    };
  }, []);

  // ----------------------------------------
  // POINTER DOWN
  // ----------------------------------------

  
const handlePointerDown = (
  event: ReactPointerEvent<HTMLDivElement>
) => {
  const target = event.target;
  const isSelectionResizeHandle =
    target instanceof Element &&
    Boolean(target.closest("[data-selection-resize]"));
  const isSelectionGroupDragHandle =
    target instanceof Element &&
    Boolean(target.closest("[data-selection-group-drag]"));

  if (
    interactionMode !== "ink" &&
    activeTool !== "select" &&
    !isSelectionResizeHandle
  ) {
    return;
  }

  if (
    event.pointerType === "touch" &&
    activeTool !== "select" &&
    !isSelectionResizeHandle
  ) {
    return;
  }

  if (event.button !== 0) return;

  const surface = event.currentTarget;

  const isInteractiveTarget =
    target instanceof Element &&
    Boolean(
      target.closest(
        "input, textarea, select, button, video[controls], audio[controls], [contenteditable='true']"
      )
    );
  const interactiveElementId =
    target instanceof Element
      ? target.closest("[data-element-id]")
          ?.getAttribute("data-element-id")
      : undefined;

  // In selection mode, let actual element controls
  // receive their own interactions.
  if (
    activeTool === "select" &&
    isInteractiveTarget &&
    !isSelectionResizeHandle &&
    !isSelectionGroupDragHandle
  ) {
    if (
      interactiveElementId &&
      page.elements.some(
        (element) => element.id === interactiveElementId
      )
    ) {
      setSelectedElementId(interactiveElementId);
      setResizePreview(null);
      setEditPanelOpen(false);
      setDragOffset({ x: 0, y: 0 });
    }

    return;
  }

  const point = createPoint(
  event.nativeEvent,
  event.currentTarget.getBoundingClientRect(),
  surfaceWidth,
  surfaceHeight,
  originX,
  originY
)

  // --------------------------------------
  // SELECT MODE
  // --------------------------------------

  if (activeTool === "select") {
    if (
      isSelectionResizeHandle &&
      selectedElements.length > 0 &&
      selectedElements.every((element) => !element.locked) &&
      selectedBounds
    ) {
      event.preventDefault();
      event.stopPropagation();
      surface.setPointerCapture(event.pointerId);
      setResizePreview(selectedBounds);
      setEditPanelOpen(false);
      const minimumSize =
        selectedElements.length === 1
          ? getMinimumElementSize(selectedElements[0])
          : selectedElements.reduce(
              (minimum, element) => {
                const elementBounds = getElementBounds(element);
                const elementMinimum = getMinimumElementSize(element);
                return {
                  width: Math.max(
                    minimum.width,
                    (selectedBounds.width * elementMinimum.width) /
                      Math.max(1, elementBounds.width)
                  ),
                  height: Math.max(
                    minimum.height,
                    (selectedBounds.height * elementMinimum.height) /
                      Math.max(1, elementBounds.height)
                  )
                };
              },
              { width: 24, height: 24 }
            );

      activeActionRef.current = {
        kind: "resize",
        pointerId: event.pointerId,
        elementIds: selectedElements.map((element) => element.id),
        startPoint: point,
        lastPoint: point,
        initialBounds: selectedBounds,
        minWidth: minimumSize.width,
        minHeight: minimumSize.height
      };

      return;
    }

    if (
      isSelectionGroupDragHandle &&
      selectedElementIds.length > 1
    ) {
      event.preventDefault();
      event.stopPropagation();
      surface.setPointerCapture(event.pointerId);
      activeActionRef.current = {
        kind: "selection",
        pointerId: event.pointerId,
        elementIds: selectedElementIds,
        startPoint: point,
        lastPoint: point
      };
      return;
    }

    const found = findElementAtPoint(
      page.elements,
      point
    );

    setResizePreview(null);
    setEditPanelOpen(false);
    setDragOffset({
      x: 0,
      y: 0
    });

    if (!found) {
      setSelection([]);
      event.preventDefault();
      event.stopPropagation();
      surface.setPointerCapture(event.pointerId);
      activeActionRef.current = {
        kind: "selection-area",
        pointerId: event.pointerId,
        startPoint: point,
        lastPoint: point
      };
      schedulePreview();
      return;
    }

    setSelectedElementId(found.id);

    // Interactive layers own their drag behavior; canvas-rendered
    // elements like icons and strokes are dragged from the page below them.
    const targetIsInsideContentPlane =
      target instanceof Element &&
      Boolean(target.closest("[data-page-content]"));

    if (targetIsInsideContentPlane) {
      return;
    }

    if (!found || found.locked) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    surface.setPointerCapture(event.pointerId);

    activeActionRef.current = {
      kind: "selection",
      pointerId: event.pointerId,
      elementIds: [found.id],
      startPoint: point,
      lastPoint: point
    };

    return;
  }

  // --------------------------------------
  // DRAW / ERASE ON TOP OF ALL ELEMENTS
  // --------------------------------------

  event.preventDefault();
  event.stopPropagation();

  surface.setPointerCapture(event.pointerId);

  if (activeTool === "eraser") {
    activeActionRef.current = {
      kind: "eraser",
      pointerId: event.pointerId,
      points: [point],
      size: eraserSize,
      mode: eraserMode
    };

    schedulePreview();
    return;
  }

  const strokeStyle: InkStyle = {
    ...style,
    tool: activeTool
  };

  activeActionRef.current = {
    kind: "stroke",
    pointerId: event.pointerId,
    points: [point],
    style: strokeStyle
  };

  setSelectedElementId(null);
  schedulePreview();
};


  // ----------------------------------------
  // POINTER MOVE
  // ----------------------------------------

  const handlePointerMove = (
  event: ReactPointerEvent<HTMLDivElement>
) => {
    const active = activeActionRef.current;

    if (!active) return;

    if (active.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();

    const point =createPoint(
  event.nativeEvent,
  event.currentTarget.getBoundingClientRect(),
  surfaceWidth,
  surfaceHeight,
  originX,
  originY
)

if (active.kind === "selection-area") {
  active.lastPoint = point;
  schedulePreview();
  return;
}

    // --------------------------------------
    // MOVE SELECTED ELEMENT
    // --------------------------------------

    if (active.kind === "selection") {
      active.lastPoint = point;

      setDragOffset({
        x: point.x - active.startPoint.x,
        y: point.y - active.startPoint.y
      });

      return;
    }

    if (active.kind === "resize") {
      active.lastPoint = point;

      setResizePreview(
        getResizedBounds(
          active.initialBounds,
          point.x - active.startPoint.x,
          point.y - active.startPoint.y,
          active.minWidth,
          active.minHeight
        )
      );

      return;
    }

    // --------------------------------------
    // DRAW / ERASE
    // --------------------------------------

    const nativeEvent = event.nativeEvent;

    const coalesced =
      typeof nativeEvent.getCoalescedEvents === "function"
        ? nativeEvent.getCoalescedEvents()
        : [];

    const events =
      coalesced.length > 0
        ? coalesced
        : [nativeEvent];

    const rect = event.currentTarget.getBoundingClientRect();

    for (const pointerEvent of events) {
      addUniquePoint(
        active.points,
        createPoint(
          pointerEvent,
          rect,
          surfaceWidth,
          surfaceHeight,
          originX,
          originY
        )
      );
    }

    schedulePreview();
  };

  // ----------------------------------------
  // POINTER UP
  // ----------------------------------------

 const handlePointerUp = (
  event: ReactPointerEvent<HTMLDivElement>
) => {
  
    const active = activeActionRef.current;

    if (
      !active ||
      active.pointerId !== event.pointerId
    ) {
      return;
    }
    

    event.preventDefault();

    if (active.kind === "selection-area") {
      active.lastPoint = createPoint(
        event.nativeEvent,
        event.currentTarget.getBoundingClientRect(),
        surfaceWidth,
        surfaceHeight,
        originX,
        originY
      );
      activeActionRef.current = null;
      const selectionBounds = {
        x: Math.min(active.startPoint.x, active.lastPoint.x),
        y: Math.min(active.startPoint.y, active.lastPoint.y),
        width: Math.abs(active.lastPoint.x - active.startPoint.x),
        height: Math.abs(active.lastPoint.y - active.startPoint.y)
      };
      setSelection(
        findElementsInsideBounds(page.elements, selectionBounds)
          .filter((element) => !element.locked)
          .map((element) => element.id)
      );
      setDragOffset({ x: 0, y: 0 });

      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      clearPreview();

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Already released.
      }
      return;
    }

    // --------------------------------------
    // FINISH SELECTION / MOVE
    // --------------------------------------

    if (active.kind === "selection") {
      const deltaX =
        active.lastPoint.x -
        active.startPoint.x;

      const deltaY =
        active.lastPoint.y -
        active.startPoint.y;

      activeActionRef.current = null;

      setDragOffset({
        x: 0,
        y: 0
      });

      if (
        Math.hypot(deltaX, deltaY) > 0.5
      ) {
        if (active.elementIds.length === 1) {
          onMoveElement(
            page.id,
            active.elementIds[0],
            deltaX,
            deltaY
          );
        } else {
          onMoveElements(
            page.id,
            active.elementIds,
            deltaX,
            deltaY
          );
        }
      }

      try {
        event.currentTarget.releasePointerCapture(
          event.pointerId
        );
      } catch {
        // Already released.
      }

      return;
    }

    if (active.kind === "resize") {
      const point = createPoint(
        event.nativeEvent,
        event.currentTarget.getBoundingClientRect(),
        surfaceWidth,
        surfaceHeight,
        originX,
        originY
      );
      const nextBounds = getResizedBounds(
        active.initialBounds,
        point.x - active.startPoint.x,
        point.y - active.startPoint.y,
        active.minWidth,
        active.minHeight
      );
      const elements = page.elements.filter((candidate) =>
        active.elementIds.includes(candidate.id)
      );

      activeActionRef.current = null;
      setResizePreview(null);

      if (elements.length > 0) {
        const scaleX =
          nextBounds.width / Math.max(1, active.initialBounds.width);
        const scaleY =
          nextBounds.height / Math.max(1, active.initialBounds.height);
        const resizedElements = elements
          .filter((element) => !element.locked)
          .map((element) => {
            const bounds = getElementBounds(element);
            return resizeElementToBounds(element, {
              x:
                nextBounds.x +
                (bounds.x - active.initialBounds.x) * scaleX,
              y:
                nextBounds.y +
                (bounds.y - active.initialBounds.y) * scaleY,
              width: bounds.width * scaleX,
              height: bounds.height * scaleY
            });
          });

        onUpdateElements(
          page.id,
          resizedElements
        );
      }

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Already released.
      }

      return;
    }

    // --------------------------------------
    // FINAL POINT
    // --------------------------------------

    addUniquePoint(
  active.points,
  createPoint(
    event.nativeEvent,
    event.currentTarget.getBoundingClientRect(),
    surfaceWidth,
    surfaceHeight,
    originX,
    originY
  )
);

    if (active.points.length === 1) {
      active.points.push({
        ...active.points[0],
        x: active.points[0].x + 0.2
      });
    }

    // --------------------------------------
    // CLEAR PREVIEW
    // --------------------------------------

    activeActionRef.current = null;

    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(
        animationFrameRef.current
      );

      animationFrameRef.current = null;
    }

    clearPreview();

    // --------------------------------------
    // ADD STROKE OR RECOGNIZED SHAPE
    // --------------------------------------

    if (active.kind === "stroke") {
      const recognized =
        autoShapeRecognition
          ? recognizeStroke(
              active.points,
              active.style
            )
          : null;

      if (recognized) {
        onAddElement(
          page.id,
          {
            ...recognized,
            zIndex: page.elements.length + 1
          }
        );
      } else {
        const stroke: StrokeElement = {
          id: nanoid(),

          type: "stroke",

          position: {
            x: 0,
            y: 0
          },

         size: {
  width: surfaceWidth,
  height: surfaceHeight
},

          rotation: 0,

          zIndex: page.elements.length + 1,

          points: active.points,

          style: active.style
        };

        onAddElement(
          page.id,
          stroke
        );
      }
    }

    // --------------------------------------
    // ERASE
    // --------------------------------------

    if (active.kind === "eraser") {
      onErase(
        page.id,
        active.points,
        active.size / 2,
        active.mode
      );
    }

    try {
      event.currentTarget.releasePointerCapture(
        event.pointerId
      );
    } catch {
      // Already released.
    }
  };

  // ----------------------------------------
  // POINTER CANCEL
  // ----------------------------------------

  const handlePointerCancel = (
  event: ReactPointerEvent<HTMLDivElement>
) => {
    if (
      activeActionRef.current?.pointerId !==
      event.pointerId
    ) {
      return;
    }

    activeActionRef.current = null;

    setDragOffset({
      x: 0,
      y: 0
    });

    setResizePreview(null);

    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(
        animationFrameRef.current
      );

      animationFrameRef.current = null;
    }

    clearPreview();
  };

  // ----------------------------------------
  // DELETE SELECTED WITH KEYBOARD
  // ----------------------------------------

  useEffect(() => {
    if (
      selectedElementIds.length === 0 ||
      activeTool !== "select"
    ) {
      return;
    }

    const handleKeyDown = (
      event: KeyboardEvent
    ) => {
      if (
        event.key !== "Delete" &&
        event.key !== "Backspace"
      ) {
        return;
      }

      const target = event.target;

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (
          target instanceof HTMLElement &&
          target.isContentEditable
        )
      ) {
        return;
      }

      event.preventDefault();

      onDeleteElements(
        page.id,
        selectedElementIds
      );

      setSelectedElementId(null);
      setEditPanelOpen(false);
      setResizePreview(null);

      setDragOffset({
        x: 0,
        y: 0
      });
    };

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [
    selectedElementIds,
    activeTool,
    page.id,
    onDeleteElements
  ]);

  // ----------------------------------------
  // SELECTION OVERLAY
  // ----------------------------------------

  const updateSelectedDimension = (
    dimension: "width" | "height",
    rawValue: string
  ) => {
    if (!selectedElement || !selectedBounds) return;

    const minimumSize = getMinimumElementSize(selectedElement);
    const minValue =
      dimension === "width"
        ? minimumSize.width
        : minimumSize.height;
    const parsedValue = Number(rawValue);
    if (!Number.isFinite(parsedValue)) return;
    const value = Math.min(5000, Math.max(minValue, parsedValue));

    const nextBounds = {
      ...selectedBounds,
      [dimension]: value
    };

    onUpdateElement(
      page.id,
      selectedElement.id,
      resizeElementToBounds(selectedElement, nextBounds)
    );
  };

  const selectionStyle = useMemo(() => {
    const bounds = resizePreview ?? selectedBounds;

    if (
      activeTool !== "select" ||
      !selectedElement ||
      !bounds
    ) {
      return undefined;
    }

    return {
      left:
        `${(
          (bounds.x + dragOffset.x) /
          PAGE_WIDTH
        ) * 100}%`,

      top:
        `${(
          (bounds.y + dragOffset.y) /
          pageHeight
        ) * 100}%`,

      width:
        `${(
          bounds.width /
          PAGE_WIDTH
        ) * 100}%`,

      height:
        `${(
          bounds.height /
          pageHeight
        ) * 100}%`
    } as CSSProperties;
  }, [
    activeTool,
    selectedElement,
    selectedBounds,
    resizePreview,
    dragOffset,
    pageHeight
  ]);

 
return (
  <section
    className={styles.pageWrapper}
    style={{
      width: `${surfaceWidth}px`
    }}
    data-infinite-page={!isPdfPage ? "true" : undefined}
  >
    <div
      ref={pageVisibilityRef}
      className={styles.canvasBoard}
      data-page-id={page.id}
      data-infinite-canvas={
        !isPdfPage ? "true" : undefined
      }
      data-interaction={interactionMode}
      data-board-width={surfaceWidth}
      data-board-height={surfaceHeight}
      data-origin-x={originX}
      data-origin-y={originY}
      data-base-width={PAGE_WIDTH}
      data-base-height={pageHeight}
      style={{
        width: `${surfaceWidth}px`,
        height: `${surfaceHeight}px`
      }}
      onPointerDownCapture={handlePointerDown}
      onPointerMoveCapture={handlePointerMove}
      onPointerUpCapture={handlePointerUp}
      onPointerCancelCapture={handlePointerCancel}
    >
      <div
        className={styles.pageLabel}
        style={{
          left: 0,
          top: "-26px",
          width: `${surfaceWidth}px`
        }}
      >
        صفحه {page.pageNumber.toLocaleString("fa-IR")}
      </div>

      <div
        className={styles.page}
        data-background={page.background.type}
        data-interaction={interactionMode}
        style={{
          left: 0,
          top: 0,
          width: `${surfaceWidth}px`,
          height: `${surfaceHeight}px`,
          backgroundColor: page.background.color
        }}
      >
      {/* PAGE LINES */}

      <PageLineLayer
        config={page.background.lineStyle}
        marginRight={
          isPdfPage || isPptxPage
            ? 55
            : horizontalScrollExtent + 55
        }
      />
      </div>

      {/* SAVED INK */}

      <canvas
        ref={inkCanvasRef}
        className={styles.inkCanvas}
        aria-hidden="true"
      />

      {/* LIVE INK PREVIEW */}

      <canvas
        ref={previewCanvasRef}
        className={styles.previewCanvas}
        aria-hidden="true"
      />

      {/* ORIGINAL DOCUMENT COORDINATE PLANE */}

      <div
        className={styles.contentPlane}
        data-page-content
        style={{
          left: `${originX}px`,
          top: `${originY}px`,
          width: `${PAGE_WIDTH}px`,
          height: `${pageHeight}px`
        }}
      >
        {/* PDF BACKGROUND */}

        {isPdfPage && document.source && (
          <PdfPageBackground
            documentId={document.id}
            attachmentId={document.source.attachmentId}
            pageIndex={page.pdfPageIndex!}
            logicalWidth={PAGE_WIDTH}
            onHeightChange={handleDocumentPageHeight}
          />
        )}

        {isPptxPage &&
          document.source &&
          page.pptxSlideIndex !== undefined && (
          <PptxPageBackground
            documentId={document.id}
            attachmentId={document.source.attachmentId}
            pageId={page.id}
            slideIndex={page.pptxSlideIndex}
            logicalWidth={PAGE_WIDTH}
            onHeightChange={handleDocumentPageHeight}
            onAddElements={onAddElements}
          />
        )}

        {/* CURVED ROADMAP CONNECTORS */}

        <RoadmapLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          selectedElementId={selectedElementId}
          canEdit={activeTool === "select"}
          onSelect={setSelectedElementId}
          onUpdate={onUpdateElement}
        />

        {/* ICONS */}

        <DocumentIconLayer
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
        />

        {/* TABLES */}

        <DocumentTableLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          zoom={zoom}
          onUpdate={onUpdateElement}
          onMove={onMoveElement}
          onDelete={onDeleteElement}
        />

        {/* TREE DIAGRAMS */}

        <TreeDiagramLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          onUpdate={onUpdateElement}
          onMove={onMoveElement}
          onDelete={onDeleteElement}
        />

        {/* VERTICAL TIMELINES */}

        <TimelineLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          onUpdate={onUpdateElement}
          onMove={onMoveElement}
          onDelete={onDeleteElement}
        />

        {/* DATA CHARTS */}

        <ChartLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          onUpdate={onUpdateElement}
          onMove={onMoveElement}
          onDelete={onDeleteElement}
        />

        {/* AUDIO */}

        <DocumentAudioLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          onMove={onMoveElement}
          onDelete={onDeleteElement}
          onUpdate={onUpdateElement}
        />

        {/* IMAGES AND VIDEOS */}

        <DocumentMediaLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          activeTool={activeTool}
          selectedElementId={selectedElementId}
          onSelect={setSelectedElementId}
          onMove={onMoveElement}
          onResize={(elementId, width, height) =>
            onUpdateElement(page.id, elementId, {
              size: { width, height }
            })
          }
        />

        {/* STANDALONE TASK LISTS */}

        <TaskListLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          activeTool={activeTool}
          onUpdate={onUpdateElement}
          onMove={onMoveElement}
        />

        {/* RICH TEXT CARDS */}

        <TextCardLayer
          pageId={page.id}
          elements={page.elements}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          activeTool={activeTool}
          onUpdate={onUpdateElement}
          onMove={onMoveElement}
          onDelete={onDeleteElement}
        />

        {/* SELECTION BOX */}

        {selectedElements.length > 0 &&
          selectedBounds &&
          selectionStyle && (
            <div
              className={styles.selectionOverlay}
              data-selected-element-id={selectedElementIds[0]}
              style={selectionStyle}
            >
              {selectedElements.length === 1 ? (
                <span className={styles.selectionLabel}>
                  انتخاب‌شده
                </span>
              ) : (
                <button
                  type="button"
                  className={styles.selectionGroupDrag}
                  data-selection-group-drag
                  aria-label="جابه‌جایی گروه انتخاب‌شده"
                  title="برای جابه‌جایی همه موارد انتخاب‌شده بکشید"
                >
                  {selectedElements.length.toLocaleString("fa-IR")} مورد انتخاب‌شده
                </button>
              )}

              {selectedElements.length === 1 && selectedElement && (
                <button
                  type="button"
                  className={styles.selectionEdit}
                  title="بازکردن پنل ویرایش این عنصر"
                  aria-label="ویرایش عنصر انتخاب‌شده"
                  aria-expanded={editPanelOpen}
                  disabled={Boolean(selectedElement.locked)}
                  onPointerDown={(event) =>
                    event.stopPropagation()
                  }
                  onClick={(event) => {
                    event.stopPropagation();
                    if (
                      onEditElement &&
                      [
                        "shape",
                        "table",
                        "chart",
                        "diagram",
                        "timeline",
                        "roadmap",
                        "text-card",
                        "icon"
                      ].includes(selectedElement.type)
                    ) {
                      setEditPanelOpen(false);
                      onEditElement(page.id, selectedElement);
                      return;
                    }

                    const shouldOpen = !editPanelOpen;
                    setEditPanelOpen(shouldOpen);

                    if (shouldOpen) {
                      const board = event.currentTarget.closest(
                        "[data-page-id]"
                      );
                      const elementContainer = Array.from(
                        board?.querySelectorAll<HTMLElement>(
                          "[data-element-id]"
                        ) ?? []
                      ).find(
                        (container) =>
                          container.dataset.elementId ===
                          selectedElement.id
                      );
                      const editor =
                        elementContainer?.querySelector<HTMLElement>(
                          "input:not([type='checkbox']), textarea, [contenteditable='true']"
                        );

                      editor?.focus();
                    }
                  }}
                >
                  <Pencil size={13} />
                  <span>ویرایش</span>
                </button>
              )}

              <button
                type="button"
                className={styles.selectionCopy}
                title="ساخت یک کپی از موارد انتخاب‌شده"
                aria-label="کپی موارد انتخاب‌شده"
                onPointerDown={(event) =>
                  event.stopPropagation()
                }
                onClick={(event) => {
                  event.stopPropagation();
                  const duplicates = duplicateElements(
                    selectedElements,
                    page.elements
                  );
                  onAddElements(page.id, duplicates);
                  setSelection(
                    duplicates.map((element) => element.id)
                  );
                  setResizePreview(null);
                  setDragOffset({ x: 0, y: 0 });
                }}
              >
                <Copy size={13} />
                <span>کپی</span>
              </button>

              {selectedElements.length === 1 &&
                selectedElement &&
                selectedElement.type !== "roadmap" && (
                  <button
                    type="button"
                    className={styles.selectionRoadmap}
                    title="اتصال این جزء به جزء دیگر با نقشه راه"
                    aria-label="ساخت نقشه راه برای جزء انتخاب‌شده"
                    onPointerDown={(event) =>
                      event.stopPropagation()
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      setEditPanelOpen(false);
                      setLinkPanelOpen(false);
                      onOpenRoadmaps(page.id, selectedElement.id);
                    }}
                  >
                    <GitBranch size={13} />
                    <span>نقشه راه</span>
                  </button>
                )}

              {selectedElements.length === 1 && selectedElement && (
                <button
                  type="button"
                  className={styles.selectionLink}
                  title="نمایش و ساخت لینک عددی"
                  aria-label="لینک کردن جزء انتخاب‌شده"
                  aria-expanded={linkPanelOpen}
                  onPointerDown={(event) =>
                    event.stopPropagation()
                  }
                  onClick={(event) => {
                    event.stopPropagation();
                    setEditPanelOpen(false);
                    setLinkCodeDraft("");
                    setLinkMessage(null);
                    setLinkPanelOpen((open) => !open);
                  }}
                >
                  <Link2 size={13} />
                  <span>لینک کردن</span>
                </button>
              )}

              {linkPanelOpen &&
                selectedElements.length === 1 &&
                selectedElement && (
                  <div
                    className={styles.selectionLinkPanel}
                    role="dialog"
                    aria-label="لینک‌های جزء انتخاب‌شده"
                    onPointerDown={(event) =>
                      event.stopPropagation()
                    }
                    onClick={(event) =>
                      event.stopPropagation()
                    }
                  >
                    <div className={styles.selectionLinkHeading}>
                      <strong>کد عددی این جزء</strong>
                      <span dir="ltr">
                        {selectedElement.linkCode ?? "—"}
                      </span>
                      <button
                        type="button"
                        aria-label="بستن پنل لینک‌ها"
                        title="بستن"
                        onClick={() => setLinkPanelOpen(false)}
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <label className={styles.selectionLinkInput}>
                      کد ۱۰ رقمی جزء دیگر
                      <span>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          maxLength={10}
                          value={linkCodeDraft}
                          aria-label="کد عددی جزء مقصد"
                          placeholder="مثلاً 1234567890"
                          dir="ltr"
                          onChange={(event) => {
                            setLinkCodeDraft(
                              normalizeLinkCodeInput(
                                event.currentTarget.value
                              )
                            );
                            setLinkMessage(null);
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleLinkByCode}
                          disabled={
                            linkCodeDraft.length !== 10 ||
                            Boolean(selectedElement.locked)
                          }
                        >
                          اتصال
                        </button>
                      </span>
                    </label>

                    {linkMessage && (
                      <p
                        className={styles.selectionLinkMessage}
                        role="status"
                      >
                        {linkMessage}
                      </p>
                    )}

                    <div className={styles.selectionLinkedTargets}>
                      <strong>
                        اجزای لینک‌شده
                        {" "}
                        ({linkedTargets.length.toLocaleString("fa-IR")})
                      </strong>

                      {linkedTargets.length === 0 ? (
                        <span className={styles.selectionLinkEmpty}>
                          هنوز لینکی برای این جزء ساخته نشده است.
                        </span>
                      ) : (
                        linkedTargets.map((target) => (
                          <div
                            key={target.element.id}
                            className={styles.selectionLinkedTarget}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onNavigateToElement(
                                  target.pageId,
                                  target.element.id
                                )
                              }
                              title="رفتن به جزء لینک‌شده"
                            >
                              <span>
                                صفحهٔ{" "}
                                {target.pageNumber.toLocaleString("fa-IR")}
                                {" · "}
                                {getElementTypeLabel(
                                  target.element.type
                                )}
                              </span>
                              <strong dir="ltr">
                                {target.element.linkCode ?? "—"}
                              </strong>
                            </button>
                            <button
                              type="button"
                              className={styles.selectionUnlink}
                              aria-label={`حذف لینک با کد ${target.element.linkCode ?? ""}`}
                              title="حذف لینک"
                              onClick={() =>
                                onUnlinkElements(
                                  selectedElement.id,
                                  target.element.id
                                )
                              }
                            >
                              <Unlink size={13} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

              {editPanelOpen &&
                selectedElements.length === 1 &&
                selectedElement &&
                selectedElement.type !== "roadmap" &&
                !selectedElement.locked && (
                <div
                  className={styles.selectionEditor}
                  role="group"
                  aria-label="ویرایش اندازه عنصر"
                  onPointerDown={(event) =>
                    event.stopPropagation()
                  }
                  onClick={(event) =>
                    event.stopPropagation()
                  }
                >
                  <label>
                    عرض
                    <input
                      key={`${selectedElement.id}-width-${Math.round(selectedBounds.width)}`}
                      type="number"
                      min={getMinimumElementSize(selectedElement).width}
                      max="5000"
                      defaultValue={Math.round(selectedBounds.width)}
                      onBlur={(event) =>
                        updateSelectedDimension(
                          "width",
                          event.currentTarget.value
                        )
                      }
                    />
                  </label>
                  <label>
                    ارتفاع
                    <input
                      key={`${selectedElement.id}-height-${Math.round(selectedBounds.height)}`}
                      type="number"
                      min={getMinimumElementSize(selectedElement).height}
                      max="5000"
                      defaultValue={Math.round(selectedBounds.height)}
                      onBlur={(event) =>
                        updateSelectedDimension(
                          "height",
                          event.currentTarget.value
                        )
                      }
                    />
                  </label>
                </div>
              )}
              {editPanelOpen &&
                selectedElements.length === 1 &&
                selectedElement?.type === "roadmap" && (
                  <div
                    className={styles.selectionEditor}
                    role="status"
                    onPointerDown={(event) => event.stopPropagation()}
                  >
                    برای تغییر شکل مسیر، دستگیره‌های روی منحنی را بکش.
                  </div>
                )}

              <button
                type="button"
                className={styles.selectionDelete}
                title="حذف عنصر"
                aria-label="حذف عنصر انتخاب‌شده"
                onPointerDown={(event) =>
                  event.stopPropagation()
                }
                onClick={(event) => {
                  event.stopPropagation();

                  onDeleteElements(
                    page.id,
                    selectedElementIds
                  );

                  setSelectedElementId(null);
                  setEditPanelOpen(false);
                  setResizePreview(null);

                  setDragOffset({
                    x: 0,
                    y: 0
                  });
                }}
              >
                <Trash2 size={14} />
              </button>

              {selectedElements.every((element) => !element.locked) &&
                selectedElements.every((element) => element.type !== "roadmap") &&
                (selectedElements.length > 1 ||
                  (selectedElement?.type !== "media" ||
                    (selectedElement.mediaType !== "image" &&
                      selectedElement.mediaType !== "video"))) && (
                  <button
                    type="button"
                    className={styles.selectionResize}
                    data-selection-resize
                    title="برای تغییر اندازه بکش"
                    aria-label="تغییر اندازه عنصر انتخاب‌شده"
                  >
                    <MoveDiagonal size={14} />
                  </button>
                )}
            </div>
          )}
      </div>
    </div>
  </section>
);
}