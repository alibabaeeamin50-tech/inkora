
import {
  Undo2,
  Redo2,
  Minus,
  Plus,
  PenTool,
  ChevronDown,
  Check,
  Eraser,
  MousePointer2,
  Shapes,
  Sticker,
  AudioLines,
  Table2,
  GitBranch,
  ImagePlus,
  ListTodo,
  CalendarDays,
  CalendarRange,
  Type,
  BarChart3,
  Route
} from "lucide-react";

import {
  inkToolPresets
} from "../tools/inkToolPresets";

import type {
  InkTool,
  InkStyle,
  EditorTool,
  EraserMode
} from "../models/ink.types";

import type {
  ToolbarPosition,
  ToolbarSize
} from "../models/editorPreferences.types";

import styles from "./EditorToolbar.module.css";

interface EditorToolbarProps {
  activeTool: EditorTool;

  style: InkStyle;

  

  canUndo: boolean;
  canRedo: boolean;

  recentColors: string[];

  position: ToolbarPosition;
  size: ToolbarSize;

  toolsOpen: boolean;

  eraserMode: EraserMode;
  eraserSize: number;

  shapeRecognitionEnabled: boolean;

  onToggleOpen: () => void;
  onOpenIcons: () => void;
  onOpenTables: () => void;
  onOpenTreeDiagrams: () => void;
  onOpenTimelines: () => void;
  onOpenCharts: () => void;
  onOpenRoadmaps: () => void;
  onOpenShapes: () => void;
  onOpenMedia: () => void;
  onAddTaskList: () => void;
  onOpenWeeklyPlanner: () => void;
  onOpenTextCards: () => void;

  audioOpen: boolean;
onToggleAudio: () => void;

  onToolChange: (tool: EditorTool) => void;

  onColorChange: (color: string) => void;

  onWidthChange: (width: number) => void;

  onOpacityChange: (opacity: number) => void;

  onEraserModeChange: (mode: EraserMode) => void;

  onEraserSizeChange: (size: number) => void;

  onShapeRecognitionChange: (enabled: boolean) => void;

  onUndo: () => void;
  onRedo: () => void;
}

export function EditorToolbar({
  activeTool,
  style,
  canUndo,
  canRedo,
  recentColors,
  audioOpen,
  position,
  size,
  toolsOpen,
  eraserMode,
  eraserSize,
  shapeRecognitionEnabled,
  onToggleOpen,
  onToggleAudio,
  onOpenIcons,
  onOpenTables,
  onOpenTreeDiagrams,
  onOpenTimelines,
  onOpenCharts,
  onOpenRoadmaps,
  onOpenShapes,
  onOpenMedia,
  onAddTaskList,
  onOpenWeeklyPlanner,
  onOpenTextCards,
  onToolChange,
  onColorChange,
  onWidthChange,
  onOpacityChange,
  onEraserModeChange,
  onEraserSizeChange,
  onShapeRecognitionChange,
  onUndo,
  onRedo
}: EditorToolbarProps) {
  const activePreset = inkToolPresets.find(
    (tool) => tool.id === activeTool
  );

  const activeLabel =
    activeTool === "eraser"
      ? "پاک‌کن"
      : activeTool === "select"
        ? "انتخاب عناصر"
        : activePreset?.label ?? "خودکار";

  return (
    <aside
      className={`${styles.toolbar} ${
        position === "side" ? styles.side : styles.top
      } ${styles[size]}`}
    >
      <div className={styles.heading}>
        <button
          type="button"
          className={`${styles.toggleButton} ${
            toolsOpen ? styles.toggleActive : ""
          }`}
          onClick={onToggleOpen}
          aria-expanded={toolsOpen}
        >
          <PenTool size={18} />

          <span>ابزارها</span>

          <small>{activeLabel}</small>

          <ChevronDown
            size={15}
            className={toolsOpen ? styles.rotated : ""}
          />
        </button>
      </div>

      {toolsOpen && (
        <div
          className={styles.toolList}
          role="group"
          aria-label="ابزارهای یادداشت"
        >
          {/* SELECT TOOL */}

          <button
            type="button"
            className={`${styles.toolButton} ${
              activeTool === "select" ? styles.active : ""
            }`}
            onClick={() => onToolChange("select")}
            aria-pressed={activeTool === "select"}
            title="روی عنصر بزنید یا روی فضای خالی بکشید تا انتخاب حلقه‌ای انجام شود"
          >
            <MousePointer2 size={19} />

            <span>انتخاب</span>

            {activeTool === "select" && (
              <Check
                size={13}
                className={styles.check}
              />
            )}
          </button>

                    {/* PEN TOOLS */}

                    {inkToolPresets.map((tool) => {
                      const Icon = tool.Icon;
                      const active = activeTool === tool.id;

                      return (
                        <button
                          type="button"
                          key={tool.id}
                          className={`${styles.toolButton} ${
                            active ? styles.active : ""
                          }`}
                          onClick={() => onToolChange(tool.id as InkTool)}
                          title={tool.description}
                          aria-pressed={active}
                        >
                          <Icon size={19} />
                          <span>{tool.label}</span>
                          {active && (
                            <Check size={13} className={styles.check} />
                          )}
                        </button>
                      );
                    })}

                    {/* ERASER */}

                    <button
                      type="button"
                      className={`${styles.toolButton} ${
                        activeTool === "eraser" ? styles.active : ""
                      }`}
                      onClick={() => onToolChange("eraser")}
                      aria-pressed={activeTool === "eraser"}
                      title="پاک‌کن"
                    >
                      <Eraser size={20} />
                      <span>پاک‌کن</span>
                      {activeTool === "eraser" && (
                        <Check size={13} className={styles.check} />
                      )}
                    </button>

                    <span className={styles.toolDivider} aria-hidden="true" />

          <button
  type="button"
  className={styles.toolButton}
  onClick={onOpenIcons}
  title="افزودن آیکون به صفحه"
>
  <Sticker size={19} />
  <span>آیکون‌ها</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenShapes}
  title="انتخاب و افزودن شکل به صفحه"
>
  <Shapes size={19} />
  <span>افزودن شکل</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenTables}
  title="ساخت جدول قابل ویرایش"
>
  <Table2 size={19} />

  <span>جدول‌ساز</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenTreeDiagrams}
  title="ساخت نمودار درختی"
>
  <GitBranch size={19} />
  <span>نمودار درختی</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenTimelines}
  title="ساخت تایم‌لاین عمودی"
>
  <CalendarRange size={19} />
  <span>تایم‌لاین</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenCharts}
  title="ساخت نمودار داده‌محور"
>
  <BarChart3 size={19} />
  <span>چارت و نمودار</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenRoadmaps}
  title="اتصال دو جزء با مسیر منحنی"
>
  <Route size={19} />
  <span>نقشه راه</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenMedia}
  title="افزودن عکس یا ویدئو از دستگاه"
>
  <ImagePlus size={19} />
  <span>رسانه</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onAddTaskList}
  title="افزودن فهرست مستقل تسک‌ها"
>
  <ListTodo size={19} />
  <span>فهرست تسک</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenWeeklyPlanner}
  title="ساخت جدول برنامه‌ریزی هفتگی"
>
  <CalendarDays size={19} />
  <span>برنامه هفتگی</span>
</button>

<button
  type="button"
  className={styles.toolButton}
  onClick={onOpenTextCards}
  title="ساخت کادر متنی با قالب و رنگ"
>
  <Type size={19} />
  <span>کادر متنی</span>
</button>

        </div>
      )}

      <div className={styles.audioSection}>
  <button
    type="button"
    className={`${styles.audioButton} ${
      audioOpen ? styles.audioButtonActive : ""
    }`}
    onClick={onToggleAudio}
    aria-expanded={audioOpen}
    title="بازکردن ابزارهای صوتی"
  >
    <AudioLines size={19} />

    <span>ضبط صدا و فایل صوتی</span>

    <ChevronDown
      size={15}
      className={
        audioOpen ? styles.audioRotated : ""
      }
    />
  </button>
</div>

      <div className={styles.settings}>
        {/* ERASER SETTINGS */}

        {activeTool === "eraser" && (
          <>
            <div className={styles.eraserModes}>
              <span className={styles.controlLabel}>
                نوع پاک‌کن
              </span>

              <div className={styles.modeButtons}>
                <button
                  type="button"
                  className={
                    eraserMode === "stroke"
                      ? styles.selectedMode
                      : ""
                  }
                  onClick={() =>
                    onEraserModeChange("stroke")
                  }
                  aria-pressed={eraserMode === "stroke"}
                >
                  <Eraser size={15} />
                  <span>خط کامل</span>
                </button>

                <button
                  type="button"
                  className={
                    eraserMode === "area"
                      ? styles.selectedMode
                      : ""
                  }
                  onClick={() =>
                    onEraserModeChange("area")
                  }
                  aria-pressed={eraserMode === "area"}
                >
                  <Eraser size={15} />
                  <span>قسمتی</span>
                </button>
              </div>
            </div>

            <div className={styles.widthControl}>
              <label htmlFor="eraser-size">
                <span>اندازه پاک‌کن</span>

                <strong>
                  {eraserSize.toLocaleString("fa-IR")}
                </strong>
              </label>

              <div className={styles.slider}>
                <Minus size={13} />

                <input
                  id="eraser-size"
                  type="range"
                  min="8"
                  max="80"
                  step="2"
                  value={eraserSize}
                  onChange={(event) =>
                    onEraserSizeChange(
                      Number(event.target.value)
                    )
                  }
                />

                <Plus size={13} />
              </div>
            </div>

          </>
        )}

        {/* INK SETTINGS */}

        {activeTool !== "eraser" &&
          activeTool !== "select" && (
            <>
              <div className={styles.colorControl}>
                <label htmlFor="ink-color">
                  رنگ قلم
                </label>

                <input
                  id="ink-color"
                  type="color"
                  value={style.color}
                  onChange={(event) =>
                    onColorChange(event.target.value)
                  }
                />
              </div>

              <div className={styles.recentColors}>
                <span>رنگ‌های اخیر</span>

                <div className={styles.colorList}>
                  {recentColors.map((color) => (
                    <button
                      type="button"
                      key={color}
                      className={
                        style.color.toLowerCase() ===
                        color.toLowerCase()
                          ? styles.selectedColor
                          : ""
                      }
                      style={{ background: color }}
                      onClick={() =>
                        onColorChange(color)
                      }
                      title={color}
                      aria-label={`انتخاب رنگ ${color}`}
                    />
                  ))}
                </div>
              </div>

              <div className={styles.widthControl}>
                <label htmlFor="ink-width">
                  <span>ضخامت قلم</span>

                  <strong>
                    {style.width.toLocaleString("fa-IR")}
                  </strong>
                </label>

                <div className={styles.slider}>
                  <Minus size={13} />

                  <input
                    id="ink-width"
                    type="range"
                    min="1"
                    max="32"
                    step="0.5"
                    value={style.width}
                    onChange={(event) =>
                      onWidthChange(
                        Number(event.target.value)
                      )
                    }
                  />

                  <Plus size={13} />
                </div>
              </div>

              <div className={styles.widthControl}>
                <label htmlFor="ink-opacity">
                  <span>شفافیت</span>

                  <strong>
                    {Math.round(style.opacity * 100).toLocaleString("fa-IR")}٪
                  </strong>
                </label>

                <div className={styles.slider}>
                  <Minus size={13} />

                  <input
                    id="ink-opacity"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={style.opacity}
                    onChange={(event) =>
                      onOpacityChange(Number(event.target.value))
                    }
                    aria-label="شفافیت قلم"
                  />

                  <Plus size={13} />
                </div>
              </div>
            </>
          )}

        {/* SHAPE RECOGNITION */}

        <button
          type="button"
          className={`${styles.recognitionButton} ${
            shapeRecognitionEnabled
              ? styles.recognitionActive
              : ""
          }`}
          onClick={() =>
            onShapeRecognitionChange(
              !shapeRecognitionEnabled
            )
          }
          aria-pressed={shapeRecognitionEnabled}
          title="تشخیص و تبدیل خودکار خطوط و اشکال"
        >
          <Shapes size={16} />

          <span>تشخیص شکل</span>

          <strong>
            {shapeRecognitionEnabled ? "روشن" : "خاموش"}
          </strong>
        </button>

        {/* HISTORY */}

        <div className={styles.history}>
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="واگرد"
          >
            <Undo2 size={18} />
          </button>

          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="انجام دوباره"
          >
            <Redo2 size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
}
