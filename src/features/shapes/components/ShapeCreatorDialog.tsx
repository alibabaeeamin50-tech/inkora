import { useMemo, useState } from "react";
import { Check, Shapes, X } from "lucide-react";

import type {
  DocumentPage
} from "../../documents/models/document.types";
import type {
  ShapeDesignId,
  ShapeElement,
  ShapeKind
} from "../../documents/models/element.types";
import { nanoid } from "nanoid";
import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";
import {
  SHAPE_CATALOG,
  SHAPE_COLORS,
  SHAPE_DESIGNS,
  getShapeVertices
} from "../models/shapeCatalog";
import styles from "./ShapeCreatorDialog.module.css";

interface ShapeCreatorDialogProps {
  pages: DocumentPage[];
  initialPageId?: string;
  initialElement?: ShapeElement;
  onClose: () => void;
  onCreate: (pageId: string, element: ShapeElement) => void;
}

function ShapePreview({
  shapeKind,
  color
}: {
  shapeKind: ShapeKind;
  color: string;
}) {
  const vertices = getShapeVertices(shapeKind, 80, 56);

  if (vertices) {
    return (
      <svg viewBox="0 0 80 56" aria-hidden="true">
        <polygon
          points={vertices.map((point) => `${point.x},${point.y}`).join(" ")}
          fill={color}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (shapeKind === "ellipse" || shapeKind === "circle") {
    return (
      <svg viewBox="0 0 80 56" aria-hidden="true">
        <ellipse cx="40" cy="28" rx="31" ry="23" fill={color} stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }

  if (shapeKind === "heart") {
    return (
      <svg viewBox="0 0 80 56" aria-hidden="true">
        <path d="M40 50 10 23C3 8 22 1 40 17 58 1 77 8 70 23Z" fill={color} stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }

  if (shapeKind === "cloud") {
    return (
      <svg viewBox="0 0 80 56" aria-hidden="true">
        <path d="M17 43C5 43 7 28 17 27 16 15 31 11 38 20 47 8 63 17 61 26 77 24 78 43 65 43Z" fill={color} stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }

  if (shapeKind === "moon") {
    return (
      <svg viewBox="0 0 80 56" aria-hidden="true">
        <path d="M56 5C28 4 19 43 48 51 24 58 7 43 10 27 13 9 36 -1 56 5Z" fill={color} stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }

  if (shapeKind === "lightning") {
    return (
      <svg viewBox="0 0 80 56" aria-hidden="true">
        <path d="M44 3 19 31h17l-3 23 29-34H45Z" fill={color} stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 80 56" aria-hidden="true">
      <rect x="9" y="7" width="62" height="42" rx={shapeKind === "square" ? 0 : 5} fill={color} stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function ShapeCreatorDialog({
  pages,
  initialPageId,
  initialElement,
  onClose,
  onCreate
}: ShapeCreatorDialogProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>(true, onClose);
  const [pageId, setPageId] = useState(
    initialPageId ?? pages[0]?.id ?? ""
  );
  const [shapeKind, setShapeKind] = useState<ShapeKind>(
    initialElement?.shapeKind ?? "rectangle"
  );
  const [color, setColor] = useState(
    initialElement?.fill ?? SHAPE_COLORS[65].id
  );
  const [designId, setDesignId] = useState<ShapeDesignId>(
    initialElement?.designId ?? "classic"
  );
  const [search, setSearch] = useState("");

  const filteredShapes = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return query
      ? SHAPE_CATALOG.filter((shape) =>
          shape.label.toLocaleLowerCase().includes(query)
        )
      : SHAPE_CATALOG;
  }, [search]);

  const selectedShape = SHAPE_CATALOG.find((shape) => shape.id === shapeKind);
  const selectedDesign = SHAPE_DESIGNS.find((design) => design.id === designId);
  const selectedColor = SHAPE_COLORS.find((item) => item.id === color);

  const handleCreate = () => {
    const page = pages.find((item) => item.id === pageId);
    if (!page) return;

    const isSquare = shapeKind === "square" || shapeKind === "circle";
    const width = initialElement?.size.width ?? (isSquare ? 180 : 220);
    const height = initialElement?.size.height ?? 180;
    const stroke = color;
    const shape: ShapeElement = initialElement
      ? {
          ...initialElement,
          shapeKind,
          designId,
          vertices:
            initialElement.shapeKind === shapeKind
              ? initialElement.vertices
              : getShapeVertices(shapeKind, width, height),
          fill: color,
          stroke,
          strokeWidth: initialElement.strokeWidth
        }
      : {
          id: nanoid(),
          type: "shape",
          shapeKind,
          designId,
          vertices: getShapeVertices(shapeKind, width, height),
          fill: color,
          stroke,
          strokeWidth: 3,
          position: {
            x: Math.max(0, (794 - width) / 2),
            y: Math.max(0, (1123 - height) / 2)
          },
          size: { width, height },
          rotation: 0,
          zIndex: Math.max(0, ...page.elements.map((element) => element.zIndex)) + 1
        };

    onCreate(pageId, shape);
    onClose();
  };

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
        aria-labelledby="shape-dialog-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.icon}><Shapes size={21} /></span>
            <div>
              <h2 id="shape-dialog-title">
                {initialElement ? "ویرایش شکل" : "افزودن شکل"}
              </h2>
              <p>از میان ۱۰۰ شکل، ۱۰۰ رنگ و ۲۰ طرح انتخاب کن.</p>
            </div>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="بستن">
            <X size={19} />
          </button>
        </header>

        <div className={styles.content}>
          <div className={styles.topFields}>
            <label className={styles.field}>
              <span>صفحه مقصد</span>
              <select
                value={pageId}
                disabled={Boolean(initialElement)}
                onChange={(event) => setPageId(event.target.value)}
              >
                {pages.map((page) => (
                  <option key={page.id} value={page.id}>
                    صفحه {page.pageNumber.toLocaleString("fa-IR")}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>جستجوی شکل</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="نام شکل..."
              />
            </label>
          </div>

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <strong>انتخاب شکل</strong>
              <small>{filteredShapes.length.toLocaleString("fa-IR")} از ۱۰۰</small>
            </div>
            <div className={styles.shapeGrid}>
              {filteredShapes.map((shape) => (
                <button
                  type="button"
                  key={shape.id}
                  className={shapeKind === shape.id ? styles.shapeActive : styles.shapeButton}
                  onClick={() => setShapeKind(shape.id)}
                  aria-label={shape.label}
                  aria-pressed={shapeKind === shape.id}
                  title={`${shape.label} · ${shape.group}`}
                >
                  <ShapePreview shapeKind={shape.id} color={color} />
                  <span>{shape.label}</span>
                  {shapeKind === shape.id && <Check size={12} />}
                </button>
              ))}
              {filteredShapes.length === 0 && (
                <p className={styles.empty}>شکلی با این نام پیدا نشد.</p>
              )}
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <strong>رنگ ({SHAPE_COLORS.length.toLocaleString("fa-IR")})</strong>
              <small>{selectedColor?.label}</small>
            </div>
            <div className={styles.colorGrid}>
              {SHAPE_COLORS.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className={color === item.id ? styles.colorActive : styles.colorButton}
                  style={{ backgroundColor: item.id }}
                  onClick={() => setColor(item.id)}
                  title={item.label}
                  aria-label={`رنگ ${item.label}`}
                  aria-pressed={color === item.id}
                >
                  {color === item.id && <Check size={12} />}
                  <span className={styles.srOnly}>{index + 1}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <strong>طرح ({SHAPE_DESIGNS.length.toLocaleString("fa-IR")})</strong>
              <small>{selectedDesign?.label}</small>
            </div>
            <div className={styles.designGrid}>
              {SHAPE_DESIGNS.map((design) => (
                <button
                  key={design.id}
                  type="button"
                  className={designId === design.id ? styles.designActive : styles.designButton}
                  onClick={() => setDesignId(design.id)}
                  aria-pressed={designId === design.id}
                >
                  <span
                    className={`${styles.designSample} ${styles[design.fillMode]}`}
                    style={{
                      color,
                      borderStyle: design.lineStyle === "solid" ? "solid" : design.lineStyle === "dashed" ? "dashed" : "dotted",
                      borderWidth: `${Math.max(1, design.strokeScale)}px`,
                      opacity: design.opacity,
                      boxShadow: design.shadowBlur ? `0 0 ${design.shadowBlur / 2}px ${color}` : undefined
                    }}
                  />
                  <span>{design.label}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <footer className={styles.footer}>
          <span>
            {selectedShape?.label} · {selectedDesign?.label}
          </span>
          <div>
            <button type="button" className={styles.cancel} onClick={onClose}>انصراف</button>
            <button
              type="button"
              className={styles.create}
              onClick={handleCreate}
              disabled={!pageId}
            >
              <Shapes size={16} />
              {initialElement ? "ذخیره تغییرها" : "افزودن شکل به صفحه"}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
