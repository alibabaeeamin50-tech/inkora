
import { useRef } from "react";

import type {
  DocumentElement,
  DiagramElement as DiagramModel
} from "../../documents/models/element.types";

import {
  TreeDiagramElement
} from "./TreeDiagramElement";

import styles from "./TreeDiagramLayer.module.css";

interface TreeDiagramLayerProps {
  pageId: string;

  elements: DocumentElement[];

  pageWidth: number;
  pageHeight: number;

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

export function TreeDiagramLayer({
  pageId,
  elements,
  pageWidth,
  pageHeight,
  onUpdate,
  onMove,
  onDelete
}: TreeDiagramLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);

  const diagrams = elements
    .filter(
      (element): element is DiagramModel =>
        element.type === "diagram" &&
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
      aria-label="نمودارهای درختی صفحه"
    >
      {diagrams.map((element) => (
        <div
          key={element.id}
          className={styles.diagramPosition}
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
          <TreeDiagramElement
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
