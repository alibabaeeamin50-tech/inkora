import type { ElementBase } from "../../documents/models/element.types";

export const CHART_TYPE_IDS = [
  "bar",
  "horizontal-bar",
  "grouped-bar",
  "stacked-bar",
  "percent-stacked-bar",
  "line",
  "area",
  "stacked-area",
  "pie",
  "donut",
  "radar",
  "radial-bar",
  "scatter",
  "bubble",
  "composed",
  "waterfall",
  "funnel",
  "treemap",
  "population-pyramid",
  "lollipop"
] as const;

export type ChartTypeId = typeof CHART_TYPE_IDS[number];

export const CHART_DESIGN_IDS = [
  "classic",
  "minimal",
  "soft",
  "outline",
  "glass",
  "elevated",
  "dashed",
  "double",
  "top-accent",
  "side-accent",
  "striped",
  "gradient",
  "pill",
  "compact",
  "card",
  "neon",
  "inset",
  "underline",
  "ticket",
  "paper"
] as const;

export type ChartDesignId = typeof CHART_DESIGN_IDS[number];

export const CHART_COLOR_IDS = [
  "violet", "ocean", "mint", "coral", "amber", "slate", "rose", "indigo",
  "emerald", "mono", "berry", "sky", "lavender", "forest", "sunset", "aqua",
  "plum", "graphite", "lemon", "ruby", "teal", "navy", "cherry", "peach",
  "olive", "turquoise", "magenta", "ice", "bronze", "orchid"
] as const;

export type ChartColorId = typeof CHART_COLOR_IDS[number];
export type ChartSeriesKey = "value" | "value2" | "value3";

export interface ChartSeries {
  key: ChartSeriesKey;
  label: string;
}

export type ChartDataPoint = Record<string, string | number>;

export interface ChartElement extends ElementBase {
  type: "chart";
  chartType: ChartTypeId | string;
  title: string;
  data: ChartDataPoint[];
  series?: ChartSeries[];
  designId?: ChartDesignId;
  colorId?: ChartColorId;
}
