
import { useState } from "react";

import {
  X,
  GitBranch
} from "lucide-react";

import type {
  DocumentPage
} from "../../documents/models/document.types";

import type {
  DiagramElement
} from "../../documents/models/element.types";

import type {
  TreeDiagramColorId,
  TreeDiagramDesignId,
  TreeDiagramDirection
} from "../models/treeDiagram.types";

import {
  TREE_DESIGNS,
  TREE_PALETTES
} from "../constants/treeDiagramStyles";

import {
  createTreeDiagram,
  getTreeSettings
} from "../services/treeDiagramUtils";

import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";

import styles from "./TreeDiagramCreatorDialog.module.css";

interface TreeDiagramCreatorDialogProps {
  pages: Pick<
    DocumentPage,
    "id" | "pageNumber"
  >[];
  initialPageId?: string;
  initialElement?: DiagramElement;

  onClose: () => void;

  onCreate: (
    pageId: string,
    element: DiagramElement
  ) => void;
}

export function TreeDiagramCreatorDialog({
  pages,
  initialPageId,
  initialElement,
  onClose,
  onCreate
}: TreeDiagramCreatorDialogProps) {
  const dialogRef =
    useDialogAccessibility<HTMLElement>(true, onClose);

  const [pageId, setPageId] = useState(
    initialPageId ?? pages[0]?.id ?? ""
  );

  const [rootLabel, setRootLabel] =
    useState(
      initialElement?.nodes[0]?.label ??
        initialElement?.title ??
        "موضوع اصلی"
    );

  const [direction, setDirection] =
    useState<TreeDiagramDirection>(
      initialElement
        ? getTreeSettings(initialElement).direction
        : "vertical"
    );

  const [designId, setDesignId] =
    useState<TreeDiagramDesignId>(
      initialElement
        ? getTreeSettings(initialElement).designId
        : "rounded"
    );

  const [colorId, setColorId] =
    useState<TreeDiagramColorId>(
      initialElement
        ? getTreeSettings(initialElement).colorId
        : "violet"
    );

  const handleCreate = () => {
    if (!pageId || !rootLabel.trim()) return;

    const diagram = initialElement
      ? {
          ...initialElement,
          title: rootLabel.trim(),
          nodes: initialElement.nodes.map((node, index) =>
            index === 0
              ? { ...node, label: rootLabel.trim() }
              : node
          ),
          settings: {
            ...getTreeSettings(initialElement),
            direction,
            designId,
            colorId
          }
        }
      : createTreeDiagram(rootLabel.trim());

    if (!initialElement) {
      diagram.settings = {
        ...diagram.settings!,
        direction,
        designId,
        colorId
      };
    }

    onCreate(pageId, diagram);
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
        aria-labelledby="tree-dialog-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.icon}>
              <GitBranch size={21} />
            </span>

            <div>
              <h2 id="tree-dialog-title">
                {initialElement ? "ویرایش نمودار درختی" : "ساخت نمودار درختی"}
              </h2>

              <p>
                خانه اصلی و ظاهر اولیه نمودار را مشخص کن.
              </p>
            </div>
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
            <label htmlFor="tree-root-label">
              عنوان خانه اصلی
            </label>

            <input
              id="tree-root-label"
              value={rootLabel}
              maxLength={120}
              onChange={(event) =>
                setRootLabel(event.target.value)
              }
              placeholder="مثلاً خانه اصلی"
              autoFocus
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="tree-page">
              صفحه مقصد
            </label>

            <select
              id="tree-page"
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

          <section className={styles.section}>
            <strong>جهت شاخه‌ها</strong>

            <div className={styles.directions}>
              <button
                type="button"
                className={
                  direction === "vertical"
                    ? styles.directionActive
                    : styles.directionButton
                }
                onClick={() => setDirection("vertical")}
                aria-pressed={direction === "vertical"}
              >
                <span className={styles.verticalPreview}>
                  <i />
                  <i />
                  <i />
                </span>

                عمودی
              </button>

              <button
                type="button"
                className={
                  direction === "horizontal"
                    ? styles.directionActive
                    : styles.directionButton
                }
                onClick={() => setDirection("horizontal")}
                aria-pressed={direction === "horizontal"}
              >
                <span className={styles.horizontalPreview}>
                  <i />
                  <i />
                  <i />
                </span>

                افقی
              </button>
            </div>
          </section>

          <div className={styles.field}>
            <label htmlFor="tree-design">
              طرح گره‌ها
            </label>

            <select
              id="tree-design"
              value={designId}
              onChange={(event) =>
                setDesignId(
                  event.target.value as TreeDiagramDesignId
                )
              }
            >
              {TREE_DESIGNS.map((design) => (
                <option
                  key={design.id}
                  value={design.id}
                >
                  {design.label}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.section}>
            <strong>رنگ‌بندی</strong>

            <div className={styles.palettes}>
              {TREE_PALETTES.map((palette) => (
                <button
                  key={palette.id}
                  type="button"
                  className={
                    colorId === palette.id
                      ? styles.paletteActive
                      : styles.paletteButton
                  }
                  onClick={() =>
                    setColorId(palette.id)
                  }
                  title={palette.label}
                  aria-label={palette.label}
                  aria-pressed={colorId === palette.id}
                >
                  <span
                    style={{
                      background: palette.nodeBackground
                    }}
                  />

                  <span
                    style={{
                      background: palette.nodeBorder
                    }}
                  />

                  <span
                    style={{
                      background: palette.accent
                    }}
                  />
                </button>
              ))}
            </div>

            <small className={styles.selectedPalette}>
              {
                TREE_PALETTES.find(
                  (item) => item.id === colorId
                )?.label
              }
            </small>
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
            className={styles.create}
            onClick={handleCreate}
            disabled={!pageId || !rootLabel.trim()}
          >
            <GitBranch size={16} />
            {initialElement ? "ذخیره تغییرها" : "ایجاد نمودار"}
          </button>
        </footer>
      </section>
    </div>
  );
}
