import { useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Database, Grip, Palette, Trash2, X } from "lucide-react";

import type { DocumentElement } from "../../documents/models/element.types";
import type { ChartElement as ChartModel, ChartSeries } from "../models/chart.types";
import { CHART_DESIGNS, CHART_PALETTES, CHART_TYPES, getChartPalette } from "../constants/chartStyles";
import { getChartSeries } from "../services/chartData";
import { ChartDataEditor } from "./ChartDataEditor";
import { ChartVisualization } from "./ChartVisualization";
import styles from "./ChartCanvasElement.module.css";

interface ChartCanvasElementProps {
  element: ChartModel;
  pageId: string;
  pageWidth: number;
  pageHeight: number;
  getPageRect: () => DOMRect | null;
  onUpdate: (pageId: string, elementId: string, changes: Partial<DocumentElement>) => void;
  onMove: (pageId: string, elementId: string, deltaX: number, deltaY: number) => void;
  onDelete: (pageId: string, elementId: string) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  pageRect: DOMRect;
}

type OpenPanel = "data" | "style" | null;

export function ChartCanvasElement({
  element,
  pageId,
  pageWidth,
  pageHeight,
  getPageRect,
  onUpdate,
  onMove,
  onDelete
}: ChartCanvasElementProps) {
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<DragState | null>(null);
  const palette = getChartPalette(element.colorId);
  const series = getChartSeries(element);
  const rootStyle = {
    "--chart-accent": palette.colors[0],
    "--chart-surface": palette.surface,
    "--chart-border": palette.border,
    "--chart-text": palette.text
  } as CSSProperties;

  const updateElement = (changes: Partial<ChartModel>) =>
    onUpdate(pageId, element.id, changes);

  const togglePanel = (panel: Exclude<OpenPanel, null>) => {
    setOpenPanel((current) => current === panel ? null : panel);
  };

  const handleDragStart = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const pageRect = getPageRect();
    if (!pageRect) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      pageRect
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setDragOffset({
      x: event.clientX - drag.startX,
      y: event.clientY - drag.startY
    });
  };

  const handleDragEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const deltaX = (event.clientX - drag.startX) / drag.pageRect.width * pageWidth;
    const deltaY = (event.clientY - drag.startY) / drag.pageRect.height * pageHeight;
    dragRef.current = null;
    setDragOffset({ x: 0, y: 0 });
    if (Math.abs(deltaX) > 0.5 || Math.abs(deltaY) > 0.5) {
      onMove(pageId, element.id, deltaX, deltaY);
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <section
      className={styles.root}
      style={{ ...rootStyle, transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)` }}
      aria-label={element.title || "نمودار"}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <header className={styles.toolbar}>
        <button
          type="button"
          className={styles.dragHandle}
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          aria-label="جابجایی نمودار"
          title="برای جابجایی بکشید"
        >
          <Grip size={14} />
        </button>
        <input
          className={styles.title}
          aria-label="عنوان نمودار"
          value={element.title}
          maxLength={100}
          onChange={(event) => updateElement({ title: event.target.value })}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        />
        <button
          type="button"
          className={openPanel === "data" ? styles.activeButton : ""}
          onClick={() => togglePanel("data")}
          aria-label="ویرایش داده‌های نمودار"
          title="ورود و ویرایش داده‌ها"
        >
          <Database size={14} />
        </button>
        <button
          type="button"
          className={openPanel === "style" ? styles.activeButton : ""}
          onClick={() => togglePanel("style")}
          aria-label="تنظیم نمودار"
          title="تغییر نوع، طرح و رنگ"
        >
          <Palette size={14} />
        </button>
        <button
          type="button"
          className={styles.deleteButton}
          onClick={() => onDelete(pageId, element.id)}
          aria-label="حذف نمودار"
          title="حذف نمودار"
        >
          <Trash2 size={14} />
        </button>
      </header>

      {openPanel === "data" && (
        <section className={styles.panel} aria-label="داده‌های نمودار">
          <button type="button" className={styles.panelClose} onClick={() => setOpenPanel(null)} aria-label="بستن پنل">
            <X size={14} />
          </button>
          <ChartDataEditor
            data={element.data}
            series={series}
            onDataChange={(data) => updateElement({ data })}
            onSeriesChange={(nextSeries: ChartSeries[]) => updateElement({ series: nextSeries })}
          />
        </section>
      )}

      {openPanel === "style" && (
        <section className={styles.panel} aria-label="تنظیمات ظاهری نمودار">
          <button type="button" className={styles.panelClose} onClick={() => setOpenPanel(null)} aria-label="بستن پنل">
            <X size={14} />
          </button>
          <div className={styles.settingField}>
            <label htmlFor={`chart-type-${element.id}`}>نوع نمودار</label>
            <select
              id={`chart-type-${element.id}`}
              value={element.chartType}
              onChange={(event) => updateElement({ chartType: event.target.value })}
            >
              {CHART_TYPES.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </div>
          <div className={styles.settingField}>
            <label htmlFor={`chart-design-${element.id}`}>طرح</label>
            <select
              id={`chart-design-${element.id}`}
              value={element.designId ?? "classic"}
              onChange={(event) => updateElement({ designId: event.target.value as ChartModel["designId"] })}
            >
              {CHART_DESIGNS.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </div>
          <strong className={styles.paletteLabel}>پالت رنگ ({CHART_PALETTES.length})</strong>
          <div className={styles.paletteGrid}>
            {CHART_PALETTES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={element.colorId === item.id ? styles.paletteActive : styles.palette}
                onClick={() => updateElement({ colorId: item.id })}
                title={item.label}
                aria-label={item.label}
                aria-pressed={element.colorId === item.id}
              >
                {item.colors.slice(0, 3).map((color) => (
                  <span key={color} style={{ background: color }} />
                ))}
              </button>
            ))}
          </div>
        </section>
      )}

      <ChartVisualization
        chartType={element.chartType}
        data={element.data}
        series={series}
        designId={element.designId}
        colorId={element.colorId}
        height="calc(100% - 42px)"
      />
    </section>
  );
}
