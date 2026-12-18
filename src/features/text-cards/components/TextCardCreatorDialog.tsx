import { useState } from "react";

import {
  Check,
  Type,
  X
} from "lucide-react";

import type {
  DocumentPage
} from "../../documents/models/document.types";

import type {
  TextCardColorId,
  TextCardElement,
  TextCardTemplateId
} from "../../documents/models/element.types";

import {
  TEXT_CARD_COLORS,
  TEXT_CARD_TEMPLATES,
  getTextCardTheme
} from "../constants/textCardStyles";

import {
  createTextCardElement
} from "../services/textCardUtils";

import {
  useDialogAccessibility
} from "../../../shared/hooks/useDialogAccessibility";

import styles from "./TextCardCreatorDialog.module.css";

interface TextCardCreatorDialogProps {
  pages: Pick<DocumentPage, "id" | "pageNumber">[];
  initialPageId?: string;
  initialElement?: TextCardElement;
  onClose: () => void;
  onCreate: (pageId: string, element: TextCardElement) => void;
}

const transparentColor = {
  id: "transparent" as const,
  label: "شفاف",
  surface: "transparent",
  border: "#b9b4c7",
  accent: "#695CFA",
  foreground: "#35276F"
};

export function TextCardCreatorDialog({
  pages,
  initialPageId,
  initialElement,
  onClose,
  onCreate
}: TextCardCreatorDialogProps) {
  const dialogRef =
    useDialogAccessibility<HTMLElement>(true, onClose);

  const [pageId, setPageId] = useState(
    initialPageId ?? pages[0]?.id ?? ""
  );
  const [templateId, setTemplateId] =
    useState<TextCardTemplateId>(
      initialElement?.templateId ?? "soft"
    );
  const [colorId, setColorId] =
    useState<TextCardColorId>(
      initialElement?.colorId ?? "violet"
    );

  const handleCreate = () => {
    if (!pageId) return;

    onCreate(
      pageId,
      initialElement
        ? { ...initialElement, templateId, colorId }
        : createTextCardElement(templateId, colorId)
    );
    onClose();
  };

  const colorOptions = [
    ...TEXT_CARD_COLORS,
    transparentColor
  ];

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="text-card-dialog-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.headingIcon}>
              <Type size={20} />
            </span>
            <div>
              <h2 id="text-card-dialog-title">
                {initialElement ? "ویرایش کادر متنی" : "ساخت کادر متنی"}
              </h2>
              <p>قالب و رنگ را انتخاب کنید؛ بعداً هم قابل تغییرند.</p>
            </div>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="بستن"
          >
            <X size={18} />
          </button>
        </header>

        <div className={styles.body}>
          <label className={styles.pagePicker}>
            <span>صفحه</span>
            <select
              value={pageId}
              onChange={(event) => setPageId(event.target.value)}
              disabled={Boolean(initialElement) || pages.length === 0}
            >
              {pages.map((page, index) => (
                <option key={page.id} value={page.id}>
                  صفحه {page.pageNumber ?? index + 1}
                </option>
              ))}
            </select>
          </label>

          <section className={styles.section}>
            <h3>قالب کادر</h3>
            <div className={styles.templateGrid}>
              {TEXT_CARD_TEMPLATES.map((template) => {
                const theme = getTextCardTheme(colorId);

                return (
                  <button
                    type="button"
                    key={template.id}
                    className={
                      templateId === template.id
                        ? styles.templateActive
                        : styles.templateButton
                    }
                    onClick={() => setTemplateId(template.id)}
                    aria-pressed={templateId === template.id}
                  >
                    <span
                      className={styles.preview}
                      data-template={template.id}
                      style={{
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                        color: theme.accent
                      }}
                    >
                      <i />
                      <i />
                    </span>
                    <span>{template.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className={styles.section}>
            <h3>رنگ و پس‌زمینه</h3>
            <div className={styles.colorGrid}>
              {colorOptions.map((color) => (
                <button
                  type="button"
                  key={color.id}
                  className={
                    colorId === color.id
                      ? styles.colorActive
                      : styles.colorButton
                  }
                  onClick={() => setColorId(color.id)}
                  aria-label={color.label}
                  aria-pressed={colorId === color.id}
                  title={color.label}
                  style={{
                    background:
                      color.id === "transparent"
                        ? "repeating-conic-gradient(#e6e3ec 0% 25%, #fff 0% 50%) 50% / 12px 12px"
                        : color.surface,
                    borderColor: color.border
                  }}
                >
                  {colorId === color.id && (
                    <Check size={14} color={color.accent} />
                  )}
                </button>
              ))}
            </div>
            <p className={styles.hint}>
              شفاف فقط پس‌زمینه را حذف می‌کند؛ قالب و رنگ نوشته باقی می‌مانند.
            </p>
          </section>

          {pages.length === 0 && (
            <p className={styles.empty}>برای افزودن کادر، ابتدا یک صفحه بسازید.</p>
          )}
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={styles.cancelButton}
            onClick={onClose}
          >
            انصراف
          </button>
          <button
            type="button"
            className={styles.createButton}
            onClick={handleCreate}
            disabled={!pageId}
          >
            <Type size={16} />
            {initialElement ? "ذخیره تغییرها" : "افزودن کادر"}
          </button>
        </footer>
      </section>
    </div>
  );
}
