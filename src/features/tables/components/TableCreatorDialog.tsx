
import { useState } from "react";

import {
  X,
  Table2,
  Plus
} from "lucide-react";

import type {
  DocumentPage
} from "../../documents/models/document.types";

import type {
  TableDesignId,
  TableColorId,
  TableElement
} from "../models/table.types";

import {
  createTableElement
} from "../services/tableUtils";

import {
  TableStylePicker
} from "./TableStylePicker";

import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";

import styles from "./TableCreatorDialog.module.css";

interface TableCreatorDialogProps {
  mode?: "standard" | "weekly";
  pages: Pick<
    DocumentPage,
    "id" | "pageNumber"
  >[];
  initialPageId?: string;
  initialElement?: TableElement;

  onClose: () => void;

  onCreate: (
    pageId: string,
    element: TableElement
  ) => void;
}

export function TableCreatorDialog({
  mode = "standard",
  pages,
  initialPageId,
  initialElement,
  onClose,
  onCreate
}: TableCreatorDialogProps) {
  const isWeeklyMode =
    mode === "weekly" || Boolean(initialElement?.isWeeklyPlanner);

  const dialogRef =
    useDialogAccessibility<HTMLElement>(true, onClose);

  const [pageId, setPageId] = useState(
    initialPageId ?? pages[0]?.id ?? ""
  );

  const [rowCount, setRowCount] = useState(
    initialElement?.rows.length ?? (isWeeklyMode ? 9 : 4)
  );
  const [columnCount, setColumnCount] = useState(
    initialElement
      ? Math.max(
          1,
          (initialElement.rows[0]?.length ?? 1) -
            (initialElement.isWeeklyPlanner ? 1 : 0)
        )
      : isWeeklyMode ? 7 : 3
  );
  const [plannerMode, setPlannerMode] = useState(
    initialElement?.isPlanner ?? false
  );

  const [designId, setDesignId] =
    useState<TableDesignId>(
      initialElement?.designId ??
        (isWeeklyMode ? "striped" : "classic")
    );

  const [colorId, setColorId] =
    useState<TableColorId>(
      initialElement?.colorId ??
        (isWeeklyMode ? "mint" : "violet")
    );

  const handleCreate = () => {
    if (!pageId) return;

    const table = createTableElement(
      rowCount,
      columnCount,
      designId,
      colorId,
      plannerMode && !isWeeklyMode,
      isWeeklyMode
    );

    if (!initialElement) {
      onCreate(pageId, table);
    } else {
      const rows = table.rows.map((row, rowIndex) =>
        row.map(
          (cell, columnIndex) =>
            initialElement.rows[rowIndex]?.[columnIndex] ?? cell
        )
      );
      onCreate(pageId, {
        ...initialElement,
        rows,
        designId,
        colorId,
        isPlanner: plannerMode && !isWeeklyMode,
        isWeeklyPlanner: isWeeklyMode
      });
    }

    onClose();
  };

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="table-dialog-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.headingIcon}>
              <Table2 size={21} />
            </span>

            <div>
              <h2 id="table-dialog-title">
                {initialElement
                  ? "ویرایش جدول"
                  : isWeeklyMode
                    ? "ایجاد برنامه‌ریزی هفتگی"
                    : "ایجاد جدول جدید"}
              </h2>

              <p>
                {isWeeklyMode
                  ? "برای هر کار یک بازه زمانی جداست؛ روزها را در ستون‌ها تنظیم کن."
                  : "ساختار و ظاهر جدول را انتخاب کن."}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="بستن پنجره"
          >
            <X size={19} />
          </button>
        </header>

        <div className={styles.content}>
          <div className={styles.field}>
            <label htmlFor="table-page">
              صفحه مقصد
            </label>

            <select
              id="table-page"
              value={pageId}
              disabled={Boolean(initialElement)}
              onChange={(event) =>
                setPageId(event.target.value)
              }
            >
              {pages.map((page) => (
                <option
                  key={page.id}
                  value={page.id}
                >
                  صفحه{" "}
                  {page.pageNumber.toLocaleString("fa-IR")}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.dimensions}>
            <div className={styles.numberField}>
              <label htmlFor="table-rows">
                {isWeeklyMode
                  ? "تعداد ردیف (شامل سرستون)"
                  : "تعداد ردیف"}
              </label>

              <input
                id="table-rows"
                type="number"
                min={plannerMode || isWeeklyMode ? "2" : "1"}
                max="100"
                value={rowCount}
                onChange={(event) =>
                  setRowCount(
                    Math.max(
                      plannerMode || isWeeklyMode ? 2 : 1,
                      Math.min(100, Number(event.target.value) || 1)
                    )
                  )
                }
              />
            </div>

            <div className={styles.numberField}>
              <label htmlFor="table-columns">
                {isWeeklyMode ? "تعداد روز" : "تعداد ستون"}
              </label>

              <input
                id="table-columns"
                type="number"
                min="1"
                max={isWeeklyMode ? "29" : "30"}
                value={columnCount}
                onChange={(event) =>
                  setColumnCount(
                    Math.max(
                      1,
                      Math.min(
                        isWeeklyMode ? 29 : 30,
                        Number(event.target.value) || 1
                      )
                    )
                  )
                }
              />
            </div>
          </div>

          {!isWeeklyMode && (
            <label className={styles.plannerToggle}>
              <input
                type="checkbox"
                checked={plannerMode}
                onChange={(event) => {
                  setPlannerMode(event.target.checked);
                  if (event.target.checked) {
                    setRowCount((count) => Math.max(2, count));
                  }
                }}
              />
              <span>
                <strong>جدول برنامه‌ریزی</strong>
                <small>
                  ستون اول شامل تسک‌های تیک‌پذیر و نوار پیشرفت می‌شود.
                </small>
              </span>
            </label>
          )}

          <div className={styles.info}>
            <Plus size={15} />

            <span>
              {isWeeklyMode
                ? "بازه‌های زمانی را ویرایش کن؛ برنامه‌های هر روز تیک‌پذیر و قابل هایلایت هستند."
                : "بعداً نیز می‌توانی از داخل جدول، ردیف و ستون اضافه یا حذف کنی."}
            </span>
          </div>

          <TableStylePicker
            designId={designId}
            colorId={colorId}
            onDesignChange={setDesignId}
            onColorChange={setColorId}
          />
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={styles.cancel}
            onClick={onClose}
          >
            انصراف
          </button>

          <button
            type="button"
            className={styles.create}
            onClick={handleCreate}
            disabled={!pageId}
          >
            <Table2 size={16} />
            {initialElement
              ? "ذخیره تغییرها"
              : isWeeklyMode
                ? "ایجاد برنامه هفتگی"
                : "ایجاد جدول"}
          </button>
        </footer>
      </section>
    </div>
  );
}
