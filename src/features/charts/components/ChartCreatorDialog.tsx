import { useState } from "react";
import { BarChart3, X } from "lucide-react";

import type { DocumentPage } from "../../documents/models/document.types";
import type {
  ChartElement as ChartModel,
  ChartTypeId
} from "../models/chart.types";
import { CHART_DESIGNS, CHART_PALETTES, CHART_TYPES } from "../constants/chartStyles";
import {
  DEFAULT_CHART_DATA,
  DEFAULT_CHART_SERIES,
  createChart
} from "../services/chartData";
import { ChartDataEditor } from "./ChartDataEditor";
import { ChartVisualization } from "./ChartVisualization";
import { useDialogAccessibility } from "../../../shared/hooks/useDialogAccessibility";
import styles from "./ChartCreatorDialog.module.css";

interface ChartCreatorDialogProps {
  pages: Pick<DocumentPage, "id" | "pageNumber">[];
  initialPageId?: string;
  initialElement?: ChartModel;
  onClose: () => void;
  onCreate: (pageId: string, element: ChartModel) => void;
}

export function ChartCreatorDialog({
  pages,
  initialPageId,
  initialElement,
  onClose,
  onCreate
}: ChartCreatorDialogProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>(true, onClose);
  const [pageId, setPageId] = useState(
    initialPageId ?? pages[0]?.id ?? ""
  );
  const [title, setTitle] = useState(
    initialElement?.title ?? "مقایسه داده‌ها"
  );
  const initialChartType =
    CHART_TYPES.find((item) => item.id === initialElement?.chartType)?.id ??
    "bar";
  const [chartType, setChartType] = useState<ChartTypeId>(
    initialChartType
  );
  const [designId, setDesignId] = useState<NonNullable<ChartModel["designId"]>>(
    initialElement?.designId ?? "classic"
  );
  const [colorId, setColorId] = useState<NonNullable<ChartModel["colorId"]>>(
    initialElement?.colorId ?? "violet"
  );
  const [data, setData] = useState(
    initialElement?.data.map((row) => ({ ...row })) ??
      DEFAULT_CHART_DATA.map((row) => ({ ...row }))
  );
  const [series, setSeries] = useState(
    initialElement?.series?.map((item) => ({ ...item })) ??
      DEFAULT_CHART_SERIES.map((item) => ({ ...item }))
  );

  const handleCreate = () => {
    if (!pageId || !title.trim() || data.length === 0) return;
    const chart = createChart(
        title.trim(),
        chartType,
        data,
        series,
        designId,
        colorId
    );
    onCreate(
      pageId,
      initialElement
        ? {
            ...chart,
            ...initialElement,
            title: title.trim(),
            chartType,
            data: data.map((row) => ({ ...row })),
            series: series.map((item) => ({ ...item })),
            designId,
            colorId
          }
        : chart
    );
    onClose();
  };

  const selectedPalette = CHART_PALETTES.find((palette) => palette.id === colorId);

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
        aria-labelledby="chart-dialog-title"
        dir="rtl"
      >
        <header className={styles.header}>
          <div className={styles.heading}>
            <span className={styles.icon}><BarChart3 size={21} /></span>
            <div>
              <h2 id="chart-dialog-title">
                {initialElement ? "ویرایش نمودار داده‌محور" : "ساخت نمودار داده‌محور"}
              </h2>
              <p>نوع نمودار، ظاهر و داده‌های قابل‌ویرایش را تعیین کن.</p>
            </div>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="بستن">
            <X size={19} />
          </button>
        </header>

        <div className={styles.content}>
          <div className={styles.fields}>
            <label className={styles.field}>
              <span>عنوان نمودار</span>
              <input value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} />
            </label>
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
              <span>نوع نمودار ({CHART_TYPES.length} نوع)</span>
              <select value={chartType} onChange={(event) => setChartType(event.target.value as ChartTypeId)}>
                {CHART_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label} · {item.group}</option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              <span>طرح نمایش ({CHART_DESIGNS.length} طرح)</span>
              <select value={designId} onChange={(event) => setDesignId(event.target.value as NonNullable<ChartModel["designId"]>)}>
                {CHART_DESIGNS.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
          </div>

          <section className={styles.section}>
            <strong>رنگ‌بندی ({CHART_PALETTES.length} پالت)</strong>
            <div className={styles.palettes}>
              {CHART_PALETTES.map((palette) => (
                <button
                  key={palette.id}
                  type="button"
                  className={colorId === palette.id ? styles.paletteActive : styles.palette}
                  onClick={() => setColorId(palette.id)}
                  title={palette.label}
                  aria-label={palette.label}
                  aria-pressed={colorId === palette.id}
                >
                  {palette.colors.slice(0, 3).map((color) => (
                    <span key={color} style={{ background: color }} />
                  ))}
                </button>
              ))}
            </div>
            <small>{selectedPalette?.label}</small>
          </section>

          <ChartDataEditor
            data={data}
            series={series}
            onDataChange={setData}
            onSeriesChange={setSeries}
          />

          <section className={styles.preview}>
            <strong>پیش‌نمایش زنده</strong>
            <ChartVisualization
              chartType={chartType}
              data={data}
              series={series}
              designId={designId}
              colorId={colorId}
              height={225}
            />
          </section>
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.cancel} onClick={onClose}>انصراف</button>
          <button
            type="button"
            className={styles.create}
            onClick={handleCreate}
            disabled={!pageId || !title.trim() || data.length === 0}
          >
            <BarChart3 size={16} />
            {initialElement ? "ذخیره تغییرها" : "افزودن نمودار"}
          </button>
        </footer>
      </section>
    </div>
  );
}
