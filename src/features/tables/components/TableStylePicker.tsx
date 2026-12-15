
import {
  TABLE_DESIGNS,
  TABLE_COLOR_THEMES
} from "../constants/tableStyles";

import type {
  TableDesignId,
  TableColorId
} from "../models/table.types";

import styles from "./TableStylePicker.module.css";

interface TableStylePickerProps {
  designId: TableDesignId;
  colorId: TableColorId;

  onDesignChange: (id: TableDesignId) => void;
  onColorChange: (id: TableColorId) => void;
}

export function TableStylePicker({
  designId,
  colorId,
  onDesignChange,
  onColorChange
}: TableStylePickerProps) {
  return (
    <div className={styles.picker}>
      <section className={styles.section}>
        <strong>طرح جدول</strong>

        <div className={styles.designGrid}>
          {TABLE_DESIGNS.map((design) => (
            <button
              type="button"
              key={design.id}
              className={
                designId === design.id
                  ? styles.designActive
                  : styles.designButton
              }
              onClick={() =>
                onDesignChange(design.id)
              }
              aria-pressed={designId === design.id}
            >
              <span className={styles.designPreview}>
                <i />
                <i />
                <i />
              </span>

              <span className={styles.designLabel}>
                {design.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <strong>رنگ‌بندی</strong>

        <div className={styles.colorGrid}>
          {TABLE_COLOR_THEMES.map((theme) => (
            <button
              type="button"
              key={theme.id}
              className={
                colorId === theme.id
                  ? styles.colorActive
                  : styles.colorButton
              }
              onClick={() =>
                onColorChange(theme.id)
              }
              aria-pressed={colorId === theme.id}
              title={theme.label}
            >
              <span
                style={{
                  background: theme.header
                }}
              />
              <span
                style={{
                  background: theme.alternate
                }}
              />
              <span
                style={{
                  background: theme.surface,
                  border: `1px solid ${theme.border}`
                }}
              />
            </button>
          ))}
        </div>

        <div className={styles.colorLabels}>
          {TABLE_COLOR_THEMES.map((theme) => (
            <button
              type="button"
              key={theme.id}
              className={
                colorId === theme.id
                  ? styles.colorLabelActive
                  : styles.colorLabel
              }
              onClick={() =>
                onColorChange(theme.id)
              }
            >
              {theme.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
