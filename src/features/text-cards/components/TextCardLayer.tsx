import type {
  DocumentElement,
  TextCardElement as TextCardElementModel
} from "../../documents/models/element.types";

import type {
  EditorTool
} from "../../editor/models/ink.types";

import { TextCard } from "./TextCard";

import styles from "./TextCardLayer.module.css";

interface TextCardLayerProps {
  pageId: string;
  elements: DocumentElement[];
  pageWidth: number;
  pageHeight: number;
  activeTool: EditorTool;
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

export function TextCardLayer({
  pageId,
  elements,
  pageWidth,
  pageHeight,
  activeTool,
  onUpdate,
  onMove,
  onDelete
}: TextCardLayerProps) {
  const textCards = elements
    .filter(
      (element): element is TextCardElementModel =>
        element.type === "text-card" && !element.hidden
    )
    .sort((first, second) => first.zIndex - second.zIndex);

  return (
    <div className={styles.layer} aria-label="کادرهای متنی">
      {textCards.map((element) => (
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
          <TextCard
            element={element}
            pageId={pageId}
            pageWidth={pageWidth}
            pageHeight={pageHeight}
            activeTool={activeTool}
            onUpdate={onUpdate}
            onMove={onMove}
            onDelete={onDelete}
          />
        </div>
      ))}
    </div>
  );
}
