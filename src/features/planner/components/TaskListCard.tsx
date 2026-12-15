import {
  useState,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";

import {
  GripVertical,
  Plus,
  Palette,
  Trash2
} from "lucide-react";

import { nanoid } from "nanoid";

import type {
  TaskListElement
} from "../../documents/models/element.types";

import type { EditorTool } from "../../editor/models/ink.types";

import {
  TASK_LIST_COLORS,
  TASK_LIST_DESIGNS,
  getTaskListTheme
} from "../constants/taskListStyles";

import styles from "./TaskListCard.module.css";

interface TaskListCardProps {
  element: TaskListElement;
  pageId: string;
  pageWidth: number;
  pageHeight: number;
  activeTool: EditorTool;
  onUpdate: (
    pageId: string,
    elementId: string,
    changes: Partial<TaskListElement>
  ) => void;
  onMove: (
    pageId: string,
    elementId: string,
    deltaX: number,
    deltaY: number
  ) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  pageRect: DOMRect;
}

type TaskListCardStyle = CSSProperties & {
  "--task-surface": string;
  "--task-border": string;
  "--task-accent": string;
  "--task-foreground": string;
  "--task-muted-surface": string;
};

export function TaskListCard({
  element,
  pageId,
  pageWidth,
  pageHeight,
  activeTool,
  onUpdate,
  onMove
}: TaskListCardProps) {
  const dragRef = useRef<DragState | null>(null);
  const [styleOpen, setStyleOpen] = useState(false);
  const designId = element.designId ?? "soft";
  const colorId = element.colorId ?? "violet-soft";
  const theme = getTaskListTheme(colorId);
  const cardStyle: TaskListCardStyle = {
    "--task-surface": theme.surface,
    "--task-border": theme.border,
    "--task-accent": theme.accent,
    "--task-foreground": theme.foreground,
    "--task-muted-surface": theme.mutedSurface
  };

  const tasks = element.tasks;
  const completedCount = tasks.filter(
    (task) => task.completed
  ).length;
  const progress =
    tasks.length === 0
      ? 0
      : Math.round((completedCount / tasks.length) * 100);

  const updateTasks = (
    nextTasks: TaskListElement["tasks"]
  ) => {
    onUpdate(pageId, element.id, { tasks: nextTasks });
  };

  const handleDragStart = (
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (activeTool !== "select") return;
    if (
      event.pointerType === "mouse" &&
      event.button !== 0
    ) {
      return;
    }

    const pageRect =
      event.currentTarget.closest("[data-page-content]")
        ?.getBoundingClientRect();

    if (!pageRect) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pageRect
    };
  };

  const handleDragMove = (
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) return;

    event.preventDefault();
    event.currentTarget.style.transform =
      `translate3d(${event.clientX - drag.startX}px, ${
        event.clientY - drag.startY
      }px, 0)`;
  };

  const handleDragEnd = (
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX =
      ((event.clientX - drag.startX) / drag.pageRect.width) *
      pageWidth;
    const deltaY =
      ((event.clientY - drag.startY) / drag.pageRect.height) *
      pageHeight;

    dragRef.current = null;
    event.currentTarget.style.transform = "";

    if (Math.hypot(deltaX, deltaY) > 0.5) {
      onMove(pageId, element.id, deltaX, deltaY);
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <section
      className={styles.card}
      data-design={designId}
      data-color={colorId}
      data-tool={activeTool}
      style={cardStyle}
    >
      <header className={styles.header}>
        {activeTool === "select" && (
          <button
            type="button"
            className={styles.dragHandle}
            aria-label="جابه‌جایی فهرست تسک"
            title="برای جابه‌جایی بکش"
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
          >
            <GripVertical size={16} />
          </button>
        )}

        <input
          className={styles.title}
          aria-label="عنوان فهرست تسک"
          value={element.title ?? "فهرست کارها"}
          onChange={(event) =>
            onUpdate(pageId, element.id, {
              title: event.target.value
            })
          }
        />

        <button
          type="button"
          className={styles.addButton}
          aria-label="افزودن تسک"
          title="افزودن تسک"
          onClick={() =>
            updateTasks([
              ...tasks,
              {
                id: nanoid(),
                text: "",
                completed: false
              }
            ])
          }
        >
          <Plus size={16} />
        </button>

        <button
          type="button"
          className={`${styles.addButton} ${styles.styleButton}`}
          aria-label="تغییر رنگ و طرح فهرست"
          aria-expanded={styleOpen}
          title="تغییر رنگ و طرح"
          onClick={() => setStyleOpen((open) => !open)}
        >
          <Palette size={15} />
        </button>
      </header>

      {styleOpen && (
        <div
          className={styles.stylePanel}
          aria-label="رنگ و طرح فهرست"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <section className={styles.styleSection}>
            <strong>طرح کادر</strong>
            <div className={styles.designGrid}>
              {TASK_LIST_DESIGNS.map((design) => (
                <button
                  type="button"
                  key={design.id}
                  className={
                    designId === design.id
                      ? styles.designActive
                      : styles.designButton
                  }
                  aria-pressed={designId === design.id}
                  onClick={() =>
                    onUpdate(pageId, element.id, {
                      designId: design.id
                    })
                  }
                >
                  <span
                    className={styles.designPreview}
                    data-design={design.id}
                    aria-hidden="true"
                  >
                    <i />
                    <i />
                  </span>
                  <span>{design.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={styles.styleSection}>
            <strong>رنگ‌بندی ({TASK_LIST_COLORS.length})</strong>
            <div className={styles.colorGrid}>
              {TASK_LIST_COLORS.map((color) => (
                <button
                  type="button"
                  key={color.id}
                  className={
                    colorId === color.id
                      ? styles.colorActive
                      : styles.colorButton
                  }
                  style={{
                    backgroundColor: color.surface,
                    borderColor: color.accent
                  }}
                  aria-label={color.label}
                  aria-pressed={colorId === color.id}
                  title={color.label}
                  onClick={() =>
                    onUpdate(pageId, element.id, {
                    colorId: color.id
                    })
                  }
                />
              ))}
            </div>
          </section>
        </div>
      )}

      <div className={styles.progressSummary}>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label="پیشرفت تسک‌ها"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <span style={{ width: `${progress}%` }} />
        </div>

        <small>
          {completedCount.toLocaleString("fa-IR")} از{" "}
          {tasks.length.toLocaleString("fa-IR")}
        </small>
      </div>

      <div className={styles.tasks}>
        {tasks.map((task, index) => (
          <div className={styles.task} key={task.id}>
            <input
              type="checkbox"
              checked={task.completed}
              onChange={(event) =>
                updateTasks(
                  tasks.map((item) =>
                    item.id === task.id
                      ? { ...item, completed: event.target.checked }
                      : item
                  )
                )
              }
              aria-label={`انجام تسک ${index + 1}`}
            />

            <input
              className={task.completed ? styles.completedTask : ""}
              value={task.text}
              placeholder="نوشتن تسک..."
              aria-label={`متن تسک ${index + 1}`}
              onChange={(event) =>
                updateTasks(
                  tasks.map((item) =>
                    item.id === task.id
                      ? { ...item, text: event.target.value }
                      : item
                  )
                )
              }
            />

            <button
              type="button"
              className={styles.removeButton}
              aria-label={`حذف تسک ${index + 1}`}
              onClick={() =>
                updateTasks(
                  tasks.filter((item) => item.id !== task.id)
                )
              }
            >
              <Trash2 size={13} />
            </button>

          </div>
        ))}
      </div>
    </section>
  );
}
