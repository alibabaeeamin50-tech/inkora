// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createChart, DEFAULT_CHART_DATA, DEFAULT_CHART_SERIES } from "../services/chartData";
import { ChartCanvasElement } from "./ChartCanvasElement";

vi.mock("./ChartVisualization", () => ({
  ChartVisualization: () => <div data-testid="chart-preview" />
}));

describe("ChartCanvasElement", () => {
  it("updates and persists numeric data entered on the canvas", () => {
    const chart = createChart(
      "مقایسه",
      "bar",
      DEFAULT_CHART_DATA,
      DEFAULT_CHART_SERIES,
      "classic",
      "violet"
    );
    const onUpdate = vi.fn();

    render(
      <ChartCanvasElement
        element={chart}
        pageId="page-1"
        pageWidth={794}
        pageHeight={1123}
        getPageRect={() => null}
        onUpdate={onUpdate}
        onMove={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "ویرایش داده‌های نمودار" }));
    fireEvent.change(
      screen.getByRole("spinbutton", { name: "سری اول، ردیف 1" }),
      { target: { value: "95" } }
    );

    expect(onUpdate).toHaveBeenCalledWith(
      "page-1",
      chart.id,
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ category: "فروردین", value: 95 })
        ])
      })
    );
  });
});
