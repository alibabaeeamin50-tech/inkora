
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useEffect,
  type CSSProperties,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type UIEvent,
  type WheelEvent as ReactWheelEvent
} from "react";

import {
  TreeDiagramCreatorDialog
} from "../../tree-diagrams/components/TreeDiagramCreatorDialog";

import {
  TimelineCreatorDialog
} from "../../timelines/components/TimelineCreatorDialog";

import {
  ChartCreatorDialog
} from "../../charts/components/ChartCreatorDialog";

import {
  RoadmapCreatorDialog
} from "../../roadmaps/components/RoadmapCreatorDialog";

import type {
  RoadmapElement
} from "../../roadmaps/models/roadmap.types";

import type {
  DiagramElement
} from "../../documents/models/element.types";

import {
  TableCreatorDialog
} from "../../tables/components/TableCreatorDialog";

import type {
  TableElement as TableElementModel
} from "../../tables/models/table.types";

import type {
  PageLineStyleConfig,
  PageLineApplyScope
} from "../../documents/models/pageLine.types";

import type {
  MediaElement,
  TaskListElement,
  TextCardElement
} from "../../documents/models/element.types";

import type {
  TimelineElement
} from "../../timelines/models/timeline.types";

import type {
  ChartElement
} from "../../charts/models/chart.types";

import {
  saveAudioAttachment
} from "../../audio/services/audioStorageService";

import {
  saveVisualAttachment
} from "../../media/services/mediaStorageService";

import { rasterizePdfPages } from "../../pdf/services/pdfPageRasterizer";

import {
  AudioToolsDialog
} from "../../audio/components/AudioToolsDialog";

import { ArrowDown, ArrowUp, FileText, LoaderCircle, Trash2, X } from "lucide-react";
import { Toaster, toast } from "sonner";

import type {
  InkStyle,
  EditorTool,
  EraserMode,
  InkTool,
  InkPoint
} from "../models/ink.types";

import type {
  EditorPreferences,
  InteractionMode
} from "../models/editorPreferences.types";

import type {
 
  DocumentElement
} from "../../documents/models/element.types";

import type { DocumentPage } from "../../documents/models/document.types";

import { nanoid } from "nanoid";

import type {
  IconElement
} from "../../documents/models/element.types";

import {
  IconPickerDialog,
  type IconPickerSelection
} from "../../icons/components/IconPickerDialog";

import {
  TextCardCreatorDialog
} from "../../text-cards/components/TextCardCreatorDialog";

import {
  ShapeCreatorDialog
} from "../../shapes/components/ShapeCreatorDialog";


import {
  getInkToolPreset
} from "../tools/inkToolPresets";

import {
  useEditorDocument
} from "../hooks/useEditorDocument";

import {
  useEditorPreferences
} from "../hooks/useEditorPreferences";

import {
  saveDocument
} from "../../storage/repositories/documentRepository";

import {
  prepareDocumentArchive
} from "../../documents/services/documentTransferService";

import { EditorHeader } from "./EditorHeader";

import { EditorToolbar } from "./EditorToolbar";

import { PageSurface } from "./PageSurface";

import styles from "./EditorWorkspace.module.css";

function PageThumbnail({ page }: { page: DocumentPage }) {
  return (
    <svg className={styles.pageThumbnail} viewBox="0 0 794 1123" aria-hidden="true">
      <rect width="794" height="1123" fill={page.background.color || "#fff"} />
      {page.pdfPageIndex !== undefined && <g fill="#72758a" opacity=".55"><rect x="90" y="100" width="614" height="9" rx="4" /><rect x="120" y="135" width="554" height="5" rx="2" /><rect x="120" y="155" width="554" height="5" rx="2" /><rect x="120" y="175" width="500" height="5" rx="2" /><text x="397" y="1080" textAnchor="middle" fontSize="25">PDF</text></g>}
      {page.elements.filter((element) => !element.hidden).slice(0, 60).map((element) => {
        const x = element.position.x;
        const y = element.position.y;
        const width = Math.max(12, Math.min(794 - x, element.size.width));
        const height = Math.max(8, Math.min(1123 - y, element.size.height));
        if (element.type === "text") {
          const bars = Math.max(1, Math.min(5, Math.ceil(element.text.length / 28)));
          return <g key={element.id} opacity=".8">{Array.from({ length: bars }, (_, index) => <rect key={index} x={x + width * (index === 0 ? .08 : .2)} y={y + 6 + index * 12} width={width * (index === 0 ? .82 : .68)} height="4" rx="2" fill={element.color} />)}</g>;
        }
        if (element.type === "stroke") return element.points.length > 1 ? <line key={element.id} x1={x + element.points[0].x} y1={y + element.points[0].y} x2={x + element.points[element.points.length - 1].x} y2={y + element.points[element.points.length - 1].y} stroke={element.style.color} strokeWidth={Math.max(3, element.style.width)} /> : null;
        const fill = element.type === "sticky-note" ? element.background : element.type === "shape" ? element.fill : element.type === "media" ? "#9b8cff66" : "#7b849866";
        return <rect key={element.id} x={x} y={y} width={width} height={height} rx="10" fill={fill} stroke={element.type === "shape" ? element.stroke : "#85879c"} strokeWidth="3" opacity=".8" />;
      })}
    </svg>
  );
}

function PageNavigator({ pages, selectedPageId, onSelect, onMove, onDelete, onClose }: {
  pages: DocumentPage[]; selectedPageId: string; onSelect: (id: string) => void;
  onMove: (id: string, index: number) => void; onDelete: (id: string) => void; onClose: () => void;
}) {
  return <aside className={styles.pageNavigator} dir="rtl">
    <header><div><strong>صفحه‌های سند</strong><small>{pages.length.toLocaleString("fa-IR")} صفحه</small></div><button type="button" onClick={onClose} aria-label="بستن نوار صفحات"><X size={17} /></button></header>
    <div className={styles.pageNavigatorList}>{pages.map((page, index) => <article className={page.id === selectedPageId ? styles.pageNavItemActive : styles.pageNavItem} key={page.id}>
      <button type="button" className={styles.pageNavSelect} onClick={() => onSelect(page.id)}><PageThumbnail page={page} /><span><FileText size={13} />صفحهٔ {page.pageNumber.toLocaleString("fa-IR")}</span></button>
      <div className={styles.pageNavActions}><button type="button" disabled={index === 0} onClick={() => onMove(page.id, index - 1)} title="انتقال به بالا" aria-label="انتقال صفحه به بالا"><ArrowUp size={14} /></button><button type="button" disabled={index === pages.length - 1} onClick={() => onMove(page.id, index + 1)} title="انتقال به پایین" aria-label="انتقال صفحه به پایین"><ArrowDown size={14} /></button><button type="button" disabled={pages.length <= 1} onClick={() => onDelete(page.id)} title="حذف صفحه" aria-label="حذف صفحه"><Trash2 size={14} /></button></div>
    </article>)}</div>
  </aside>;
}

interface EditorWorkspaceProps {
  documentId: string;
  onBack: () => void;
}

interface GesturePoint {
  x: number;
  y: number;
}

interface GestureState {
  center: GesturePoint | null;
}

function getGestureCenter(
  points: GesturePoint[]
): GesturePoint {
  return points.reduce(
    (center, point) => ({
      x: center.x + point.x / points.length,
      y: center.y + point.y / points.length
    }),
    { x: 0, y: 0 }
  );
}

function clampZoom(value: number): number {
  return Math.min(
    200,
    Math.max(50, Math.round(value))
  );
}

export function EditorWorkspace({
  documentId,
  onBack
}: EditorWorkspaceProps) {
  const editor = useEditorDocument(documentId);

  const {
    preferences,
    ready: preferencesReady,
    updatePreferences
  } = useEditorPreferences();

  // ----------------------------------------
  // TOOL STATE
  // ----------------------------------------

  const [activeTool, setActiveTool] =
    useState<EditorTool>("ballpoint");

  const [isExporting, setIsExporting] =
    useState(false);

  const [elementNavigationRequest, setElementNavigationRequest] =
    useState<{
      pageId: string;
      elementId: string;
      requestId: number;
    } | null>(null);
  const elementNavigationRequestIdRef = useRef(0);
  const [pageNavigatorOpen, setPageNavigatorOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenControlsOpen, setFullscreenControlsOpen] = useState(false);
  const [selectedNavigatorPageId, setSelectedNavigatorPageId] = useState("");

    const [iconPickerOpen, setIconPickerOpen] =
  useState(false);

  const [tableCreatorOpen, setTableCreatorOpen] =
  useState(false);

  const [weeklyPlannerOpen, setWeeklyPlannerOpen] =
  useState(false);

  const [textCardCreatorOpen, setTextCardCreatorOpen] =
    useState(false);

  const [treeDiagramCreatorOpen, setTreeDiagramCreatorOpen] =
  useState(false);

  const [timelineCreatorOpen, setTimelineCreatorOpen] =
    useState(false);

  const [chartCreatorOpen, setChartCreatorOpen] =
    useState(false);

    const [shapeCreatorOpen, setShapeCreatorOpen] =
      useState(false);

  const [roadmapCreatorOpen, setRoadmapCreatorOpen] =
    useState(false);
  const [roadmapCreatorSelection, setRoadmapCreatorSelection] =
    useState<{ pageId: string; sourceElementId: string } | null>(null);
  const [editingElement, setEditingElement] = useState<{
    pageId: string;
    element: DocumentElement;
  } | null>(null);

  const openRoadmapCreator = (
    pageId?: string,
    sourceElementId?: string
  ) => {
    setRoadmapCreatorSelection(
      pageId && sourceElementId ? { pageId, sourceElementId } : null
    );
    setRoadmapCreatorOpen(true);
  };

  const [width, setWidth] =
    useState(3);

  const [opacity, setOpacity] =
    useState(0.96);

  const [toolsOpen, setToolsOpen] =
    useState(false);

    const [audioOpen, setAudioOpen] =
  useState(false);

  // ----------------------------------------
  // ZOOM
  // ----------------------------------------

  const [zoom, setZoom] =
    useState(100);

  const viewportRef =
    useRef<HTMLElement>(null);

  const visualMediaInputRef =
    useRef<HTMLInputElement>(null);

  const initializedViewportDocumentRef =
    useRef<string | null>(null);

  const previousCanvasViewRef = useRef({
    horizontalExtent: preferences.horizontalScrollExtent,
    verticalExtent: preferences.verticalScrollExtent,
    zoom: 100
  });
  type PageScrollLayout = {
    horizontal: number;
    vertical: number;
    left: number;
    top: number;
    width: number;
    height: number;
  };
  const previousPageScrollLayoutRef = useRef(
    new Map<string, PageScrollLayout>()
  );
  const previousPageScrollDocumentRef = useRef<string | null>(null);

  const activeDocument = editor.document;
  const currentDocumentId = activeDocument?.id;

  useLayoutEffect(() => {
    const viewport = viewportRef.current;

    if (
      !viewport ||
      !currentDocumentId ||
      !preferencesReady
    ) {
      return;
    }

    const pageContent =
      viewport.querySelector<HTMLElement>(
        "[data-page-content]"
      );

    if (!pageContent) return;

    const previous = previousCanvasViewRef.current;
    const firstView =
      initializedViewportDocumentRef.current !==
      currentDocumentId;

    if (firstView) {
      const pageRect = pageContent.getBoundingClientRect();
      const viewportRect = viewport.getBoundingClientRect();

      viewport.scrollLeft +=
        pageRect.left +
        pageRect.width / 2 -
        (viewportRect.left +
          viewport.clientLeft +
          viewport.clientWidth / 2);

      viewport.scrollTop +=
        pageRect.top -
        (viewportRect.top + viewport.clientTop + 32);

      initializedViewportDocumentRef.current =
        currentDocumentId;
    } else {
      const zoomScale = zoom / 100;

      viewport.scrollLeft +=
        (
          preferences.horizontalScrollExtent -
          previous.horizontalExtent
        ) * zoomScale;

      viewport.scrollTop +=
        (
          preferences.verticalScrollExtent -
          previous.verticalExtent
        ) * zoomScale;

      if (zoom !== previous.zoom) {
        const zoomRatio = zoom / previous.zoom;
        const centerX = viewport.clientWidth / 2;
        const centerY = viewport.clientHeight / 2;

        viewport.scrollLeft =
          (viewport.scrollLeft + centerX) *
            zoomRatio -
          centerX;

        viewport.scrollTop =
          (viewport.scrollTop + centerY) *
            zoomRatio -
          centerY;
      }
    }

    previousCanvasViewRef.current = {
      horizontalExtent:
        preferences.horizontalScrollExtent,
      verticalExtent:
        preferences.verticalScrollExtent,
      zoom
    };
  }, [
    currentDocumentId,
    preferencesReady,
    preferences.horizontalScrollExtent,
    preferences.verticalScrollExtent,
    zoom
  ]);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || !activeDocument || !preferencesReady) return;

    if (previousPageScrollDocumentRef.current !== activeDocument.id) {
      previousPageScrollLayoutRef.current.clear();
      previousPageScrollDocumentRef.current = activeDocument.id;
    }

    const previousLayouts = previousPageScrollLayoutRef.current;
    const currentLayouts = new Map<string, PageScrollLayout>();
    let scrollExtentChanged = false;

    for (const page of activeDocument.pages) {
      const horizontal =
        page.scrollExtent?.horizontal ??
        preferences.horizontalScrollExtent;
      const vertical =
        page.scrollExtent?.vertical ??
        preferences.verticalScrollExtent;
      const board = Array.from(
        viewport.querySelectorAll<HTMLElement>("[data-page-id]")
      ).find((element) => element.dataset.pageId === page.id);
      const content =
        board?.querySelector<HTMLElement>("[data-page-content]");
      if (!content) continue;

      const rect = content.getBoundingClientRect();
      currentLayouts.set(page.id, {
        horizontal,
        vertical,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height
      });

      const previous = previousLayouts.get(page.id);
      if (
        previous &&
        (previous.horizontal !== horizontal ||
          previous.vertical !== vertical)
      ) {
        scrollExtentChanged = true;
      }
    }

    if (scrollExtentChanged) {
      const viewportRect = viewport.getBoundingClientRect();
      const visiblePage = activeDocument.pages.find((page) => {
        const previous = previousLayouts.get(page.id);
        return (
          previous &&
          previous.top + previous.height > viewportRect.top &&
          previous.top < viewportRect.bottom &&
          previous.left + previous.width > viewportRect.left &&
          previous.left < viewportRect.right
        );
      });

      if (visiblePage) {
        const previous = previousLayouts.get(visiblePage.id);
        const current = currentLayouts.get(visiblePage.id);
        if (previous && current) {
          viewport.scrollLeft += current.left - previous.left;
          viewport.scrollTop += current.top - previous.top;
        }
      }
    }

    previousPageScrollLayoutRef.current = currentLayouts;
  }, [
    activeDocument,
    preferences.horizontalScrollExtent,
    preferences.verticalScrollExtent,
    preferencesReady
  ]);

  // ----------------------------------------
  // NAVIGATION
  // ----------------------------------------

  const pointersRef = useRef(
    new Map<number, GesturePoint>()
  );

  const gestureRef = useRef<GestureState>({
    center: null
  });

  // ----------------------------------------
  // ACTIVE STYLE
  // ----------------------------------------

  const activePreset = useMemo(
    () =>
      getInkToolPreset(
        activeTool === "eraser" ||
        activeTool === "select"
          ? "ballpoint"
          : activeTool
      ),
    [activeTool]
  );

  const activeStyle = useMemo<InkStyle>(
    () => ({
      ...activePreset.style,
      color: preferences.selectedColor,
      width,
      opacity
    }),
    [
      activePreset,
      preferences.selectedColor,
      width,
      opacity
    ]
  );

  // ----------------------------------------
  // PERSISTED PREFERENCES
  // ----------------------------------------

  const persistPreferences = useCallback(
    (changes: Partial<EditorPreferences>) => {
      void updatePreferences(changes).catch(
        (error) => {
          console.error(
            "Saving editor preferences failed:",
            error
          );
        }
      );
    },
    [updatePreferences]
  );

  // ----------------------------------------
  // COLOR HISTORY
  // ----------------------------------------

  const handleColorChange = useCallback(
    (color: string) => {
      const normalizedColor =
        color.toUpperCase();

      const recentColors = [
        normalizedColor,

        ...preferences.recentColors.filter(
          (item) =>
            item.toUpperCase() !== normalizedColor
        )
      ].slice(0, 10);

      persistPreferences({
        selectedColor: normalizedColor,
        recentColors
      });
    },
    [
      preferences.recentColors,
      persistPreferences
    ]
  );

  // ----------------------------------------
  // TOOL SELECTION
  // ----------------------------------------

  const handleToolChange = (
    tool: EditorTool
  ) => {
    setActiveTool(tool);

    if (
      tool !== "eraser" &&
      tool !== "select"
    ) {
      const preset = getInkToolPreset(
        tool as InkTool
      );

      setWidth(preset.defaultWidth);
      setOpacity(preset.style.opacity);
    }
  };

  // ----------------------------------------
  // ERASER
  // ----------------------------------------

  const handleEraserModeChange = (
    mode: EraserMode
  ) => {
    persistPreferences({
      eraserMode: mode
    });
  };

  const handleEraserSizeChange = (
    size: number
  ) => {
    persistPreferences({
      eraserSize: size
    });
  };

  // ----------------------------------------
  // SHAPE RECOGNITION
  // ----------------------------------------

  const handleShapeRecognitionChange = (
    enabled: boolean
  ) => {
    persistPreferences({
      shapeRecognitionEnabled: enabled
    });
  };

  // ----------------------------------------
  // ZOOM
  // ----------------------------------------

  const updateZoom = useCallback(
    (value: number) => {
      setZoom(clampZoom(value));
    },
    []
  );

  // ----------------------------------------
  // INTERACTION MODE
  // ----------------------------------------

  const setInteractionMode = useCallback(
    (mode: InteractionMode) => {
      pointersRef.current.clear();

      gestureRef.current = {
        center: null
      };

      persistPreferences({
        interactionMode: mode
      });
    },
    [
      persistPreferences
    ]
  );

  // ----------------------------------------
  // VIEWPORT POINTER DOWN
  // ----------------------------------------

  const handleViewportPointerDown = (
    event: ReactPointerEvent<HTMLElement>
  ) => {
    if (
      preferences.interactionMode !== "navigation"
    ) {
      return;
    }

    const isTouch =
      event.pointerType === "touch";

    const isMousePan =
      event.pointerType === "mouse" &&
      event.button === 1;

    if (!isTouch && !isMousePan) return;

    event.preventDefault();

    event.currentTarget.setPointerCapture(
      event.pointerId
    );

    pointersRef.current.set(
      event.pointerId,
      {
        x: event.clientX,
        y: event.clientY
      }
    );

    if (pointersRef.current.size >= 2) {
      gestureRef.current.center = getGestureCenter(
        Array.from(pointersRef.current.values())
      );
    }
  };

  // ----------------------------------------
  // VIEWPORT POINTER MOVE
  // ----------------------------------------

  const handleViewportPointerMove = (
    event: ReactPointerEvent<HTMLElement>
  ) => {
    if (
      preferences.interactionMode !== "navigation"
    ) {
      return;
    }

    const previous = pointersRef.current.get(
      event.pointerId
    );

    if (!previous) return;

    event.preventDefault();

    const current = {
      x: event.clientX,
      y: event.clientY
    };

    pointersRef.current.set(
      event.pointerId,
      current
    );

    const viewport = viewportRef.current;

    if (!viewport) return;

    // Two-finger pan keeps the page at a fixed scale.
    if (pointersRef.current.size >= 2) {
      const points = Array.from(
        pointersRef.current.values()
      );
      const currentCenter = getGestureCenter(points);
      const previousCenter =
        gestureRef.current.center ?? currentCenter;

      viewport.scrollLeft -=
        currentCenter.x - previousCenter.x;

      viewport.scrollTop -=
        currentCenter.y - previousCenter.y;

      gestureRef.current.center = currentCenter;

      return;
    }

    // Single-finger pan.
    viewport.scrollTop -=
      current.y - previous.y;

    viewport.scrollLeft -=
      current.x - previous.x;
  };

  // ----------------------------------------
  // VIEWPORT POINTER UP
  // ----------------------------------------

  const handleViewportPointerUp = (
    event: ReactPointerEvent<HTMLElement>
  ) => {
    pointersRef.current.delete(
      event.pointerId
    );

    gestureRef.current.center =
      pointersRef.current.size >= 2
        ? getGestureCenter(
            Array.from(pointersRef.current.values())
          )
        : null;

    try {
      event.currentTarget.releasePointerCapture(
        event.pointerId
      );
    } catch {
      // Capture already released.
    }
  };

  // ----------------------------------------
  // WHEEL ZOOM
  // ----------------------------------------

  const handleViewportWheel = (
    event: ReactWheelEvent<HTMLElement>
  ) => {
    if (!event.ctrlKey) return;

    event.preventDefault();
  };

  // ----------------------------------------
  // ADD ELEMENT
  // ----------------------------------------

  const handleAddElement = useCallback(
    (
      pageId: string,
      element: DocumentElement
    ) => {
      editor.addElement(
        pageId,
        element
      );
    },
    [editor.addElement]
  );

  // ----------------------------------------
  // ERASE
  // ----------------------------------------

  const handleErase = useCallback(
    (
      pageId: string,
      path: InkPoint[],
      radius: number,
      mode: EraserMode
    ) => {
      editor.eraseFromPage(
        pageId,
        path,
        radius,
        mode
      );
    },
    [editor.eraseFromPage]
  );

  // ----------------------------------------
  // MOVE ELEMENT
  // ----------------------------------------

  const handleMoveElement = useCallback(
    (
      pageId: string,
      elementId: string,
      deltaX: number,
      deltaY: number
    ) => {
      editor.moveElement(
        pageId,
        elementId,
        deltaX,
        deltaY
      );
    },
    [editor.moveElement]
  );

  // ----------------------------------------
  // DELETE ELEMENT
  // ----------------------------------------

  const handleDeleteElement = useCallback(
    (
      pageId: string,
      elementId: string
    ) => {
      editor.deleteElement(
        pageId,
        elementId
      );
    },
    [editor.deleteElement]
  );


  // ----------------------------------------
// UPDATE ELEMENT
// ----------------------------------------

const handleUpdateElement = useCallback(
  (
    pageId: string,
    elementId: string,
    changes: Partial<DocumentElement>
  ) => {
    editor.updateElement(
      pageId,
      elementId,
      changes
    );
  },
  [editor.updateElement]
);

  // ----------------------------------------
  // BACK TO LIBRARY
  // ----------------------------------------

  const handleBack = async () => {
    if (editor.document) {
      try {
        await saveDocument(
          editor.document
        );
      } catch {
        window.alert(
          "ذخیره سند ناموفق بود. لطفاً دوباره تلاش کن."
        );

        return;
      }
    }

    onBack();
  };

  const handleExport = async () => {
    const currentDocument = editor.document;

    if (!currentDocument || isExporting) return;

    setIsExporting(true);

    try {
      const prepared = await prepareDocumentArchive(currentDocument);
      await editor.setCollaboration(prepared.document.collaboration);
      const archive = prepared.archive;
      const safeTitle = currentDocument.title
        .trim()
        .split("")
        .filter((character) => {
          const characterCode = character.charCodeAt(0);

          return (
            characterCode >= 32 &&
            !'<>:"/\\|?*'.includes(character)
          );
        })
        .join("")
        .slice(0, 120)
        .replace(/[. ]+$/g, "");
      const downloadUrl = URL.createObjectURL(archive);
      const downloadLink = window.document.createElement("a");

      downloadLink.href = downloadUrl;
      downloadLink.download = `${safeTitle || "Inkora-note"}.inkora`;
      downloadLink.click();

      window.setTimeout(
        () => URL.revokeObjectURL(downloadUrl),
        1000
      );

      toast.success("فایل قابل‌انتقال نوت آماده شد.");
    } catch (error) {
      console.error("Document export error:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "ساخت فایل قابل‌انتقال ناموفق بود."
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleNavigateToElement = useCallback(
    (pageId: string, elementId: string) => {
      elementNavigationRequestIdRef.current += 1;
      setElementNavigationRequest({
        pageId,
        elementId,
        requestId: elementNavigationRequestIdRef.current
      });
    },
    []
  );



  // ----------------------------------------
  // ADD AUDIO TO DOCUMENT
  // ----------------------------------------

  const handleAddAudio = useCallback(
    async (
      file: File,
      pageId: string,
      durationMs?: number
    ) => {
      const currentDocument = editor.document;

      if (!currentDocument) {
        throw new Error(
          "سند هنوز آماده نیست."
        );
      }

      const targetPage = currentDocument.pages.find(
        (page) => page.id === pageId
      );

      if (!targetPage) {
        throw new Error(
          "صفحه مقصد پیدا نشد."
        );
      }

      // Save audio in IndexedDB.
      const attachment = await saveAudioAttachment(
        currentDocument.id,
        file,
        file.name
      );

      const cardWidth = 430;
      const cardHeight = 132;

      const nextZIndex =
        Math.max(
          0,
          ...targetPage.elements.map(
            (element) => element.zIndex
          )
        ) + 1;

      const audioElement: MediaElement = {
        id: nanoid(),

        type: "media",

        mediaType: "audio",

        attachmentId: attachment.id,

        title: file.name,

        compact: false,

        durationMs,

        position: {
          x: 70,
          y: 150
        },

        size: {
          width: cardWidth,
          height: cardHeight
        },

        rotation: 0,

        zIndex: nextZIndex
      };

      editor.addElement(
        pageId,
        audioElement
      );
    },
    [
      editor.document,
      editor.addElement
    ]
  );


  const documentPagesKey = editor.document?.pages.map((page) => page.id).join("|") ?? "";
  useEffect(() => {
    const pages = editor.document?.pages ?? [];
    if (!pages.some((page) => page.id === selectedNavigatorPageId)) {
      setSelectedNavigatorPageId(pages[0]?.id ?? "");
    }
  }, [editor.document?.id, documentPagesKey, selectedNavigatorPageId]);

  // ----------------------------------------
  // LOADING
  // ----------------------------------------

  if (
    editor.loading ||
    !preferencesReady
  ) {
    return (
      <div className={styles.state}>
        <LoaderCircle
          size={27}
          className={styles.spinner}
        />

        <span>
          در حال آماده‌سازی محیط ویرایشگر...
        </span>
      </div>
    );
  }

  if (
    editor.error ||
    !editor.document
  ) {
    return (
      <div className={styles.state}>
        <h2>بازکردن سند ناموفق بود</h2>

        <p>
          {editor.error ?? "سند موردنظر پیدا نشد."}
        </p>

        <button
          type="button"
          onClick={onBack}
        >
          بازگشت به کتابخانه
        </button>
      </div>
    );
  }

  const document = editor.document;

  const saveCreatorElement = (
    pageId: string,
    element: DocumentElement
  ) => {
    const activeEdit =
      editingElement?.pageId === pageId &&
      editingElement.element.id === element.id
        ? editingElement
        : null;

    if (activeEdit) {
      editor.updateElement(pageId, element.id, element);
      setEditingElement(null);
      return;
    }

    const targetPage = document.pages.find(
      (page) => page.id === pageId
    );
    if (!targetPage) return;

    const zIndex =
      Math.max(0, ...targetPage.elements.map((item) => item.zIndex)) + 1;
    editor.addElement(pageId, { ...element, zIndex });
  };

  const handleOpenElementEditor = (
    pageId: string,
    element: DocumentElement
  ) => {
    setEditingElement({ pageId, element });
    switch (element.type) {
      case "shape":
        setShapeCreatorOpen(true);
        break;
      case "table":
        if (element.isWeeklyPlanner) setWeeklyPlannerOpen(true);
        else setTableCreatorOpen(true);
        break;
      case "diagram":
        setTreeDiagramCreatorOpen(true);
        break;
      case "timeline":
        setTimelineCreatorOpen(true);
        break;
      case "chart":
        setChartCreatorOpen(true);
        break;
      case "roadmap":
        setRoadmapCreatorOpen(true);
        break;
      case "text-card":
        setTextCardCreatorOpen(true);
        break;
      case "icon":
        setIconPickerOpen(true);
        break;
    }
  };


 


  const handleIconSelection = (
  selection: IconPickerSelection
) => {
    const currentEdit =
      editingElement?.element.type === "icon"
        ? editingElement
        : null;
    const targetPage = document.pages.find(
      (page) =>
        page.id === (currentEdit?.pageId ?? document.pages[0]?.id)
    );

  if (!targetPage) return;

    if (currentEdit?.element.type === "icon") {
      editor.updateElement(targetPage.id, currentEdit.element.id, {
        ...currentEdit.element,
        ...selection
      });
      setEditingElement(null);
      setIconPickerOpen(false);
      return;
    }

  const iconSize = 66;

  const icon: IconElement = {
    id: nanoid(),

    type: "icon",

    position: {
      x: (794 - iconSize) / 2,
      y: (1123 - iconSize) / 2
    },

    size: {
      width: iconSize,
      height: iconSize
    },

    rotation: 0,

    zIndex:
      Math.max(
        0,
        ...targetPage.elements.map(
          (element) => element.zIndex
        )
      ) + 1,

    iconName: selection.iconName,
    color: selection.color,
    animation: selection.animation
  };

  editor.addElement(
    targetPage.id,
    icon
  );

  setIconPickerOpen(false);
};

const handleCreateShape = (
  pageId: string,
  shape: Extract<DocumentElement, { type: "shape" }>
) => {
  saveCreatorElement(pageId, shape);
};

// ----------------------------------------
// CREATE TABLE
// ----------------------------------------

const handleCreateTable = (
  pageId: string,
  table: TableElementModel
) => {
  saveCreatorElement(pageId, table);
};

const handleCreateTextCard = (
  pageId: string,
  textCard: TextCardElement
) => {
  saveCreatorElement(pageId, textCard);
};


// ----------------------------------------
// CREATE TREE DIAGRAM
// ----------------------------------------

const handleCreateTreeDiagram = (
  pageId: string,
  diagram: DiagramElement
) => {
  saveCreatorElement(pageId, diagram);
};

const handleCreateTimeline = (
  pageId: string,
  timeline: TimelineElement
) => {
  saveCreatorElement(pageId, timeline);
};

const handleCreateChart = (
  pageId: string,
  chart: ChartElement
) => {
  saveCreatorElement(pageId, chart);
};

const handleCreateRoadmap = (
  pageId: string,
  roadmap: RoadmapElement
) => {
  const currentDocument = editor.document;
  if (!currentDocument) return;

  const targetPage = currentDocument.pages.find(
    (page) => page.id === pageId
  );
  if (
    !targetPage ||
    !targetPage.elements.some(
      (element) => element.id === roadmap.sourceElementId
    ) ||
    !targetPage.elements.some(
      (element) => element.id === roadmap.targetElementId
    )
  ) {
    toast.error("اجزای متصل باید در همان صفحه باشند.");
    return;
  }

  saveCreatorElement(pageId, roadmap);
};

  const getVisiblePage = () => {
    const viewport = viewportRef.current;
    const currentDocument = editor.document;

    if (!viewport || !currentDocument) return null;

    const viewportRect = viewport.getBoundingClientRect();
    const pageNodes = Array.from(
      viewport.querySelectorAll<HTMLElement>("[data-page-id]")
    );

    const nearestPage = pageNodes
      .map((node) => {
        const rect = node.getBoundingClientRect();
        const intersects =
          rect.bottom > viewportRect.top &&
          rect.top < viewportRect.bottom &&
          rect.right > viewportRect.left &&
          rect.left < viewportRect.right;

        return {
          pageId: node.dataset.pageId,
          intersects,
          distance: Math.hypot(
            rect.left + rect.width / 2 -
              (viewportRect.left + viewportRect.width / 2),
            rect.top + rect.height / 2 -
              (viewportRect.top + viewportRect.height / 2)
          )
        };
      })
      .filter((entry) => entry.pageId)
      .sort((first, second) => {
        if (first.intersects !== second.intersects) {
          return first.intersects ? -1 : 1;
        }

        return first.distance - second.distance;
      })[0];

    return (
      currentDocument.pages.find(
        (page) => page.id === nearestPage?.pageId
      ) ?? currentDocument.pages[0] ?? null
    );
  };

  const handleAddTaskList = () => {
    const currentDocument = editor.document;
    const targetPage = getVisiblePage();

    if (!currentDocument || !targetPage) return;

    const taskList: TaskListElement = {
      id: nanoid(),
      type: "task-list",
      position: { x: 100, y: 180 },
      size: { width: 340, height: 230 },
      rotation: 0,
      zIndex:
        Math.max(
          0,
          ...targetPage.elements.map((element) => element.zIndex)
        ) + 1,
      title: "فهرست کارها",
      designId: "soft",
      colorId: "violet-soft",
      tasks: [
        {
          id: nanoid(),
          text: "",
          completed: false
        }
      ]
    };

    editor.addElement(targetPage.id, taskList);
  };

  const handleVisualMediaChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
      const files = Array.from(event.currentTarget.files ?? []);
      event.currentTarget.value = "";

      if (files.length === 0) return;

      const currentDocument = editor.document;
      const targetPage = getVisiblePage();

      if (!currentDocument || !targetPage) {
        window.alert("صفحه مقصد برای افزودن رسانه پیدا نشد.");
        return;
      }

      const failures: string[] = [];

      for (const [index, file] of files.entries()) {
        try {
          const { attachment, mediaType } =
            await saveVisualAttachment(currentDocument.id, file);
          const zIndex =
            Math.max(
              0,
              ...targetPage.elements.map((element) => element.zIndex)
            ) + index + 1;
          const media: MediaElement = {
            id: nanoid(),
            type: "media",
            mediaType,
            attachmentId: attachment.id,
            title: file.name,
            position: {
              x: Math.min(90 + index * 24, 794 - 380),
              y: Math.min(140 + index * 24, 1123 - 280)
            },
            size: { width: 380, height: 280 },
            rotation: 0,
            zIndex
          };

          editor.addElement(targetPage.id, media);
        } catch (error) {
          failures.push(
            `${file.name}: ${
              error instanceof Error
                ? error.message
                : "افزودن فایل ناموفق بود."
            }`
          );
        }
      }

      if (failures.length > 0) {
        window.alert(
          `افزودن برخی فایل‌ها انجام نشد:\n${failures.join("\n")}`
        );
      }
  };

  const handleAppendPdf = async (file: File) => {
    const currentDocument = editor.document;
    if (!currentDocument) return;
    try {
      toast.info("صفحه‌های PDF در حال آماده‌سازی هستند…");
      const pageImages = await rasterizePdfPages(file);
      const appendedPages: DocumentPage[] = [];
      for (const [index, pageFile] of pageImages.entries()) {
        const { attachment } = await saveVisualAttachment(currentDocument.id, pageFile);
        const media: MediaElement = {
          id: nanoid(), type: "media", mediaType: "image", attachmentId: attachment.id,
          title: `${file.name} · صفحه ${index + 1}`,
          position: { x: 0, y: 0 }, size: { width: 794, height: 1123 }, rotation: 0, zIndex: 0, locked: true
        };
        appendedPages.push({
          id: nanoid(), pageNumber: currentDocument.pages.length + index + 1,
          background: { type: "plain", color: "#FFFFFF" }, elements: [media]
        });
      }
      editor.appendPages(appendedPages);
      setSelectedNavigatorPageId(appendedPages[0]?.id ?? "");
      setPageNavigatorOpen(true);
      window.setTimeout(() => {
        const target = Array.from(window.document.querySelectorAll<HTMLElement>("[data-page-id]")).find((item) => item.dataset.pageId === appendedPages[0]?.id);
        target?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
      toast.success(`${appendedPages.length.toLocaleString("fa-IR")} صفحه به انتهای سند افزوده شد.`);
    } catch (error) {
      console.error("Appending PDF pages failed:", error);
      toast.error(error instanceof Error ? error.message : "افزودن PDF ناموفق بود.");
    }
  };

  const selectNavigatorPage = (pageId: string) => {
    setSelectedNavigatorPageId(pageId);
    const target = Array.from(window.document.querySelectorAll<HTMLElement>("[data-page-id]")).find((item) => item.dataset.pageId === pageId);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const deleteNavigatorPage = (pageId: string) => {
    const currentDocument = editor.document;
    if (!currentDocument || currentDocument.pages.length <= 1) return;
    const index = currentDocument.pages.findIndex((page) => page.id === pageId);
    if (!window.confirm(`صفحهٔ ${index + 1} حذف شود؟`)) return;
    const nextPageId = currentDocument.pages[Math.min(index + 1, currentDocument.pages.length - 1)]?.id;
    if (editor.deletePage(pageId)) {
      setSelectedNavigatorPageId(nextPageId === pageId ? currentDocument.pages[index - 1]?.id ?? "" : nextPageId ?? "");
      toast.success("صفحه حذف شد.");
    }
  };

  const syncSelectedPage = (event: UIEvent<HTMLElement>) => {
    const viewportTop = event.currentTarget.getBoundingClientRect().top;
    const pageNodes = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-page-id]"));
    const nearest = pageNodes
      .map((node) => ({ id: node.dataset.pageId ?? "", distance: Math.abs(node.getBoundingClientRect().top - viewportTop) }))
      .filter((item) => item.id)
      .sort((first, second) => first.distance - second.distance)[0];
    if (nearest) setSelectedNavigatorPageId(nearest.id);
  };

  // ----------------------------------------
  // TOOLBAR
  // ----------------------------------------

  const toolbar = (
    <EditorToolbar
      activeTool={activeTool}
      style={activeStyle}

      canUndo={editor.canUndo}
      canRedo={editor.canRedo}

      recentColors={preferences.recentColors}

      position={preferences.toolbarPosition}
      size={preferences.toolbarSize}

      toolsOpen={toolsOpen}

      eraserMode={preferences.eraserMode}
      eraserSize={preferences.eraserSize}

      shapeRecognitionEnabled={
        preferences.shapeRecognitionEnabled
      }

      onToggleOpen={() =>
        setToolsOpen((value) => !value)
      }

      audioOpen={audioOpen}

onToggleAudio={() =>
  setAudioOpen((value) => !value)
}

      onOpenIcons={() => setIconPickerOpen(true)}

      onOpenTables={() => setTableCreatorOpen(true)}
      onOpenWeeklyPlanner={() => setWeeklyPlannerOpen(true)}
      onOpenTextCards={() => setTextCardCreatorOpen(true)}

      onOpenTreeDiagrams={() =>
  setTreeDiagramCreatorOpen(true)
}
      onOpenTimelines={() => setTimelineCreatorOpen(true)}
      onOpenCharts={() => setChartCreatorOpen(true)}
      onOpenRoadmaps={openRoadmapCreator}
      onOpenShapes={() => setShapeCreatorOpen(true)}

      onOpenMedia={() => visualMediaInputRef.current?.click()}
      onAddTaskList={handleAddTaskList}

      onToolChange={handleToolChange}

      onColorChange={handleColorChange}

      onWidthChange={setWidth}
      onOpacityChange={setOpacity}

      onEraserModeChange={handleEraserModeChange}

      onEraserSizeChange={handleEraserSizeChange}

      onShapeRecognitionChange={
        handleShapeRecognitionChange
      }

      onUndo={editor.undo}
      onRedo={editor.redo}
    />
  );

  // ----------------------------------------
  // RENDER
  // ----------------------------------------

  return (
  <>
  <Toaster
    position="top-center"
    dir="rtl"
    richColors
  />
  <div
    className={styles.workspace}
    data-interaction={preferences.interactionMode}
    data-toolbar-position={preferences.toolbarPosition}
    data-fullscreen={fullscreen ? "true" : undefined}
  >
    <div className={fullscreen ? styles.fullscreenDock : undefined} onMouseEnter={() => fullscreen && setFullscreenControlsOpen(true)} onMouseLeave={() => fullscreen && setFullscreenControlsOpen(false)}>
      {fullscreen && <button type="button" className={styles.fullscreenHandle} onClick={() => setFullscreenControlsOpen((open) => !open)} aria-expanded={fullscreenControlsOpen} aria-label="????? ????????? ????????">INKORA <span>?</span></button>}
      <div className={fullscreen ? (fullscreenControlsOpen ? styles.fullscreenControlsOpen : styles.fullscreenControlsClosed) : undefined}>
    <EditorHeader
      title={document.title}
      kind={document.kind}
      saveStatus={editor.saveStatus}
      isExporting={isExporting}
      canUndo={editor.canUndo}
      canRedo={editor.canRedo}
      zoom={zoom}
      horizontalScrollExtent={
        preferences.horizontalScrollExtent
      }
      verticalScrollExtent={
        preferences.verticalScrollExtent
      }
      toolbarPosition={preferences.toolbarPosition}
      toolbarSize={preferences.toolbarSize}
      interactionMode={preferences.interactionMode}
      onBack={() => void handleBack()}
      onExport={() => void handleExport()}
      onUndo={editor.undo}
      onRedo={editor.redo}
      onAddPage={editor.addPage}
      pageNavigatorOpen={pageNavigatorOpen}
      onTogglePageNavigator={() => setPageNavigatorOpen((open) => !open)}
      onAppendPdf={(file) => void handleAppendPdf(file)}
      fullscreen={fullscreen}
      onToggleFullscreen={() => setFullscreen((value) => !value)}
      onZoomChange={updateZoom}
      onScrollExtentChange={(
        horizontal,
        vertical,
        scope,
        pageId
      ) => {
        const scrollExtent = { horizontal, vertical };
        if (scope === "all") {
          editor.updateAllPageScrollExtents(scrollExtent);
        } else if (pageId) {
          editor.updatePageScrollExtent(pageId, scrollExtent);
        }
      }}
      onToolbarPositionChange={(value) =>
        persistPreferences({ toolbarPosition: value })
      }
      pages={document.pages}

onApplyBackground={(background, scope, pageId) => {
  if (scope === "all") {
    editor.updateAllPageBackgrounds(background);
  } else {
    editor.updatePageBackground(
      pageId,
      background
    );
  }
}}

onApplyLineStyle={(
  config: PageLineStyleConfig,
  scope: PageLineApplyScope,
  pageId: string
) => {
  if (scope === "all") {
    document.pages.forEach((page) => {
      editor.updatePageBackground(
        page.id,
        {
          ...page.background,
          lineStyle: config
        }
      );
    });

    return;
  }

  const targetPage = document.pages.find(
    (page) => page.id === pageId
  );

  if (!targetPage) return;

  editor.updatePageBackground(
    pageId,
    {
      ...targetPage.background,
      lineStyle: config
    }
  );
}}
      onToolbarSizeChange={(value) =>
        persistPreferences({ toolbarSize: value })
      }
      onInteractionModeChange={setInteractionMode}
    />
      </div>
    </div>
    {pageNavigatorOpen && document && <PageNavigator pages={document.pages} selectedPageId={selectedNavigatorPageId} onSelect={selectNavigatorPage} onMove={editor.movePage} onDelete={deleteNavigatorPage} onClose={() => setPageNavigatorOpen(false)} />}

    <div className={styles.editorBody}>
      {preferences.toolbarPosition === "side" && toolbar}

      <div className={styles.canvasArea}>

<AudioToolsDialog
  open={audioOpen}
  onOpen={() => setAudioOpen(true)}
  onClose={() => setAudioOpen(false)}
  pages={document.pages}
  onAddAudio={handleAddAudio}
/>

<input
  ref={visualMediaInputRef}
  className={styles.hiddenFileInput}
  type="file"
  accept="image/*,video/*"
  multiple
  onChange={(event) => void handleVisualMediaChange(event)}
/>

        {preferences.toolbarPosition === "top" && toolbar}

        <main
          ref={viewportRef}
          className={styles.canvasViewport}
          data-canvas-viewport
          data-mode={preferences.interactionMode}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerCancel={handleViewportPointerUp}
          onWheel={handleViewportWheel}
          onScroll={syncSelectedPage}
        >
          <div
            className={styles.pages}
            style={{
              "--editor-zoom": zoom / 100
            } as CSSProperties}
          >
            {document.pages.map((page) => (
              <PageSurface
                key={page.id}
                document={document}
                page={page}
                zoom={zoom / 100}
                horizontalScrollExtent={
                  page.scrollExtent?.horizontal ??
                  preferences.horizontalScrollExtent
                }
                verticalScrollExtent={
                  page.scrollExtent?.vertical ??
                  preferences.verticalScrollExtent
                }
                style={activeStyle}
                activeTool={activeTool}
                interactionMode={preferences.interactionMode}
                eraserMode={preferences.eraserMode}
                eraserSize={preferences.eraserSize}
                autoShapeRecognition={
                  preferences.shapeRecognitionEnabled
                }
                onAddElement={handleAddElement}
                onAddElements={editor.addElements}
                onErase={handleErase}
                onUpdateElement={handleUpdateElement}
                onMoveElement={handleMoveElement}
                onMoveElements={editor.moveElements}
                onUpdateElements={editor.updateElements}
                onDeleteElement={handleDeleteElement}
                onDeleteElements={editor.deleteElements}
                onEditElement={handleOpenElementEditor}
                onLinkElements={editor.linkElements}
                onUnlinkElements={editor.unlinkElements}
                onNavigateToElement={handleNavigateToElement}
                onOpenRoadmaps={openRoadmapCreator}
                navigationRequest={elementNavigationRequest}
              />
            ))}

            <button
              type="button"
              className={styles.addPageButton}
              onClick={editor.addPage}
            >
              <span>+</span>
              افزودن صفحه جدید
            </button>
          </div>
        </main>
      </div>
    </div>

    {/* ICON PICKER - OUTSIDE EDITOR BODY */}

    {iconPickerOpen && (
      <IconPickerDialog
        initialSelection={
          editingElement?.element.type === "icon"
            ? {
                iconName: editingElement.element.iconName,
                color: editingElement.element.color,
                animation: editingElement.element.animation ?? "none"
              }
            : undefined
        }
        onClose={() => {
          setIconPickerOpen(false);
          setEditingElement(null);
        }}
        onSelect={handleIconSelection}
      />
    )}
    {tableCreatorOpen && (
  <TableCreatorDialog
    pages={document.pages}
    initialPageId={editingElement?.pageId}
    initialElement={
      editingElement?.element.type === "table"
        ? editingElement.element
        : undefined
    }
    onClose={() => {
      setTableCreatorOpen(false);
      setEditingElement(null);
    }}
    onCreate={handleCreateTable}
  />

  
)}
{weeklyPlannerOpen && (
  <TableCreatorDialog
    mode="weekly"
    pages={document.pages}
    initialPageId={editingElement?.pageId}
    initialElement={
      editingElement?.element.type === "table"
        ? editingElement.element
        : undefined
    }
    onClose={() => {
      setWeeklyPlannerOpen(false);
      setEditingElement(null);
    }}
    onCreate={handleCreateTable}
  />
)}
{treeDiagramCreatorOpen && (
  <TreeDiagramCreatorDialog
    pages={document.pages}
    initialPageId={editingElement?.pageId}
    initialElement={
      editingElement?.element.type === "diagram"
        ? editingElement.element
        : undefined
    }
    onClose={() => {
      setTreeDiagramCreatorOpen(false)
      setEditingElement(null);
    }}
    onCreate={handleCreateTreeDiagram}
  />
)}
{timelineCreatorOpen && (
  <TimelineCreatorDialog
    pages={document.pages}
    initialPageId={editingElement?.pageId}
    initialElement={
      editingElement?.element.type === "timeline"
        ? editingElement.element
        : undefined
    }
    onClose={() => {
      setTimelineCreatorOpen(false);
      setEditingElement(null);
    }}
    onCreate={handleCreateTimeline}
  />
)}
{chartCreatorOpen && (
  <ChartCreatorDialog
    pages={document.pages}
    initialPageId={editingElement?.pageId}
    initialElement={
      editingElement?.element.type === "chart"
        ? editingElement.element
        : undefined
    }
    onClose={() => {
      setChartCreatorOpen(false);
      setEditingElement(null);
    }}
    onCreate={handleCreateChart}
  />
)}
{shapeCreatorOpen && (
  <ShapeCreatorDialog
    pages={document.pages}
    initialPageId={editingElement?.pageId}
    initialElement={
      editingElement?.element.type === "shape"
        ? editingElement.element
        : undefined
    }
    onClose={() => {
      setShapeCreatorOpen(false);
      setEditingElement(null);
    }}
    onCreate={handleCreateShape}
  />
)}
{roadmapCreatorOpen && (
  <RoadmapCreatorDialog
    pages={document.pages}
    initialPageId={
      editingElement?.pageId ?? roadmapCreatorSelection?.pageId
    }
    initialSourceElementId={roadmapCreatorSelection?.sourceElementId}
    initialElement={
      editingElement?.element.type === "roadmap"
        ? editingElement.element
        : undefined
    }
    onClose={() => {
      setRoadmapCreatorOpen(false);
      setRoadmapCreatorSelection(null);
      setEditingElement(null);
    }}
    onCreate={handleCreateRoadmap}
  />
)}
{textCardCreatorOpen && (
  <TextCardCreatorDialog
    pages={document.pages}
    initialPageId={editingElement?.pageId}
    initialElement={
      editingElement?.element.type === "text-card"
        ? editingElement.element
        : undefined
    }
    onClose={() => {
      setTextCardCreatorOpen(false);
      setEditingElement(null);
    }}
    onCreate={handleCreateTextCard}
  />
)}
  </div>
</>
);
}
