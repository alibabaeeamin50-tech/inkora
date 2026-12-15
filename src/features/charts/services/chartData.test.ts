import { describe, expect, it } from "vitest";

import {
  CHART_DESIGNS,
  CHART_PALETTES,
  CHART_TYPES
} from "../constants/chartStyles";
import {
  createPercentStackedData,
  createWaterfallData,
  DEFAULT_CHART_SERIES,
  normalizeChartData
} from "./chartData";

describe("chart data and options", () => {
  it("provides 20 chart types, 20 designs, and 30 distinct palettes", () => {
    expect(CHART_TYPES).toHaveLength(20);
    expect(CHART_DESIGNS).toHaveLength(20);
    expect(CHART_PALETTES).toHaveLength(30);
    expect(new Set(CHART_PALETTES.map((palette) => palette.id)).size).toBe(30);
  });

  it("normalizes legacy labels and numeric values", () => {
    expect(
      normalizeChartData([{ label: "Q1", amount: "12.5", compare: "8" }])[0]
    ).toMatchObject({
      category: "Q1",
      value: 12.5,
      value2: 8,
      value3: 0
    });
  });

  it("calculates percentages and cumulative waterfall steps from input values", () => {
    const data = [
      { category: "A", value: 10, value2: 20, value3: 70 },
      { category: "B", value: -4, value2: 0, value3: 0 },
      { category: "C", value: 3, value2: 0, value3: 0 }
    ];

    expect(
      createPercentStackedData(data.slice(0, 1), DEFAULT_CHART_SERIES)[0]
    ).toMatchObject({ value: 10, value2: 20, value3: 70 });

    expect(createWaterfallData(data)).toMatchObject([
      { base: 0, increase: 10, decrease: 0, total: 10 },
      { base: 6, increase: 0, decrease: 4, total: 6 },
      { base: 6, increase: 3, decrease: 0, total: 9 }
    ]);
  });
});
