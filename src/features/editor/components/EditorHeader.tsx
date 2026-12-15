
import {
  useEffect,
  useState,
  type FormEvent
} from "react";

import {
  ArrowRight,
  Save,
  Plus,
  Undo2,
  Redo2,
  FileText,
  LoaderCircle,
  Download,
  Minus,
  Maximize,
  Hand,
  PenLine,
  Move
} from "lucide-react";

import type {
  PageLineStyleConfig,
  PageLineApplyScope
} from "../../documents/models/pageLine.types";

import {
  PageLineStyleControl
} from "../../page-backgrounds/components/PageLineStyleControl";

import type {
  DocumentPage,
  PageBackground
} from "../../documents/models/document.types";

import type {
  BackgroundApplyScope
} from "../../page-backgrounds/components/PageBackgroundDialog";

import {
  PageBackgroundControl
} from "../../page-backgrounds/components/PageBackgroundControl";

import type {
  EditorSaveStatus
} from "../hooks/useEditorDocument";

import type {
  ToolbarPosition,
  ToolbarSize,
  InteractionMode
} from "../models/editorPreferences.types";

import {
  MAX_CANVAS_SCROLL_EXTENT
} from "../models/editorPreferences.types";

import styles from "./EditorHeader.module.css";

interface EditorHeaderProps {
  title: string;

  kind: "note" | "pdf";

  saveStatus: EditorSaveStatus;

  isExporting: boolean;

  canUndo: boolean;

  canRedo: boolean;

  zoom: number;

  horizontalScrollExtent: number;

  verticalScrollExtent: number;

  toolbarPosition: ToolbarPosition;

  toolbarSize: ToolbarSize;

  interactionMode: InteractionMode;

  onBack: () => void;

  onExport: () => void;

  onUndo: () => void;

  onRedo: () => void;

  onAddPage: () => void;

  onZoomChange: (zoom: number) => void;

  onScrollExtentChange: (
    horizontal: number,
    vertical: number,
    scope: "all" | "page",
    pageId?: string
  ) => void;

  onToolbarPositionChange: (value: ToolbarPosition) => void;

  onToolbarSizeChange: (value: ToolbarSize) => void;

  onInteractionModeChange: (value: InteractionMode) => void;

  onApplyLineStyle: (
  config: PageLineStyleConfig,
  scope: PageLineApplyScope,
  pageId: string
) => void;

  pages: Pick<
  DocumentPage,
  "id" | "pageNumber" | "background" | "scrollExtent"
>[];

onApplyBackground: (
  background: PageBackground,
  scope: BackgroundApplyScope,
  pageId: string
) => void;
}

export function EditorHeader({
  title,
  kind,
  saveStatus,
  isExporting,
  canUndo,
  canRedo,
  zoom,
  horizontalScrollExtent,
  verticalScrollExtent,
  toolbarPosition,
  toolbarSize,
  interactionMode,
  pages,
  onApplyLineStyle,
onApplyBackground,
  onBack,
  onExport,
  onUndo,
  onRedo,
  onAddPage,
  onZoomChange,
  onScrollExtentChange,
  onToolbarPositionChange,
  onToolbarSizeChange,
  onInteractionModeChange
}: EditorHeaderProps) {
  const [horizontalExtentDraft, setHorizontalExtentDraft] =
    useState(String(horizontalScrollExtent));

  const [verticalExtentDraft, setVerticalExtentDraft] =
    useState(String(verticalScrollExtent));

  const [scrollExtentScope, setScrollExtentScope] =
    useState<"all" | "page">("all");
  const [selectedPageId, setSelectedPageId] =
    useState(pages[0]?.id ?? "");
  const selectedPage = pages.find(
    (page) => page.id === selectedPageId
  );
  const activeHorizontalExtent =
    scrollExtentScope === "page" && selectedPage
      ? selectedPage.scrollExtent?.horizontal ?? horizontalScrollExtent
      : horizontalScrollExtent;
  const activeVerticalExtent =
    scrollExtentScope === "page" && selectedPage
      ? selectedPage.scrollExtent?.vertical ?? verticalScrollExtent
      : verticalScrollExtent;

  useEffect(() => {
    setHorizontalExtentDraft(
      String(activeHorizontalExtent)
    );
    setVerticalExtentDraft(
      String(activeVerticalExtent)
    );
  }, [activeHorizontalExtent, activeVerticalExtent]);

  const saveLabel = {
    loading: "در حال بارگذاری",
    saving: "در حال ذخیره",
    saved: "ذخیره شد",
    error: "خطا در ذخیره‌سازی"
  }[saveStatus];

  const isInkMode = interactionMode === "ink";

  const changeZoom = (amount: number) => {
    onZoomChange(
      Math.min(
        200,
        Math.max(50, zoom + amount)
      )
    );
  };

  const handleScrollExtentSubmit = (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    onScrollExtentChange(
      Math.min(
        MAX_CANVAS_SCROLL_EXTENT,
        Math.max(0, Math.round(Number(horizontalExtentDraft)))
      ),
      Math.min(
        MAX_CANVAS_SCROLL_EXTENT,
        Math.max(0, Math.round(Number(verticalExtentDraft)))
      ),
      scrollExtentScope,
      scrollExtentScope === "page" ? selectedPageId : undefined
    );
  };

  return (
    <header className={styles.header}>
      {/* DOCUMENT INFORMATION */}

      <div className={styles.documentInfo}>
        <button
          type="button"
          className={styles.back}
          onClick={onBack}
          title="بازگشت به کتابخانه"
          aria-label="بازگشت به کتابخانه"
        >
          <ArrowRight size={20} />
        </button>

        <div className={styles.fileIcon}>
          <FileText size={20} />
        </div>

        <div className={styles.title}>
          <strong>{title}</strong>

          <span>
            {kind === "pdf" ? "سند PDF" : "یادداشت"}
          </span>
        </div>
      </div>

      {/* EDITOR CONTROLS */}

      <div className={styles.actions}>
        <div
          className={`${styles.saveStatus} ${
            saveStatus === "error" ? styles.saveError : ""
          }`}
        >
          {saveStatus === "saving" ||
          saveStatus === "loading" ? (
            <LoaderCircle
              size={15}
              className={styles.loadingIcon}
            />
          ) : (
            <Save size={15} />
          )}

          <span>{saveLabel}</span>
        </div>

        <div className={styles.divider} />

        <button
          type="button"
          className={styles.iconButton}
          onClick={onExport}
          disabled={isExporting || saveStatus === "loading"}
          title="دریافت فایل قابل‌انتقال .inkora"
          aria-label="خروجی و اشتراک‌گذاری سند"
        >
          {isExporting ? (
            <LoaderCircle
              size={17}
              className={styles.loadingIcon}
            />
          ) : (
            <Download size={17} />
          )}
        </button>

        <div className={styles.divider} />

        {/* UNDO / REDO */}

        <button
          type="button"
          className={styles.iconButton}
          onClick={onUndo}
          disabled={!canUndo}
          title="واگرد"
        >
          <Undo2 size={18} />
        </button>

        <button
          type="button"
          className={styles.iconButton}
          onClick={onRedo}
          disabled={!canRedo}
          title="انجام دوباره"
        >
          <Redo2 size={18} />
        </button>

        {/* ZOOM */}

        <div className={styles.zoomGroup}>
          <button
            type="button"
            onClick={() => changeZoom(-10)}
            disabled={zoom <= 50}
            title="کوچک‌نمایی"
          >
            <Minus size={15} />
          </button>

          <button
            type="button"
            className={styles.zoomValue}
            onClick={() => onZoomChange(100)}
            title="بازگشت به اندازه واقعی"
          >
            {zoom.toLocaleString("fa-IR")}٪
          </button>

          <button
            type="button"
            onClick={() => changeZoom(10)}
            disabled={zoom >= 200}
            title="بزرگ‌نمایی"
          >
            <Plus size={15} />
          </button>

          <button
            type="button"
            onClick={() => onZoomChange(100)}
            title="اندازه واقعی"
          >
            <Maximize size={14} />
          </button>
        </div>

        <PageBackgroundControl
  pages={pages}
  onApply={onApplyBackground}
  iconOnly
/>

<PageLineStyleControl
  pages={pages}
  onApply={onApplyLineStyle}
/>

<details className={styles.canvasExtent}>
  <summary>
    <Move size={15} />
    <span>محدوده پیمایش</span>
  </summary>

  <form
    className={styles.canvasExtentForm}
    onSubmit={handleScrollExtentSubmit}
  >
    <label>
      اعمال برای
      <select
        value={scrollExtentScope}
        onChange={(event) =>
          setScrollExtentScope(event.target.value as "all" | "page")
        }
      >
        <option value="all">همه صفحات</option>
        <option value="page">یک صفحه</option>
      </select>
    </label>

    {scrollExtentScope === "page" && (
      <label>
        صفحه
        <select
          value={selectedPageId}
          onChange={(event) => setSelectedPageId(event.target.value)}
        >
          {pages.map((page) => (
            <option key={page.id} value={page.id}>
              صفحه {page.pageNumber.toLocaleString("fa-IR")}
            </option>
          ))}
        </select>
      </label>
    )}

    <label>
      افقی (px)
      <input
        type="number"
        min="0"
        max={MAX_CANVAS_SCROLL_EXTENT}
        step="50"
        value={horizontalExtentDraft}
        onChange={(event) =>
          setHorizontalExtentDraft(event.target.value)
        }
        required
      />
    </label>

    <label>
      عمودی (px)
      <input
        type="number"
        min="0"
        max={MAX_CANVAS_SCROLL_EXTENT}
        step="50"
        value={verticalExtentDraft}
        onChange={(event) =>
          setVerticalExtentDraft(event.target.value)
        }
        required
      />
    </label>

    <small>
      فضای پیمایش اضافه از هر طرف صفحه
    </small>

    <button type="submit">
      اعمال محدوده
    </button>
  </form>
</details>

        {/* INTERACTION MODE */}

        <button
          type="button"
          className={`${styles.modeButton} ${
            isInkMode ? styles.inkMode : styles.navigationMode
          }`}
          onClick={() =>
            onInteractionModeChange(
              isInkMode ? "navigation" : "ink"
            )
          }
          title={
            isInkMode
              ? "رفتن به حالت جابه‌جایی"
              : "فعال‌کردن قلم"
          }
        >
          {isInkMode ? (
            <PenLine size={16} />
          ) : (
            <Hand size={16} />
          )}

          <span>
            {isInkMode ? "حالت قلم" : "جابه‌جایی"}
          </span>
        </button>

        {/* TOOLBAR POSITION */}

        <label className={styles.settingControl}>
          <span>نوار ابزار</span>

          <select
            value={toolbarPosition}
            onChange={(event) =>
              onToolbarPositionChange(
                event.target.value as ToolbarPosition
              )
            }
            aria-label="موقعیت نوار ابزار"
          >
            <option value="top">بالا</option>
            <option value="side">کنار</option>
          </select>
        </label>

        {/* TOOLBAR SIZE */}

        <label className={styles.settingControl}>
          <span>اندازه</span>

          <select
            value={toolbarSize}
            onChange={(event) =>
              onToolbarSizeChange(
                event.target.value as ToolbarSize
              )
            }
            aria-label="اندازه نوار ابزار"
          >
            <option value="compact">باریک</option>
            <option value="standard">معمولی</option>
            <option value="wide">عریض</option>
          </select>
        </label>

        {/* ADD PAGE */}

        <button
          type="button"
          className={styles.addPage}
          onClick={onAddPage}
        >
          <Plus size={17} />
          <span>صفحه</span>
        </button>
      </div>
    </header>
  );
}
