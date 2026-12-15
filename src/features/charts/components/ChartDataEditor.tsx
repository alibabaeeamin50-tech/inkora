import { Plus, Trash2 } from "lucide-react";

import type {
  ChartDataPoint,
  ChartSeries,
  ChartSeriesKey
} from "../models/chart.types";
import {
  MAX_CHART_DATA_POINTS,
  updateChartDataPoint
} from "../services/chartData";
import styles from "./ChartDataEditor.module.css";

const SERIES_KEYS: ChartSeriesKey[] = ["value", "value2", "value3"];

interface ChartDataEditorProps {
  data: ChartDataPoint[];
  series: ChartSeries[];
  onDataChange: (data: ChartDataPoint[]) => void;
  onSeriesChange: (series: ChartSeries[]) => void;
}

export function ChartDataEditor({
  data,
  series,
  onDataChange,
  onSeriesChange
}: ChartDataEditorProps) {
  const addSeries = () => {
    const key = SERIES_KEYS.find(
      (candidate) => !series.some((item) => item.key === candidate)
    );
    if (!key) return;

    onSeriesChange([
      ...series,
      {
        key,
        label: `سری ${SERIES_KEYS.indexOf(key) + 1}`
      }
    ]);
  };

  const removeSeries = (key: ChartSeriesKey) => {
    if (series.length <= 1) return;
    onSeriesChange(series.filter((item) => item.key !== key));
  };

  const addRow = () => {
    if (data.length >= MAX_CHART_DATA_POINTS) return;
    onDataChange([
      ...data,
      { category: `مورد ${data.length + 1}`, value: 0, value2: 0, value3: 0 }
    ]);
  };

  const removeRow = (index: number) => {
    if (data.length <= 1) return;
    onDataChange(data.filter((_, rowIndex) => rowIndex !== index));
  };

  return (
    <section className={styles.editor} aria-label="ویرایش داده‌های نمودار">
      <header className={styles.header}>
        <div>
          <strong>داده‌های نمودار</strong>
          <small>{data.length.toLocaleString("fa-IR")} ردیف</small>
        </div>
        <button
          type="button"
          className={styles.addRow}
          onClick={addRow}
          disabled={data.length >= MAX_CHART_DATA_POINTS}
        >
          <Plus size={14} />
          افزودن ردیف
        </button>
      </header>

      <div className={styles.seriesLabels}>
        {series.map((item, index) => (
          <label key={item.key}>
            <span>نام سری {index + 1}</span>
            <input
              value={item.label}
              maxLength={40}
              onChange={(event) =>
                onSeriesChange(
                  series.map((candidate) =>
                    candidate.key === item.key
                      ? { ...candidate, label: event.target.value }
                      : candidate
                  )
                )
              }
            />
            <button
              type="button"
              onClick={() => removeSeries(item.key)}
              disabled={series.length <= 1}
              aria-label={`حذف ${item.label}`}
              title="حذف سری"
            >
              <Trash2 size={13} />
            </button>
          </label>
        ))}
        {series.length < SERIES_KEYS.length && (
          <button type="button" className={styles.addSeries} onClick={addSeries}>
            <Plus size={13} />
            افزودن سری مقایسه
          </button>
        )}
      </div>

      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>دسته / برچسب</th>
              {series.map((item) => <th key={item.key}>{item.label || "بدون نام"}</th>)}
              <th><span className={styles.srOnly}>حذف ردیف</span></th>
            </tr>
          </thead>
          <tbody>
            {data.map((row, index) => (
              <tr key={index}>
                <td>
                  <input
                    value={String(row.category ?? row.label ?? "")}
                    maxLength={60}
                    aria-label={`برچسب ردیف ${index + 1}`}
                    onChange={(event) =>
                      onDataChange(
                        updateChartDataPoint(data, index, "category", event.target.value)
                      )
                    }
                  />
                </td>
                {series.map((item) => (
                  <td key={item.key}>
                    <input
                      type="number"
                      value={Number(row[item.key] ?? 0)}
                      aria-label={`${item.label || "سری"}، ردیف ${index + 1}`}
                      onChange={(event) =>
                        onDataChange(
                          updateChartDataPoint(
                            data,
                            index,
                            item.key,
                            event.target.value === "" ? 0 : Number(event.target.value)
                          )
                        )
                      }
                    />
                  </td>
                ))}
                <td>
                  <button
                    type="button"
                    className={styles.removeRow}
                    onClick={() => removeRow(index)}
                    disabled={data.length <= 1}
                    aria-label={`حذف ردیف ${index + 1}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small className={styles.hint}>
        مقادیر منفی نیز برای نمودارهای مقایسه‌ای پشتیبانی می‌شوند.
      </small>
    </section>
  );
}
