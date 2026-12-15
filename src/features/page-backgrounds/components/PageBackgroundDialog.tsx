import { useState } from "react";

import {
  Check,
  X,
  Palette
} from "lucide-react";

import type {
  DocumentPage,
  PageBackground
} from "../../documents/models/document.types";

import {
  PAGE_BACKGROUND_COLORS,
  PAGE_BACKGROUND_PATTERNS,
  type PageBackgroundPattern
} from "../data/backgroundPresets";

import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";

import styles from "./PageBackgroundDialog.module.css";

export type BackgroundApplyScope = "page" | "all";

function normalizeBackgroundPattern(
  value: string
): PageBackgroundPattern {
  return (
    PAGE_BACKGROUND_PATTERNS.find(
      (item) => item.id === value
    )?.id ?? "plain"
  );
}

interface PageBackgroundDialogProps {
  pages: Pick<
    DocumentPage,
    "id" | "pageNumber" | "background"
  >[];

  onClose: () => void;

  onApply: (
    background: PageBackground,
    scope: BackgroundApplyScope,
    pageId: string
  ) => void;
}

export function PageBackgroundDialog({
  pages,
  onClose,
  onApply
}: PageBackgroundDialogProps) {
  const dialogRef =
    useDialogAccessibility<HTMLElement>(true, onClose);

  const firstPage = pages[0];

  const initialType: PageBackgroundPattern =
  normalizeBackgroundPattern(
    firstPage?.background.type ?? "plain"
  );

  const [pattern, setPattern] =
    useState<PageBackgroundPattern>(initialType);

  const [color, setColor] =
    useState(firstPage?.background.color ?? "#FFFFFF");

  const [scope, setScope] =
    useState<BackgroundApplyScope>("page");

  const [pageId, setPageId] =
    useState(firstPage?.id ?? "");

  const handlePageChange = (nextPageId: string) => {
  setPageId(nextPageId);

  const targetPage = pages.find(
    (page) => page.id === nextPageId
  );

  if (!targetPage) return;

  setPattern(
  normalizeBackgroundPattern(
    targetPage.background.type
  )
);

  setColor(targetPage.background.color);
};

  const handleApply = () => {
    if (pages.length === 0) return;

    onApply(
      {
        type: pattern,
        color
      },
      scope,
      pageId
    );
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
        aria-labelledby="background-dialog-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.titleArea}>
            <span className={styles.titleIcon}>
              <Palette size={20} />
            </span>

            <div>
              <h2 id="background-dialog-title">
                پس‌زمینه صفحه
              </h2>

              <p>
                ظاهر کاغذ را مطابق سلیقه‌ات تنظیم کن.
              </p>
            </div>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="بستن"
          >
            <X size={19} />
          </button>
        </header>

        <div className={styles.content}>
          {/* PATTERN */}

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <strong>نوع پس‌زمینه</strong>
              <span>۴ حالت</span>
            </div>

            <div className={styles.patternGrid}>
              {PAGE_BACKGROUND_PATTERNS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={`${styles.patternOption} ${
                    pattern === item.id
                      ? styles.patternSelected
                      : ""
                  }`}
                  onClick={() => setPattern(item.id)}
                  aria-pressed={pattern === item.id}
                >
                  <span
                    className={styles.patternPreview}
                    data-background={item.id}
                    style={{
                      backgroundColor: color
                    }}
                  />

                  <span className={styles.patternText}>
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </span>

                  {pattern === item.id && (
                    <Check
                      size={15}
                      className={styles.patternCheck}
                    />
                  )}
                </button>
              ))}
            </div>
          </section>

          {/* COLORS */}

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <strong>رنگ کاغذ</strong>

              <span className={styles.colorValue}>
                {color.toUpperCase()}
              </span>
            </div>

            <div className={styles.colorGrid}>
              {PAGE_BACKGROUND_COLORS.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={`${styles.colorOption} ${
                    color.toUpperCase() === item
                      ? styles.colorSelected
                      : ""
                  }`}
                  style={{
                    backgroundColor: item
                  }}
                  onClick={() => setColor(item)}
                  title={item}
                  aria-label={`انتخاب رنگ ${item}`}
                  aria-pressed={
                    color.toUpperCase() === item
                  }
                >
                  {color.toUpperCase() === item && (
                    <Check
                      size={14}
                      color={
                        item === "#FFFFFF" ||
                        item === "#FFFDF7" ||
                        item === "#F8F5EC"
                          ? "#514B68"
                          : "#FFFFFF"
                      }
                    />
                  )}
                </button>
              ))}
            </div>

            <label className={styles.customColor}>
              <span>انتخاب رنگ دلخواه</span>

              <input
                type="color"
                value={color}
                onChange={(event) =>
                  setColor(event.target.value.toUpperCase())
                }
              />
            </label>
          </section>

          {/* PAGE TARGET */}

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <strong>اعمال تغییرات</strong>
            </div>

            <div className={styles.scopeOptions}>
              <button
                type="button"
                className={
                  scope === "page"
                    ? styles.scopeSelected
                    : ""
                }
                onClick={() => setScope("page")}
                aria-pressed={scope === "page"}
              >
                <span>فقط یک صفحه</span>
                <small>انتخاب صفحه موردنظر</small>
              </button>

              <button
                type="button"
                className={
                  scope === "all"
                    ? styles.scopeSelected
                    : ""
                }
                onClick={() => setScope("all")}
                aria-pressed={scope === "all"}
              >
                <span>تمام صفحات</span>
                <small>اعمال روی کل سند</small>
              </button>
            </div>

            {scope === "page" && (
              <select
                className={styles.pageSelect}
                value={pageId}
               onChange={(event) =>
  handlePageChange(event.target.value)
}
              >
                {pages.map((page) => (
                  <option
                    key={page.id}
                    value={page.id}
                  >
                    صفحه {page.pageNumber.toLocaleString("fa-IR")}
                  </option>
                ))}
              </select>
            )}
          </section>
        </div>

        <footer className={styles.footer}>
          <span>
            تغییرات به‌صورت خودکار ذخیره می‌شوند.
          </span>

          <div>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onClose}
            >
              انصراف
            </button>

            <button
              type="button"
              className={styles.applyButton}
              onClick={handleApply}
              disabled={pages.length === 0}
            >
              <Check size={16} />
              اعمال پس‌زمینه
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}