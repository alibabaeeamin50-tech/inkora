
import { useState } from "react";

import {
  X,
  Check,
  Minus,
  Plus
} from "lucide-react";

import type {
  DocumentPage
} from "../../documents/models/document.types";

import {
  DEFAULT_PAGE_LINE_STYLE,
  PAGE_LINE_COLORS,
  type PageLineStyleConfig,
  type PageLineApplyScope
} from "../../documents/models/pageLine.types";

import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";

import styles from "./PageLineStyleDialog.module.css";

interface PageLineStyleDialogProps {
  pages: Pick<
    DocumentPage,
    "id" | "pageNumber" | "background"
  >[];

  onClose: () => void;

  onApply: (
    config: PageLineStyleConfig,
    scope: PageLineApplyScope,
    pageId: string
  ) => void;
}

const LINE_TYPES = [
  {
    id: "none",
    label: "بدون خط",
    description: "صفحه ساده"
  },
  {
    id: "solid",
    label: "ساده",
    description: "خطوط افقی منظم"
  },
  {
    id: "ruled",
    label: "خط‌دار",
    description: "مناسب نوشتن"
  },
  {
    id: "decorative",
    label: "تزئینی",
    description: "الگوهای متنوع"
  }
] as const;

const DECORATIVE_PATTERNS = [
  {
    id: "double",
    label: "دوخطی"
  },
  {
    id: "dotted",
    label: "نقطه‌ای"
  },
  {
    id: "dashed",
    label: "خط‌چین"
  }
] as const;

export function PageLineStyleDialog({
  pages,
  onClose,
  onApply
}: PageLineStyleDialogProps) {
  const dialogRef =
    useDialogAccessibility<HTMLElement>(true, onClose);

  const [pageId, setPageId] = useState(
    pages[0]?.id ?? ""
  );

  const initialPage = pages.find(
    (page) => page.id === pageId
  );

  const [config, setConfig] =
    useState<PageLineStyleConfig>(
      initialPage?.background.lineStyle ??
      DEFAULT_PAGE_LINE_STYLE
    );

  const [scope, setScope] =
    useState<PageLineApplyScope>("current");

  const updateConfig = (
    changes: Partial<PageLineStyleConfig>
  ) => {
    setConfig((current) => ({
      ...current,
      ...changes
    }));
  };

  const handlePageChange = (nextPageId: string) => {
    setPageId(nextPageId);

    const page = pages.find(
      (item) => item.id === nextPageId
    );

    setConfig(
      page?.background.lineStyle ??
      DEFAULT_PAGE_LINE_STYLE
    );
  };

  const handleApply = () => {
    if (!pageId) return;

    onApply(config, scope, pageId);
    onClose();
  };

  const changeSpacing = (amount: number) => {
    updateConfig({
      spacing: Math.max(
        18,
        Math.min(70, config.spacing + amount)
      )
    });
  };

  const changeThickness = (amount: number) => {
    updateConfig({
      thickness: Math.max(
        0.5,
        Math.min(4, config.thickness + amount)
      )
    });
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
        aria-labelledby="page-lines-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div>
            <h2 id="page-lines-title">
              تنظیم خطوط صفحه
            </h2>

            <p>
              ظاهر خطوط نوشتاری سند را شخصی‌سازی کن.
            </p>
          </div>

          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="بستن"
          >
            <X size={19} />
          </button>
        </header>

        <div className={styles.content}>
          <div className={styles.field}>
            <label htmlFor="line-page">
              صفحه مقصد
            </label>

            <select
              id="line-page"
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
                  صفحه{" "}
                  {page.pageNumber.toLocaleString("fa-IR")}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.section}>
            <strong>نوع خطوط</strong>

            <div className={styles.typeGrid}>
              {LINE_TYPES.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className={
                    config.kind === item.id
                      ? styles.typeActive
                      : styles.typeButton
                  }
                  onClick={() =>
                    updateConfig({
                      kind: item.id
                    })
                  }
                  aria-pressed={config.kind === item.id}
                >
                  <span>{item.label}</span>
                  <small>{item.description}</small>

                  {config.kind === item.id && (
                    <Check size={15} />
                  )}
                </button>
              ))}
            </div>
          </div>

          {config.kind === "decorative" && (
            <div className={styles.section}>
              <strong>الگوی تزئینی</strong>

              <div className={styles.patterns}>
                {DECORATIVE_PATTERNS.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className={
                      config.decorativePattern === item.id
                        ? styles.patternActive
                        : styles.patternButton
                    }
                    onClick={() =>
                      updateConfig({
                        decorativePattern: item.id
                      })
                    }
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {config.kind !== "none" && (
            <>
              <div className={styles.section}>
                <strong>رنگ خطوط</strong>

                <div className={styles.colors}>
                  {PAGE_LINE_COLORS.map((color) => (
                    <button
                      type="button"
                      key={color}
                      className={
                        config.color === color
                          ? styles.colorActive
                          : styles.colorButton
                      }
                      style={{
                        backgroundColor: color
                      }}
                      onClick={() =>
                        updateConfig({ color })
                      }
                      aria-label={`رنگ ${color}`}
                      title={color}
                    />
                  ))}

                  <label
                    className={styles.customColor}
                    title="انتخاب رنگ دلخواه"
                  >
                    <input
                      type="color"
                      value={config.color}
                      onChange={(event) =>
                        updateConfig({
                          color: event.target.value
                        })
                      }
                    />
                  </label>
                </div>
              </div>

              <div className={styles.section}>
                <div className={styles.controlHeading}>
                  <strong>فاصله خطوط</strong>
                  <span>
                    {config.spacing.toLocaleString("fa-IR")} px
                  </span>
                </div>

                <div className={styles.stepper}>
                  <button
                    type="button"
                    onClick={() => changeSpacing(-2)}
                    aria-label="کاهش فاصله"
                  >
                    <Minus size={15} />
                  </button>

                  <input
                    type="range"
                    min="18"
                    max="70"
                    step="2"
                    value={config.spacing}
                    onChange={(event) =>
                      updateConfig({
                        spacing: Number(event.target.value)
                      })
                    }
                  />

                  <button
                    type="button"
                    onClick={() => changeSpacing(2)}
                    aria-label="افزایش فاصله"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>

              <div className={styles.section}>
                <div className={styles.controlHeading}>
                  <strong>ضخامت خطوط</strong>
                  <span>
                    {config.thickness.toLocaleString("fa-IR")}
                  </span>
                </div>

                <div className={styles.stepper}>
                  <button
                    type="button"
                    onClick={() => changeThickness(-0.5)}
                    aria-label="کاهش ضخامت"
                  >
                    <Minus size={15} />
                  </button>

                  <input
                    type="range"
                    min="0.5"
                    max="4"
                    step="0.5"
                    value={config.thickness}
                    onChange={(event) =>
                      updateConfig({
                        thickness: Number(event.target.value)
                      })
                    }
                  />

                  <button
                    type="button"
                    onClick={() => changeThickness(0.5)}
                    aria-label="افزایش ضخامت"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>

              <div className={styles.section}>
                <div className={styles.controlHeading}>
                  <strong>شفافیت خطوط</strong>
                  <span>
                    {Math.round(config.opacity * 100).toLocaleString("fa-IR")}٪
                  </span>
                </div>

                <input
                  className={styles.range}
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={config.opacity}
                  onChange={(event) =>
                    updateConfig({
                      opacity: Number(event.target.value)
                    })
                  }
                />
              </div>
            </>
          )}

          {config.kind === "ruled" && (
            <label className={styles.checkOption}>
              <input
                type="checkbox"
                checked={config.showMargin}
                onChange={(event) =>
                  updateConfig({
                    showMargin: event.target.checked
                  })
                }
              />

              نمایش حاشیه عمودی صفحه
            </label>
          )}

          <div className={styles.section}>
            <strong>محدوده اعمال</strong>

            <div className={styles.scope}>
              <button
                type="button"
                className={
                  scope === "current"
                    ? styles.scopeActive
                    : ""
                }
                onClick={() => setScope("current")}
              >
                فقط همین صفحه
              </button>

              <button
                type="button"
                className={
                  scope === "all"
                    ? styles.scopeActive
                    : ""
                }
                onClick={() => setScope("all")}
              >
                همه صفحات
              </button>
            </div>
          </div>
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
            className={styles.apply}
            onClick={handleApply}
            disabled={!pageId}
          >
            ذخیره تنظیمات
          </button>
        </footer>
      </section>
    </div>
  );
}
