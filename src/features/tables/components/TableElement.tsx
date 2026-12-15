
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent
} from "react";

import {
  MoreVertical,
  GripVertical,
  Palette,
  Plus,
  Minus,
  Trash2,
  Table2,
  MoreHorizontal,
  Sparkles,
  Lock,
  Unlock
} from "lucide-react";

import type {
  TableElement as TableElementModel,
  TableCell
} from "../models/table.types";

import {
  addWeeklyTimeColumn,
  addTableColumn,
  addTableRow,
  removeTableColumn,
  removeTableRow
} from "../services/tableUtils";

import {
  getTableColorTheme
} from "../constants/tableStyles";

import {
  TableStylePicker
} from "./TableStylePicker";

import styles from "./TableElement.module.css";

interface TableElementProps {
  element: TableElementModel;
  pageId: string;

  pageWidth: number;
  pageHeight: number;
  zoom: number;

  getPageRect: () => DOMRect | null;

  onUpdate: (
    pageId: string,
    elementId: string,
    changes: Partial<TableElementModel>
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

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  pageRect: DOMRect;
}

interface AutoGrowTextareaProps {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  ariaLabel: string;
  placeholder: string;
  completed: boolean;
  disabled?: boolean;
}

function AutoGrowTextarea({
  value,
  onChange,
  onBlur,
  ariaLabel,
  placeholder,
  completed,
  disabled = false
}: AutoGrowTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      className={`${styles.weeklyCellText} ${
        completed ? styles.completedPlannerTask : ""
      }`}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      aria-label={ariaLabel}
      placeholder={placeholder}
      disabled={disabled}
      data-no-drag
      data-auto-grow
      rows={1}
    />
  );
}

export function TableElement({
  element,
  pageId,
  pageWidth,
  pageHeight,
  zoom,
  getPageRect,
  onUpdate,
  onMove,
  onDelete
}: TableElementProps) {
  const rootRef = useRef<HTMLElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const observedWidthRef = useRef<number | null>(null);
  const migrationRequestedForRef = useRef<string | null>(null);

  const [rows, setRows] = useState<TableCell[][]>(() =>
    element.isWeeklyPlanner && !element.hasTimeColumn
      ? addWeeklyTimeColumn(element.rows)
      : element.rows
  );

  const [selected, setSelected] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [weeklyCellMenuId, setWeeklyCellMenuId] =
    useState<string | null>(null);

  const [dragOffset, setDragOffset] = useState({
    x: 0,
    y: 0
  });

  const theme = getTableColorTheme(element.colorId);

  const isLocked = Boolean(element.locked);

  // ----------------------------------------
  // SYNC SAVED ROWS
  // ----------------------------------------

  const hasTimeColumn = Boolean(
    element.isWeeklyPlanner &&
    (
      element.hasTimeColumn ||
      rows[0]?.[0]?.value === "بازه زمانی"
    )
  );

  useEffect(() => {
    if (element.isWeeklyPlanner && !element.hasTimeColumn) {
      if (migrationRequestedForRef.current !== element.id) {
        const migratedRows = addWeeklyTimeColumn(element.rows);
        migrationRequestedForRef.current = element.id;
        setRows(migratedRows);
        onUpdate(pageId, element.id, {
          rows: migratedRows,
          hasTimeColumn: true
        });
      }

      return;
    }

    migrationRequestedForRef.current = null;
    setRows(element.rows);
  }, [
    element.id,
    element.rows,
    element.isWeeklyPlanner,
    element.hasTimeColumn,
    onUpdate,
    pageId
  ]);

  useEffect(() => {
    if (!element.isWeeklyPlanner) return;

    const table = tableRef.current;
    if (!table) return;

    const updateElementHeight = () => {
      const contentWidth = Math.ceil(
        table.getBoundingClientRect().width / zoom
      );
      const contentHeight = Math.ceil(
        table.getBoundingClientRect().height / zoom
      );
      const height = Math.max(element.size.height, 38 + contentHeight);
      const width = Math.max(
        element.isWeeklyPlanner
          ? Math.max(
              230,
              174 + Math.max(1, (element.rows[0]?.length ?? 1) - 1) * 100
            )
          : 230,
        contentWidth
      );

      if (
        Math.abs(height - element.size.height) > 1 ||
        Math.abs(width - element.size.width) > 1
      ) {
        onUpdate(pageId, element.id, {
          size: { ...element.size, width, height }
        });
      }
    };

    if (typeof ResizeObserver === "undefined") {
      updateElementHeight();
      return;
    }

    const observer = new ResizeObserver(() => {
      const currentWidth = table.getBoundingClientRect().width;

      if (observedWidthRef.current === null) {
        observedWidthRef.current = currentWidth;
      } else if (
        Math.abs(currentWidth - observedWidthRef.current) > 0.5
      ) {
        observedWidthRef.current = currentWidth;

        table
          .querySelectorAll<HTMLTextAreaElement>(
            "textarea[data-auto-grow]"
          )
          .forEach((textarea) => {
            textarea.style.height = "auto";
            textarea.style.height = `${textarea.scrollHeight}px`;
          });
      }

      updateElementHeight();
    });
    observer.observe(table);
    updateElementHeight();

    return () => observer.disconnect();
  }, [
    element.id,
    element.isWeeklyPlanner,
    element.size,
    element.rows,
    zoom,
    onUpdate,
    pageId,
    rows
  ]);

  // ----------------------------------------
  // CLOSE WHEN CLICKING OUTSIDE
  // ----------------------------------------

  useEffect(() => {
    const handleOutsidePointer = (
      event: PointerEvent
    ) => {
      const root = rootRef.current;
      const target = event.target;

      if (
        root &&
        target instanceof Node &&
        !root.contains(target)
      ) {
        setSelected(false);
        setMenuOpen(false);
        setStyleOpen(false);
        setWeeklyCellMenuId(null);
      }
    };

    document.addEventListener(
      "pointerdown",
      handleOutsidePointer,
      true
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsidePointer,
        true
      );
    };
  }, []);

  // ----------------------------------------
  // STYLE
  // ----------------------------------------

  const cardStyle = {
    transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,

    "--table-header": theme.header,
    "--table-surface": theme.surface,
    "--table-alternate": theme.alternate,
    "--table-border": theme.border,
    "--table-text": theme.text,
    "--table-accent": theme.accent
  } as CSSProperties;

  // ----------------------------------------
  // SELECT
  // ----------------------------------------

  const handleSelect = () => {
    setSelected(true);
  };

  // ----------------------------------------
  // UPDATE ROWS
  // ----------------------------------------

  const updateRows = (
    nextRows: TableCell[][]
  ) => {
    setRows(nextRows);

    const changes: Partial<TableElementModel> = {
      rows: nextRows
    };

    if (!element.isWeeklyPlanner) {
      changes.size = {
        ...element.size,
        height: Math.max(
          150,
          (element.isPlanner ? 125 : 90) +
            nextRows.length * 38
        )
      };
    }

    onUpdate(pageId, element.id, changes);
  };

  // ----------------------------------------
  // CHANGE CELL
  // ----------------------------------------

  const changeCell = (
    rowIndex: number,
    columnIndex: number,
    value: string
  ) => {
    setRows((current) =>
      current.map((row, currentRowIndex) =>
        currentRowIndex !== rowIndex
          ? row
          : row.map((cell, currentColumnIndex) =>
              currentColumnIndex !== columnIndex
                ? cell
                : {
                    ...cell,
                    value
                  }
            )
      )
    );
  };

  const changeTime = (
    rowIndex: number,
    field: "startTime" | "endTime",
    value: string
  ) => {
    setRows((current) =>
      current.map((row, currentRowIndex) =>
        currentRowIndex !== rowIndex
          ? row
          : row.map((cell, columnIndex) =>
              columnIndex !== 0
                ? cell
                : { ...cell, [field]: value }
            )
      )
    );
  };

  const saveRows = () => {
    onUpdate(
      pageId,
      element.id,
      { rows }
    );
  };

  const togglePlannerTask = (
    rowIndex: number,
    checked: boolean
  ) => {
    updateRows(
      rows.map((row, currentRowIndex) =>
        currentRowIndex !== rowIndex
          ? row
          : row.map((cell, columnIndex) =>
              columnIndex !== 0
                ? cell
                : { ...cell, checked }
            )
      )
    );
  };

  const toggleWeeklyCell = (
    rowIndex: number,
    columnIndex: number,
    checked: boolean
  ) => {
    if (rows[rowIndex]?.[columnIndex]?.available === false) {
      return;
    }

    updateRows(
      rows.map((row, currentRowIndex) =>
        currentRowIndex !== rowIndex
          ? row
          : row.map((cell, currentColumnIndex) =>
              currentColumnIndex !== columnIndex
                ? cell
                : { ...cell, checked }
            )
      )
    );
  };

  const toggleWeeklyCellAvailability = (
    rowIndex: number,
    columnIndex: number
  ) => {
    updateRows(
      rows.map((row, currentRowIndex) =>
        currentRowIndex !== rowIndex
          ? row
          : row.map((cell, currentColumnIndex) =>
              currentColumnIndex !== columnIndex
                ? cell
                : {
                    ...cell,
                    available: cell.available === false
                  }
            )
      )
    );
  };

  const toggleCellHighlight = (
    rowIndex: number,
    columnIndex: number
  ) => {
    if (rows[rowIndex]?.[columnIndex]?.available === false) {
      return;
    }

    updateRows(
      rows.map((row, currentRowIndex) =>
        currentRowIndex !== rowIndex
          ? row
          : row.map((cell, currentColumnIndex) =>
              currentColumnIndex !== columnIndex
                ? cell
                : { ...cell, highlighted: !cell.highlighted }
            )
      )
    );
  };

  const progressRows = rows.slice(
    element.hasHeaderRow ? 1 : 0
  );
  const progressCells = element.isWeeklyPlanner
    ? progressRows.flatMap((row) =>
        row.slice(hasTimeColumn ? 1 : 0)
      ).filter((cell) => cell.available !== false)
    : progressRows.map((row) => row[0]).filter(Boolean);
  const completedCount = progressCells.filter(
    (cell) => cell.checked
  ).length;
  const progress =
    progressCells.length === 0
      ? 0
      : Math.round(
          (completedCount / progressCells.length) * 100
        );

  // ----------------------------------------
  // ROW / COLUMN ACTIONS
  // ----------------------------------------

  const handleAddRow = () => {
    updateRows(
      addTableRow(
        rows,
        Boolean(element.isWeeklyPlanner),
        element.hasHeaderRow
      )
    );
    setMenuOpen(false);
  };

  const handleRemoveRow = () => {
    updateRows(
      removeTableRow(
        rows,
        rows.length - 1
      )
    );

    setMenuOpen(false);
  };

  const handleAddColumn = () => {
    updateRows(addTableColumn(rows));
    setMenuOpen(false);
  };

  const handleRemoveColumn = () => {
    if (
      element.isWeeklyPlanner &&
      (rows[0]?.length ?? 0) <= 2
    ) {
      return;
    }

    updateRows(removeTableColumn(rows));
    setMenuOpen(false);
  };

  // ----------------------------------------
  // HEADER ROW
  // ----------------------------------------

  const toggleHeaderRow = () => {
    onUpdate(
      pageId,
      element.id,
      {
        hasHeaderRow: !element.hasHeaderRow
      }
    );

    setMenuOpen(false);
  };

  // ----------------------------------------
  // STYLE
  // ----------------------------------------

  const updateDesign = (
    designId: TableElementModel["designId"]
  ) => {
    onUpdate(
      pageId,
      element.id,
      { designId }
    );
  };

  const updateColor = (
    colorId: TableElementModel["colorId"]
  ) => {
    onUpdate(
      pageId,
      element.id,
      { colorId }
    );
  };

  const openStylePicker = () => {
    setMenuOpen(false);
    setStyleOpen(true);
  };

  // ----------------------------------------
  // DELETE
  // ----------------------------------------

  const handleDelete = () => {
    setMenuOpen(false);
    setStyleOpen(false);
    setSelected(false);

    onDelete(
      pageId,
      element.id
    );
  };

  // ----------------------------------------
  // DRAG
  // ----------------------------------------

  const handleDragStart = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (isLocked) return;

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

    event.currentTarget.setPointerCapture(
      event.pointerId
    );

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pageRect
    };
  };

  const handleDragMove = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (
      !drag ||
      drag.pointerId !== event.pointerId
    ) {
      return;
    }

    event.preventDefault();

    setDragOffset({
      x: event.clientX - drag.startX,
      y: event.clientY - drag.startY
    });
  };

  const handleDragEnd = (
    event: ReactPointerEvent<HTMLDivElement>
  ) => {
    const drag = dragRef.current;

    if (
      !drag ||
      drag.pointerId !== event.pointerId
    ) {
      return;
    }

    const deltaX =
      (
        (event.clientX - drag.startX) /
        drag.pageRect.width
      ) * pageWidth;

    const deltaY =
      (
        (event.clientY - drag.startY) /
        drag.pageRect.height
      ) * pageHeight;

    dragRef.current = null;

    setDragOffset({
      x: 0,
      y: 0
    });

    if (
      Math.abs(deltaX) > 0.5 ||
      Math.abs(deltaY) > 0.5
    ) {
      onMove(
        pageId,
        element.id,
        deltaX,
        deltaY
      );
    }

    try {
      event.currentTarget.releasePointerCapture(
        event.pointerId
      );
    } catch {
      // Pointer already released.
    }
  };

  // ----------------------------------------
  // RENDER
  // ----------------------------------------

  return (
    <article
      ref={rootRef}
      className={`${styles.card} ${
        selected ? styles.selected : ""
      }`}
      data-design={element.designId}
      style={cardStyle}
      onPointerDown={(event) => {
        event.stopPropagation();
        handleSelect();
      }}
      onClick={(event) => {
        event.stopPropagation();
        handleSelect();
      }}
    >
      {/* FLOATING TOOLBAR - SELECTED ONLY */}

      {selected && (
        <div className={styles.toolbar}>
          <div
            className={`${styles.dragHandle} ${
              isLocked ? styles.dragDisabled : ""
            }`}
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            title={
              isLocked
                ? "جدول قفل است"
                : "برای جابه‌جایی بکش"
            }
          >
            <GripVertical size={19} />
          </div>

          <span className={styles.toolbarTitle}>
            {element.title}
          </span>

          <button
            type="button"
            className={styles.moreButton}
            data-no-drag
            onPointerDown={(event) =>
              event.stopPropagation()
            }
            onClick={(event) => {
              event.stopPropagation();

              setStyleOpen(false);

              setMenuOpen(
                (value) => !value
              );
            }}
            aria-label="گزینه‌های جدول"
            aria-expanded={menuOpen}
            title="مدیریت جدول"
          >
            <MoreVertical size={19} />
          </button>

          {/* MORE MENU */}

          {menuOpen && (
            <div
              className={styles.menu}
              data-no-drag
              onPointerDown={(event) =>
                event.stopPropagation()
              }
              onClick={(event) =>
                event.stopPropagation()
              }
            >
              <div className={styles.menuHeading}>
                <Table2 size={15} />
                مدیریت جدول
              </div>

              <button
                type="button"
                onClick={openStylePicker}
                disabled={isLocked}
              >
                <Palette size={15} />
                تغییر طرح و رنگ
              </button>

              <div className={styles.menuDivider} />

              <button
                type="button"
                onClick={handleAddRow}
                disabled={isLocked || rows.length >= 100}
              >
                <Plus size={15} />
                افزودن ردیف
              </button>

              <button
                type="button"
                onClick={handleRemoveRow}
                disabled={isLocked || rows.length <= 1}
              >
                <Minus size={15} />
                حذف آخرین ردیف
              </button>

              <div className={styles.menuDivider} />

              <button
                type="button"
                onClick={handleAddColumn}
                disabled={
                  isLocked ||
                  (rows[0]?.length ?? 0) >= 30
                }
              >
                <Plus size={15} />
                افزودن ستون
              </button>

              <button
                type="button"
                onClick={handleRemoveColumn}
                disabled={
                  isLocked ||
                  (rows[0]?.length ?? 0) <=
                    (element.isWeeklyPlanner ? 2 : 1)
                }
              >
                <Minus size={15} />
                حذف آخرین ستون
              </button>

              <div className={styles.menuDivider} />

              <button
                type="button"
                onClick={toggleHeaderRow}
                disabled={isLocked || element.isWeeklyPlanner}
              >
                <Table2 size={15} />
                {element.hasHeaderRow
                  ? "حذف سطر عنوان"
                  : "نمایش سطر عنوان"}
              </button>

              <div className={styles.menuDivider} />

              <button
                type="button"
                className={styles.deleteAction}
                onClick={handleDelete}
                disabled={isLocked}
              >
                <Trash2 size={15} />
                حذف جدول
              </button>

              <div className={styles.menuInfo}>
                {rows.length.toLocaleString("fa-IR")} ردیف
                {" · "}
                {(rows[0]?.length ?? 0).toLocaleString("fa-IR")} ستون
              </div>
            </div>
          )}
        </div>
      )}

      {/* STYLE PICKER */}

      {selected && styleOpen && (
        <div
          className={styles.stylePanel}
          data-no-drag
          onPointerDown={(event) =>
            event.stopPropagation()
          }
          onClick={(event) =>
            event.stopPropagation()
          }
        >
          <div className={styles.stylePanelHeader}>
            <strong>ظاهر جدول</strong>

            <button
              type="button"
              onClick={() => setStyleOpen(false)}
              aria-label="بستن تنظیمات ظاهر"
            >
              ×
            </button>
          </div>

          <TableStylePicker
            designId={element.designId}
            colorId={element.colorId}
            onDesignChange={updateDesign}
            onColorChange={updateColor}
          />
        </div>
      )}

      {/* TABLE CONTENT */}

      {(element.isPlanner || element.isWeeklyPlanner) && (
        <div className={styles.plannerProgress}>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-label={
              element.isWeeklyPlanner
                ? "پیشرفت برنامه هفتگی"
                : "پیشرفت جدول برنامه‌ریزی"
            }
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <small>
            {completedCount.toLocaleString("fa-IR")} از{" "}
            {progressCells.length.toLocaleString("fa-IR")}
          </small>
        </div>
      )}

      <div className={styles.tableScroll}>
        <table
          ref={tableRef}
          className={styles.table}
          onPointerDownCapture={(event) => {
            if (
              !(event.target instanceof Element) ||
              !event.target.closest("[data-weekly-cell-actions]")
            ) {
              setWeeklyCellMenuId(null);
            }
          }}
        >
          {element.hasHeaderRow && rows.length > 0 && (
            <thead>
              <tr>
                {rows[0].map((cell, columnIndex) => (
                  <th
                    key={cell.id}
                    className={
                      element.isWeeklyPlanner
                        ? hasTimeColumn && columnIndex === 0
                          ? styles.weeklyTimeColumn
                          : styles.weeklyDayColumn
                        : undefined
                    }
                  >
                    <input
                      value={cell.value}
                      onChange={(event) =>
                        changeCell(
                          0,
                          columnIndex,
                          event.target.value
                        )
                      }
                      onBlur={saveRows}
                      aria-label={
                        hasTimeColumn && columnIndex === 0
                          ? "عنوان ستون بازه زمانی"
                          : `عنوان ستون ${columnIndex + 1}`
                      }
                      placeholder={
                        hasTimeColumn && columnIndex === 0
                          ? "بازه زمانی"
                          : `ستون ${columnIndex + 1}`
                      }
                      data-no-drag
                    />
                  </th>
                ))}
              </tr>
            </thead>
          )}

          <tbody>
            {rows.map((row, rowIndex) => {
              if (
                element.hasHeaderRow &&
                rowIndex === 0
              ) {
                return null;
              }

              return (
                <tr key={`row-${rowIndex}`}>
                  {row.map((cell, columnIndex) => {
                    const isTimeColumn =
                      hasTimeColumn && columnIndex === 0;
                    const isWeeklyDay =
                      Boolean(element.isWeeklyPlanner) &&
                      !isTimeColumn;
                    const isAvailable = cell.available !== false;
                    const dayLabel =
                      rows[0]?.[columnIndex]?.value ||
                      `روز ${
                        columnIndex + 1 - (hasTimeColumn ? 1 : 0)
                      }`;
                    const taskNumber =
                      rowIndex + 1 -
                      (element.hasHeaderRow ? 1 : 0);

                    return (
                      <td
                        key={cell.id}
                        className={[
                          isTimeColumn ? styles.weeklyTimeColumn : "",
                          isWeeklyDay ? styles.weeklyDayColumn : "",
                          isWeeklyDay && !isAvailable
                            ? styles.weeklyUnavailableCell
                            : "",
                          isWeeklyDay &&
                          isAvailable &&
                          cell.highlighted
                            ? styles.weeklyHighlightedCell
                            : ""
                        ]
                          .filter(Boolean)
                          .join(" ") || undefined}
                      >
                      {element.isWeeklyPlanner &&
                      isTimeColumn ? (
                        <div className={styles.weeklyTimeRange}>
                          <input
                            type="time"
                            lang="en-GB"
                            value={cell.startTime ?? ""}
                            onChange={(event) =>
                              changeTime(
                                rowIndex,
                                "startTime",
                                event.target.value
                              )
                            }
                            onBlur={saveRows}
                            aria-label={`شروع بازه زمانی ردیف ${
                              rowIndex + 1 -
                              (element.hasHeaderRow ? 1 : 0)
                            }`}
                            data-no-drag
                          />
                          <span aria-hidden="true">–</span>
                          <input
                            type="time"
                            lang="en-GB"
                            value={cell.endTime ?? ""}
                            onChange={(event) =>
                              changeTime(
                                rowIndex,
                                "endTime",
                                event.target.value
                              )
                            }
                            onBlur={saveRows}
                            aria-label={`پایان بازه زمانی ردیف ${
                              rowIndex + 1 -
                              (element.hasHeaderRow ? 1 : 0)
                            }`}
                            data-no-drag
                          />
                        </div>
                      ) : element.isWeeklyPlanner ? (
                        <div
                          className={styles.weeklyPlannerCell}
                          data-cell-available={isAvailable}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(cell.checked)}
                            disabled={!isAvailable}
                            onChange={(event) =>
                              toggleWeeklyCell(
                                rowIndex,
                                columnIndex,
                                event.target.checked
                              )
                            }
                            aria-label={`انجام ${dayLabel}، مورد ${taskNumber}`}
                            data-no-drag
                          />
                          <AutoGrowTextarea
                            value={cell.value}
                            onChange={(value) =>
                              changeCell(
                                rowIndex,
                                columnIndex,
                                value
                              )
                            }
                            onBlur={saveRows}
                            ariaLabel={`متن ${
                              rows[0]?.[columnIndex]?.value ||
                              `روز ${columnIndex + 1}`
                            }، مورد ${
                              rowIndex + 1 -
                              (element.hasHeaderRow ? 1 : 0)
                            }`}
                            placeholder="برنامه..."
                            completed={Boolean(cell.checked)}
                            disabled={!isAvailable}
                          />
                          <div
                            className={styles.weeklyCellActions}
                            data-weekly-cell-actions
                            data-menu-open={
                              weeklyCellMenuId === cell.id
                            }
                          >
                            <button
                              type="button"
                              className={styles.weeklyCellMenuTrigger}
                              aria-label={`گزینه‌های ${dayLabel}، مورد ${taskNumber}`}
                              aria-haspopup="true"
                              aria-expanded={
                                weeklyCellMenuId === cell.id
                              }
                              onClick={(event) => {
                                event.stopPropagation();
                                setWeeklyCellMenuId((current) =>
                                  current === cell.id ? null : cell.id
                                );
                              }}
                              data-no-drag
                            >
                              <MoreHorizontal size={15} />
                            </button>

                            {weeklyCellMenuId === cell.id && (
                              <div
                                className={`${styles.weeklyCellMenu} ${
                                  rowIndex ===
                                  (element.hasHeaderRow ? 1 : 0)
                                    ? styles.weeklyCellMenuBelow
                                    : ""
                                }`}
                                role="group"
                                aria-label={`تنظیم خانه ${dayLabel}، مورد ${taskNumber}`}
                                onClick={(event) =>
                                  event.stopPropagation()
                                }
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    toggleWeeklyCellAvailability(
                                      rowIndex,
                                      columnIndex
                                    );
                                    setWeeklyCellMenuId(null);
                                  }}
                                >
                                  {isAvailable ? (
                                    <Lock size={14} />
                                  ) : (
                                    <Unlock size={14} />
                                  )}
                                  {isAvailable
                                    ? "بستن بازه"
                                    : "بازکردن بازه"}
                                </button>

                                <button
                                  type="button"
                                  aria-pressed={Boolean(cell.highlighted)}
                                  disabled={!isAvailable}
                                  onClick={() => {
                                    toggleCellHighlight(
                                      rowIndex,
                                      columnIndex
                                    );
                                    setWeeklyCellMenuId(null);
                                  }}
                                >
                                  <Sparkles size={14} />
                                  {cell.highlighted
                                    ? "حذف هاله نئونی"
                                    : "افزودن هاله نئونی"}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : element.isPlanner && columnIndex === 0 ? (
                        <div className={styles.plannerTaskCell}>
                          <input
                            type="checkbox"
                            checked={Boolean(cell.checked)}
                            onChange={(event) =>
                              togglePlannerTask(
                                rowIndex,
                                event.target.checked
                              )
                            }
                            aria-label={`انجام تسک ردیف ${rowIndex + 1}`}
                            data-no-drag
                          />
                          <input
                            className={
                              cell.checked
                                ? styles.completedPlannerTask
                                : undefined
                            }
                            value={cell.value}
                            onChange={(event) =>
                              changeCell(
                                rowIndex,
                                columnIndex,
                                event.target.value
                              )
                            }
                            onBlur={saveRows}
                            aria-label={`تسک ردیف ${rowIndex + 1}`}
                            placeholder="عنوان تسک..."
                            data-no-drag
                          />
                        </div>
                      ) : (
                        <input
                          value={cell.value}
                          onChange={(event) =>
                            changeCell(
                              rowIndex,
                              columnIndex,
                              event.target.value
                            )
                          }
                          onBlur={saveRows}
                          aria-label={`ردیف ${rowIndex + 1} ستون ${columnIndex + 1}`}
                          placeholder="متن..."
                          data-no-drag
                        />
                      )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </article>
  );
}
