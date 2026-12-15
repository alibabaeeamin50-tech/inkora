import {
  useMemo,
  useState,
  type FormEvent
} from "react";

import { X, Check } from "lucide-react";

import type {
  NoteAppearance
} from "../models/noteAppearance.types";

import {
  DEFAULT_NOTE_APPEARANCE
} from "../models/noteAppearance.types";

import type {
  CreateNoteInput
} from "../../documents/services/createEmptyDocument";

import { noteTemplates } from "../data/noteTemplates";

import { noteIconOptions } from "../data/noteIcons";

import { palettePresets } from "../../palettes/data/palettePresets";

import { NoteCoverPreview } from "./NoteCoverPreview";

import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";

import styles from "./CreateNoteDialog.module.css";

interface CreateNoteDialogProps {
  open: boolean;

  onClose: () => void;

  onCreate: (input: CreateNoteInput) => void;
}

export function CreateNoteDialog({
  open,
  onClose,
  onCreate
}: CreateNoteDialogProps) {
  const [title, setTitle] = useState("یادداشت جدید");

  const [appearance, setAppearance] =
    useState<NoteAppearance>({
      ...DEFAULT_NOTE_APPEARANCE
    });

  const dialogRef =
    useDialogAccessibility<HTMLFormElement>(
      open,
      onClose
    );

  const selectedPalette = useMemo(
    () =>
      palettePresets.find(
        (palette) => palette.id === appearance.paletteId
      ) ?? palettePresets[0],
    [appearance.paletteId]
  );

  if (!open) return null;

  const updateAppearance = (
    changes: Partial<NoteAppearance>
  ) => {
    setAppearance((current) => ({
      ...current,
      ...changes
    }));
  };

  const handlePaletteChange = (paletteId: string) => {
    const palette = palettePresets.find(
      (item) => item.id === paletteId
    );

    if (!palette) return;

    setAppearance((current) => ({
      ...current,
      paletteId,
      accentColor: palette.colors[0]
    }));
  };

  const handleSubmit = (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!title.trim()) return;

    onCreate({
      title: title.trim(),
      appearance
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
      <form
        ref={dialogRef}
        className={styles.dialog}
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-note-title"
      >
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>
              DOCUMENT CREATION
            </span>

            <h2 id="create-note-title">
              ساخت یادداشت جدید
            </h2>

            <p>
              ظاهر اختصاصی یادداشتت را انتخاب کن.
            </p>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="بستن"
          >
            <X size={20} />
          </button>
        </header>

        <div className={styles.body}>
          {/* TITLE */}

          <section className={styles.section}>
            <label
              className={styles.sectionLabel}
              htmlFor="note-title"
            >
              نام یادداشت
            </label>

            <input
              id="note-title"
              className={styles.titleInput}
              value={title}
              maxLength={80}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              placeholder="نام یادداشت را وارد کن..."
              autoFocus
            />
          </section>

          {/* PREVIEW */}

          <section className={styles.previewSection}>
            <div className={styles.sectionTitle}>
              <span>پیش‌نمایش یادداشت</span>
              <span>LIVE PREVIEW</span>
            </div>

            <div className={styles.previewLayout}>
              <div className={styles.previewCover}>
                <NoteCoverPreview
                  appearance={appearance}
                />
              </div>

              <div className={styles.previewDetails}>
                <strong>
                  {title.trim() || "یادداشت جدید"}
                </strong>

                <span>
                  {selectedPalette.name}
                </span>

                <div
                  className={styles.previewColor}
                  style={{
                    background: appearance.accentColor
                  }}
                />
              </div>
            </div>
          </section>

          {/* COLOR PALETTE */}

          <section className={styles.section}>
            <div className={styles.sectionTitle}>
              <span>پالت رنگی</span>
              <small>
                {selectedPalette.name}
              </small>
            </div>

            <select
              className={styles.paletteSelect}
              value={appearance.paletteId}
              onChange={(event) =>
                handlePaletteChange(event.target.value)
              }
            >
              {palettePresets.map((palette) => (
                <option
                  key={palette.id}
                  value={palette.id}
                >
                  {palette.name}
                </option>
              ))}
            </select>

            <div className={styles.colorGrid}>
              {selectedPalette.colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`${styles.colorButton} ${
                    appearance.accentColor === color
                      ? styles.selectedColor
                      : ""
                  }`}
                  style={{ background: color }}
                  onClick={() =>
                    updateAppearance({
                      accentColor: color
                    })
                  }
                  aria-label={`انتخاب رنگ ${color}`}
                  aria-pressed={
                    appearance.accentColor === color
                  }
                >
                  {appearance.accentColor === color && (
                    <Check size={16} color="#FFFFFF" />
                  )}
                </button>
              ))}
            </div>
          </section>

          {/* ICON */}

          <section className={styles.section}>
            <div className={styles.sectionTitle}>
              <span>آیکون یادداشت</span>
              <small>۱۰ آیکون</small>
            </div>

            <div className={styles.iconGrid}>
              {noteIconOptions.map((option) => {
                const Icon = option.Icon;

                const selected =
                  appearance.icon === option.id;

                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`${styles.iconOption} ${
                      selected ? styles.selectedIcon : ""
                    }`}
                    onClick={() =>
                      updateAppearance({
                        icon: option.id
                      })
                    }
                    aria-pressed={selected}
                  >
                    <Icon
                      size={21}
                      style={{
                        color: appearance.accentColor
                      }}
                    />

                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* TEMPLATES */}

          <section className={styles.section}>
            <div className={styles.sectionTitle}>
              <span>قالب ظاهری یادداشت</span>
              <small>۱۰ قالب آماده</small>
            </div>

            <div className={styles.templateGrid}>
              {noteTemplates.map((template) => {
                const selected =
                  appearance.templateId === template.id;

                return (
                  <button
                    key={template.id}
                    type="button"
                    className={`${styles.templateOption} ${
                      selected ? styles.selectedTemplate : ""
                    }`}
                    onClick={() =>
                      updateAppearance({
                        templateId: template.id
                      })
                    }
                    aria-pressed={selected}
                  >
                    <NoteCoverPreview
                      compact
                      appearance={{
                        ...appearance,
                        templateId: template.id
                      }}
                    />

                    <span>{template.name}</span>

                    {selected && (
                      <span className={styles.templateCheck}>
                        <Check size={12} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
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
            type="submit"
            className={styles.submitButton}
            disabled={!title.trim()}
          >
            <Check size={17} />
            ساخت یادداشت
          </button>
        </footer>
      </form>
    </div>
  );
}