
import { useRef } from "react";

import type {
  DocumentElement,
  TableElement as TableElementModel
} from "../../documents/models/element.types";

import {
  TableElement
} from "./TableElement";

import styles from "./DocumentTableLayer.module.css";

interface DocumentTableLayerProps {
  pageId: string;

  elements: DocumentElement[];

  pageWidth: number;
  pageHeight: number;
  zoom: number;

  onUpdate: (
    pageId: string,
    elementId: string,
    changes: Partial<DocumentElement>
  ) => void;

  onMove: (
    pageId: string,
    elementId: string,
    deltaX: number,
    deltaY: number
  ) => void;

  onDelete: (
    pageId: string,
    elementId: string
  ) => void;
}

export function DocumentTableLayer({
  pageId,
  elements,
  pageWidth,
  pageHeight,
  zoom,
  onUpdate,
  onMove,
  onDelete
}: DocumentTableLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);

  const visibleTables = elements
    .filter(
      (element): element is TableElementModel =>
        element.type === "table" &&
        !element.hidden
    )
    .sort(
      (a, b) => a.zIndex - b.zIndex
    );

  const getPageRect = () => {
    return (
      layerRef.current?.getBoundingClientRect() ??
      null
    );
  };

  return (
    <div
      ref={layerRef}
      className={styles.layer}
      aria-label="جدول‌های صفحه"
    >
      {visibleTables.map((element) => (
        <div
          key={element.id}
          className={styles.tablePosition}
          data-element-id={element.id}
          style={{
            left: `${
              (element.position.x / pageWidth) * 100
            }%`,

            top: `${
              (element.position.y / pageHeight) * 100
            }%`,

            width: `${
              (element.size.width / pageWidth) * 100
            }%`,

            height: `${
              (element.size.height / pageHeight) * 100
            }%`,

            zIndex: element.zIndex
          }}
        >
          <TableElement
            element={element}
            pageId={pageId}
            pageWidth={pageWidth}
            pageHeight={pageHeight}
            zoom={zoom}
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
