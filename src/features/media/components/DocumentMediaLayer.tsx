import { useRef } from "react";

import type {
  DocumentElement,
  MediaElement
} from "../../documents/models/element.types";

import type { EditorTool } from "../../editor/models/ink.types";

import { MediaObject } from "./MediaObject";

import styles from "./DocumentMediaLayer.module.css";

interface DocumentMediaLayerProps {
  pageId: string;
  elements: DocumentElement[];
  pageWidth: number;
  pageHeight: number;
  activeTool: EditorTool;
  selectedElementId: string | null;
  onSelect: (elementId: string) => void;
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

export function DocumentMediaLayer({
  pageId,
  elements,
  pageWidth,
  pageHeight,
  activeTool,
  selectedElementId,
  onSelect,
  onMove,
  onResize
}: DocumentMediaLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);

  const mediaElements = elements
    .filter(
      (element): element is MediaElement =>
        element.type === "media" &&
        (element.mediaType === "image" ||
          element.mediaType === "video") &&
        !element.hidden
    )
    .sort((first, second) => first.zIndex - second.zIndex);

  return (
    <div
      ref={layerRef}
      className={styles.layer}
      aria-label="تصاویر و ویدئوهای صفحه"
    >
      {mediaElements.map((element) => (
        <MediaObject
          key={element.id}
          element={element}
          pageId={pageId}
          pageWidth={pageWidth}
          pageHeight={pageHeight}
          activeTool={activeTool}
          selected={selectedElementId === element.id}
          getPageRect={() =>
            layerRef.current?.getBoundingClientRect() ?? null
          }
          onSelect={() => onSelect(element.id)}
          onMove={onMove}
          onResize={onResize}
        />
      ))}
    </div>
  );
}
