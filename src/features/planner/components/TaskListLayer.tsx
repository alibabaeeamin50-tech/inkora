import type {
  DocumentElement,
  TaskListElement as TaskListElementModel
} from "../../documents/models/element.types";

import type { EditorTool } from "../../editor/models/ink.types";

import { TaskListCard } from "./TaskListCard";

import styles from "./TaskListLayer.module.css";

interface TaskListLayerProps {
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
}

export function TaskListLayer({
  pageId,
  elements,
  pageWidth,
  pageHeight,
  activeTool,
  onUpdate,
  onMove
}: TaskListLayerProps) {
  const taskLists = elements.filter(
    (element): element is TaskListElementModel =>
      element.type === "task-list" && !element.hidden
  );

  return (
    <div className={styles.layer} aria-label="فهرست‌های تسک">
      {taskLists.map((element) => (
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
          <TaskListCard
            element={element}
            pageId={pageId}
            pageWidth={pageWidth}
            pageHeight={pageHeight}
            activeTool={activeTool}
            onUpdate={onUpdate}
            onMove={onMove}
          />
        </div>
      ))}
    </div>
  );
}
