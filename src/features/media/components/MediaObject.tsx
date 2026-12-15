import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";

import { GripVertical, MoveDiagonal } from "lucide-react";

import type {
  MediaElement as MediaElementModel
} from "../../documents/models/element.types";

import type { EditorTool } from "../../editor/models/ink.types";

import {
  getVisualAttachment
} from "../services/mediaStorageService";

import styles from "./DocumentMediaLayer.module.css";

interface MediaObjectProps {
  element: MediaElementModel;
  pageId: string;
  pageWidth: number;
  pageHeight: number;
  activeTool: EditorTool;
  selected: boolean;
  getPageRect: () => DOMRect | null;
  onSelect: () => void;
  onMove: (
    pageId: string,
    elementId: string,
    deltaX: number,
    deltaY: number
  ) => void;
  onResize: (
    elementId: string,
    width: number,
    height: number
  ) => void;
}

interface DragState {
  kind: "move" | "resize";
  pointerId: number;
  startX: number;
  startY: number;
  pageRect: DOMRect;
  startWidth: number;
  startHeight: number;
}

export function MediaObject({
  element,
  pageId,
  pageWidth,
  pageHeight,
  activeTool,
  selected,
  getPageRect,
  onSelect,
  onMove,
  onResize
}: MediaObjectProps) {
  const dragRef = useRef<DragState | null>(null);

  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [resizePreview, setResizePreview] = useState<{
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    async function loadMedia() {
      setLoadError(null);
      setMediaUrl(null);

      try {
        const attachment = await getVisualAttachment(
          element.attachmentId
        );

        if (!attachment) {
          throw new Error("فایل رسانه‌ای در حافظه دستگاه پیدا نشد.");
        }

        objectUrl = URL.createObjectURL(attachment.blob);

        if (active) {
          setMediaUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (error) {
        console.error("Loading visual attachment failed:", error);

        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "بارگذاری فایل رسانه‌ای ناموفق بود."
          );
        }
      }
    }

    void loadMedia();

    return () => {
      active = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [element.attachmentId]);

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (activeTool !== "select") return;

    onSelect();
    if (element.locked) return;

    const target = event.target;
    const onDragHandle =
      target instanceof Element &&
      Boolean(target.closest("[data-media-drag]"));
    const onResizeHandle =
      target instanceof Element &&
      Boolean(target.closest("[data-media-resize]"));
    const onVideo =
      target instanceof Element &&
      Boolean(target.closest("video[controls]"));

    if (onVideo && !onDragHandle) return;
    if (
      event.pointerType === "touch" &&
      !onDragHandle &&
      !onResizeHandle
    ) {
      return;
    }

    if (
      event.pointerType === "mouse" &&
      event.button !== 0
    ) {
      return;
    }

    const pageRect = getPageRect();
    if (!pageRect) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);

    dragRef.current = {
      kind: onResizeHandle ? "resize" : "move",
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pageRect,
      startWidth: element.size.width,
      startHeight: element.size.height
    };
  };

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) return;

    event.preventDefault();

    if (drag.kind === "resize") {
      const width =
        drag.startWidth +
        ((event.clientX - drag.startX) / drag.pageRect.width) *
          pageWidth;
      const height =
        drag.startHeight +
        ((event.clientY - drag.startY) / drag.pageRect.height) *
          pageHeight;

      setResizePreview({
        width: Math.max(100, width),
        height: Math.max(70, height)
      });
    } else {
      setDragOffset({
        x: event.clientX - drag.startX,
        y: event.clientY - drag.startY
      });
    }
  };

  const handlePointerEnd = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) return;

    dragRef.current = null;
    setDragOffset({ x: 0, y: 0 });

    if (drag.kind === "resize") {
      const width =
        drag.startWidth +
        ((event.clientX - drag.startX) / drag.pageRect.width) *
          pageWidth;
      const height =
        drag.startHeight +
        ((event.clientY - drag.startY) / drag.pageRect.height) *
          pageHeight;

      setResizePreview(null);
      onResize(
        element.id,
        Math.max(100, width),
        Math.max(70, height)
      );
    } else {
      const deltaX =
        ((event.clientX - drag.startX) / drag.pageRect.width) *
        pageWidth;
      const deltaY =
        ((event.clientY - drag.startY) / drag.pageRect.height) *
        pageHeight;

      if (Math.hypot(deltaX, deltaY) > 0.5) {
        onMove(pageId, element.id, deltaX, deltaY);
      }
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const positionStyle: CSSProperties = {
    left: `${(element.position.x / pageWidth) * 100}%`,
    top: `${(element.position.y / pageHeight) * 100}%`,
    width: `${(element.size.width / pageWidth) * 100}%`,
    height: `${(element.size.height / pageHeight) * 100}%`,
    zIndex: element.zIndex,
    transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
    ...(resizePreview
      ? {
          width: `${(resizePreview.width / pageWidth) * 100}%`,
          height: `${(resizePreview.height / pageHeight) * 100}%`
        }
      : {})
  };

  const content = mediaUrl
    ? element.mediaType === "image"
      ? (
          <img
            className={styles.mediaContent}
            src={mediaUrl}
            alt={element.title ?? "تصویر یادداشت"}
            draggable={false}
          />
        )
      : (
          <video
            className={styles.mediaContent}
            src={mediaUrl}
            controls
            preload="metadata"
            aria-label={element.title ?? "ویدئوی یادداشت"}
          />
        )
    : (
        <div className={styles.mediaMessage} role="status">
          {loadError ?? "در حال بارگذاری رسانه..."}
        </div>
      );

  return (
    <div
      className={`${styles.mediaObject} ${
        selected ? styles.mediaSelected : ""
      }`}
      data-element-id={element.id}
      style={positionStyle}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      {selected &&
        activeTool === "select" &&
        !element.locked && (
        <>
          <button
            type="button"
            className={styles.dragHandle}
            data-media-drag
            aria-label="جابه‌جایی رسانه"
            title="برای جابه‌جایی بکش"
          >
            <GripVertical size={16} />
            <span>{element.title ?? "رسانه"}</span>
          </button>
          <button
            type="button"
            className={styles.resizeHandle}
            data-media-resize
            aria-label="تغییر اندازه رسانه"
            title="برای تغییر اندازه بکش"
          >
            <MoveDiagonal size={14} />
          </button>
        </>
      )}

      {content}
    </div>
  );
}
