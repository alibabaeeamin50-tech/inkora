import { nanoid } from "nanoid";

import type {
  ChartColorId,
  ChartDesignId,
  ChartDataPoint,
  ChartElement,
  ChartSeries,
  ChartSeriesKey,
  ChartTypeId
} from "../models/chart.types";

export const MAX_CHART_DATA_POINTS = 100;

export const DEFAULT_CHART_SERIES: ChartSeries[] = [
  { key: "value", label: "سری اول" },
  { key: "value2", label: "سری دوم" },
  { key: "value3", label: "سری سوم" }
];

export const DEFAULT_CHART_DATA: ChartDataPoint[] = [
  { category: "فروردین", value: 42, value2: 28, value3: 18 },
  { category: "اردیبهشت", value: 58, value2: 37, value3: 25 },
  { category: "خرداد", value: 46, value2: 52, value3: 30 },
  { category: "تیر", value: 75, value2: 44, value3: 39 },
  { category: "مرداد", value: 63, value2: 68, value3: 47 }
];

export function createChart(
  title: string,
  chartType: ChartTypeId,
  data: ChartDataPoint[],
  series: ChartSeries[],
  designId: ChartDesignId,
  colorId: ChartColorId
): ChartElement {
  return {
    id: nanoid(),
    type: "chart",
    title,
    chartType,
    data: data.map((row) => ({ ...row })),
    series: series.map((item) => ({ ...item })),
    designId,
    colorId,
    position: { x: 82, y: 120 },
    size: { width: 540, height: 360 },
    rotation: 0,
    zIndex: 1
  };
}

export function normalizeChartData(
  data: ChartDataPoint[]
): ChartDataPoint[] {
  return data.map((row, index) => {
    const category = row.category ?? row.label ?? row.name ?? `مورد ${index + 1}`;
    const getValue = (key: ChartSeriesKey, fallbackKey: string): number => {
      const value = row[key] ?? row[fallbackKey] ?? 0;
      const parsed = typeof value === "number" ? value : Number(value);
      return Number.isFinite(parsed) ? parsed : 0;
    };

    return {
      ...row,
      category: String(category),
      value: getValue("value", "amount"),
      value2: getValue("value2", "compare"),
      value3: getValue("value3", "size")
    };
  });
}

export function getChartSeries(chart: ChartElement): ChartSeries[] {
  return chart.series?.length
    ? chart.series
    : [{ key: "value", label: "مقدار" }];
}

export function createWaterfallData(
  data: ChartDataPoint[]
): ChartDataPoint[] {
  let runningTotal = 0;

  return normalizeChartData(data).map((row) => {
    const change = Number(row.value);
    const nextTotal = runningTotal + change;
    const result = {
      ...row,
      base: Math.min(runningTotal, nextTotal),
      increase: change >= 0 ? change : 0,
      decrease: change < 0 ? Math.abs(change) : 0,
      total: nextTotal
    };
    runningTotal = nextTotal;
    return result;
  });
}

export function createPercentStackedData(
  data: ChartDataPoint[],
  series: ChartSeries[]
): ChartDataPoint[] {
  return normalizeChartData(data).map((row) => {
    const total = series.reduce(
      (sum, item) => sum + Math.abs(Number(row[item.key] ?? 0)),
      0
    );

    const percentages = Object.fromEntries(
      series.map((item) => [
        item.key,
        total === 0
          ? 0
          : (Math.abs(Number(row[item.key] ?? 0)) / total) * 100
      ])
    );

    return { ...row, ...percentages };
  });
}

export function updateChartDataPoint(
  data: ChartDataPoint[],
  index: number,
  key: string,
  value: string | number
): ChartDataPoint[] {
  return data.map((row, rowIndex) =>
    rowIndex === index
      ? { ...row, [key]: value }
      : row
  );
}
