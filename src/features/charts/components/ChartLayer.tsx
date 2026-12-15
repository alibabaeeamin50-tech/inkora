import { useRef } from "react";

import type { DocumentElement } from "../../documents/models/element.types";
import type { ChartElement as ChartModel } from "../models/chart.types";
import { ChartCanvasElement } from "./ChartCanvasElement";
import styles from "./ChartLayer.module.css";

interface ChartLayerProps {
  pageId: string;
  elements: DocumentElement[];
  pageWidth: number;
  pageHeight: number;
  onUpdate: (pageId: string, elementId: string, changes: Partial<DocumentElement>) => void;
  onMove: (pageId: string, elementId: string, deltaX: number, deltaY: number) => void;
  onDelete: (pageId: string, elementId: string) => void;
}

export function ChartLayer({
  pageId,
  elements,
  pageWidth,
  pageHeight,
  onUpdate,
  onMove,
  onDelete
}: ChartLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const charts = elements
    .filter((element): element is ChartModel => element.type === "chart" && !element.hidden)
    .sort((a, b) => a.zIndex - b.zIndex);
  const getPageRect = () => layerRef.current?.getBoundingClientRect() ?? null;

  return (
    <div ref={layerRef} className={styles.layer} aria-label="نمودارهای صفحه">
      {charts.map((element) => (
        <div
          key={element.id}
          className={styles.position}
          data-element-id={element.id}
          style={{
            left: `${(element.position.x / pageWidth) * 100}%`,
            top: `${(element.position.y / pageHeight) * 100}%`,
            width: `${(element.size.width / pageWidth) * 100}%`,
            height: `${(element.size.height / pageHeight) * 100}%`,
            zIndex: element.zIndex
          }}
        >
          <ChartCanvasElement
            element={element}
            pageId={pageId}
            pageWidth={pageWidth}
            pageHeight={pageHeight}
            getPageRect={getPageRect}
            onUpdate={onUpdate}
            onMove={onMove}
            onDelete={onDelete}
          />
        </div>
      ))}
    </div>
  );
}
