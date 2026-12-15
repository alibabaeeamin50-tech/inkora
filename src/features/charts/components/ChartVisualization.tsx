import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Funnel,
  FunnelChart,
  Legend,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
  ZAxis
} from "recharts";
import type { CSSProperties } from "react";

import type {
  ChartColorId,
  ChartDataPoint,
  ChartDesignId,
  ChartSeries,
  ChartTypeId
} from "../models/chart.types";
import { getChartPalette } from "../constants/chartStyles";
import {
  createPercentStackedData,
  createWaterfallData,
  normalizeChartData
} from "../services/chartData";
import styles from "./ChartVisualization.module.css";

interface ChartVisualizationProps {
  chartType: ChartTypeId | string;
  data: ChartDataPoint[];
  series: ChartSeries[];
  designId?: ChartDesignId;
  colorId?: ChartColorId;
  height?: number | string;
}

const numberLabel = (value: number | string) =>
  Number(value).toLocaleString("fa-IR");

export function ChartVisualization({
  chartType,
  data,
  series,
  designId = "classic",
  colorId = "violet",
  height = "100%"
}: ChartVisualizationProps) {
  const palette = getChartPalette(colorId);
  const normalized = normalizeChartData(data);
  const chartSeries = series.length > 0
    ? series
    : [{ key: "value" as const, label: "مقدار" }];
  const firstSeries = chartSeries[0]!;
  const secondSeries = chartSeries[1] ?? {
    key: "value2" as const,
    label: "مقایسه"
  };
  const thirdSeries = chartSeries[2] ?? {
    key: "value3" as const,
    label: "سری سوم"
  };
  const axisTick = {
    fill: palette.text,
    fontSize: 10,
    fontFamily: "inherit"
  };
  const tooltipStyle = {
    background: "#fff",
    border: `1px solid ${palette.border}`,
    borderRadius: 8,
    color: palette.text,
    fontFamily: "inherit",
    fontSize: 10,
    direction: "rtl" as const
  };
  const showGrid = !["minimal", "underline"].includes(designId);
  const strokeWidth = designId === "neon" ? 3 : designId === "compact" ? 1.5 : 2;
  const seriesColor = (index: number) =>
    palette.colors[index % palette.colors.length];
  const commonBars = (items: ChartSeries[], stackId?: string) =>
    items.map((item, index) => (
      <Bar
        key={item.key}
        dataKey={item.key}
        name={item.label}
        fill={seriesColor(index)}
        stackId={stackId}
        maxBarSize={48}
        radius={designId === "pill" ? [12, 12, 0, 0] : [4, 4, 0, 0]}
        isAnimationActive={false}
      />
    ));
  const renderGrid = () =>
    showGrid ? (
      <CartesianGrid
        stroke={palette.grid}
        strokeDasharray={designId === "dashed" ? "4 4" : "3 3"}
        vertical={false}
      />
    ) : null;
  const renderTooltip = () => (
    <Tooltip
      contentStyle={tooltipStyle}
      formatter={(value) => {
        if (
          typeof value === "string" &&
          !Number.isFinite(Number(value))
        ) {
          return value;
        }

        return numberLabel(Number(value));
      }}
      labelStyle={{ color: palette.text, fontWeight: 700 }}
    />
  );
  const renderLegend = () =>
    chartSeries.length > 1 ? (
      <Legend
        wrapperStyle={{
          color: palette.text,
          fontFamily: "inherit",
          fontSize: 10,
          direction: "rtl"
        }}
      />
    ) : null;
  const renderAxes = (items: ChartSeries[]) => (
    <>
      <XAxis
        dataKey="category"
        tick={axisTick}
        tickLine={false}
        axisLine={{ stroke: palette.border }}
        interval="preserveStartEnd"
      />
      <YAxis
        tick={axisTick}
        tickLine={false}
        axisLine={false}
        width={42}
        tickFormatter={numberLabel}
        domain={chartType === "percent-stacked-bar" ? [0, 100] : undefined}
        unit={chartType === "percent-stacked-bar" ? "%" : ""}
      />
      {renderGrid()}
      {renderTooltip()}
      {items.length > 0 && renderLegend()}
    </>
  );

  const chartData = chartType === "percent-stacked-bar"
    ? createPercentStackedData(normalized, chartSeries)
    : normalized;

  const renderChart = () => {
    switch (chartType) {
      case "bar":
        return (
          <BarChart data={chartData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
            {renderAxes(chartSeries)}
            {commonBars([firstSeries])}
          </BarChart>
        );
      case "horizontal-bar":
        return (
          <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 18, bottom: 2, left: 8 }}>
            <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} tickFormatter={numberLabel} />
            <YAxis type="category" dataKey="category" tick={axisTick} tickLine={false} axisLine={false} width={78} />
            {renderGrid()}
            {renderTooltip()}
            {renderLegend()}
            {commonBars(chartSeries)}
          </BarChart>
        );
      case "grouped-bar":
      case "stacked-bar":
      case "percent-stacked-bar":
        return (
          <BarChart data={chartData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
            {renderAxes(chartSeries)}
            {commonBars(
              chartSeries,
              chartType === "grouped-bar" ? undefined : "comparison"
            )}
          </BarChart>
        );
      case "line":
        return (
          <LineChart data={chartData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
            {renderAxes(chartSeries)}
            {chartSeries.map((item, index) => (
              <Line
                key={item.key}
                type="monotone"
                dataKey={item.key}
                name={item.label}
                stroke={seriesColor(index)}
                strokeWidth={strokeWidth}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        );
      case "area":
      case "stacked-area":
        return (
          <AreaChart data={chartData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
            {renderAxes(chartSeries)}
            {chartSeries.map((item, index) => (
              <Area
                key={item.key}
                type="monotone"
                dataKey={item.key}
                name={item.label}
                stroke={seriesColor(index)}
                fill={seriesColor(index)}
                fillOpacity={designId === "neon" ? 0.3 : 0.18}
                strokeWidth={strokeWidth}
                stackId={chartType === "stacked-area" ? "area" : undefined}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        );
      case "pie":
      case "donut": {
        const pieData = normalized.map((row) => ({
          ...row,
          chartValue: Math.abs(Number(row[firstSeries.key] ?? 0))
        }));
        return (
          <PieChart>
            {renderTooltip()}
            {renderLegend()}
            <Pie
              data={pieData}
              dataKey="chartValue"
              nameKey="category"
              innerRadius={chartType === "donut" ? "48%" : 0}
              outerRadius="78%"
              paddingAngle={designId === "pill" ? 4 : 1}
              stroke="#fff"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {pieData.map((_, index) => (
                <Cell key={index} fill={seriesColor(index)} />
              ))}
            </Pie>
          </PieChart>
        );
      }
      case "radar":
        return (
          <RadarChart data={chartData} outerRadius="72%">
            <PolarGrid stroke={palette.grid} />
            <PolarAngleAxis dataKey="category" tick={axisTick} />
            <PolarRadiusAxis tick={axisTick} tickFormatter={numberLabel} />
            {chartSeries.map((item, index) => (
              <Radar
                key={item.key}
                name={item.label}
                dataKey={item.key}
                stroke={seriesColor(index)}
                fill={seriesColor(index)}
                fillOpacity={0.24}
                isAnimationActive={false}
              />
            ))}
            {renderTooltip()}
            {renderLegend()}
          </RadarChart>
        );
      case "radial-bar":
        return (
          <RadialBarChart
            data={chartData}
            innerRadius="18%"
            outerRadius="88%"
            startAngle={90}
            endAngle={-270}
          >
            <PolarAngleAxis type="number" domain={[0, "dataMax"]} tick={false} />
            <PolarRadiusAxis tick={false} axisLine={false} />
            {chartSeries.map((item, index) => (
              <RadialBar
                key={item.key}
                dataKey={item.key}
                name={item.label}
                fill={seriesColor(index)}
                cornerRadius={designId === "pill" ? 12 : 4}
                background
                isAnimationActive={false}
              />
            ))}
            {renderTooltip()}
            {renderLegend()}
          </RadialBarChart>
        );
      case "scatter":
      case "bubble":
        return (
          <ScatterChart margin={{ top: 12, right: 18, bottom: 8, left: 2 }}>
            {renderGrid()}
            <XAxis
              type="number"
              dataKey={firstSeries.key}
              name={firstSeries.label}
              tick={axisTick}
              tickLine={false}
              axisLine={{ stroke: palette.border }}
              tickFormatter={numberLabel}
            />
            <YAxis
              type="number"
              dataKey={secondSeries.key}
              name={secondSeries.label}
              tick={axisTick}
              tickLine={false}
              axisLine={false}
              tickFormatter={numberLabel}
            />
            {chartType === "bubble" && (
              <ZAxis dataKey={thirdSeries.key} range={[45, 360]} name={thirdSeries.label} />
            )}
            {renderTooltip()}
            <Scatter
              name={chartType === "bubble" ? "حباب‌ها" : "داده‌ها"}
              data={chartData}
              fill={seriesColor(0)}
              isAnimationActive={false}
            />
          </ScatterChart>
        );
      case "composed":
        return (
          <ComposedChart data={chartData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
            {renderAxes(chartSeries)}
            <Bar dataKey={firstSeries.key} name={firstSeries.label} fill={seriesColor(0)} maxBarSize={34} isAnimationActive={false} />
            <Line dataKey={secondSeries.key} name={secondSeries.label} type="monotone" stroke={seriesColor(1)} strokeWidth={strokeWidth} dot={{ r: 3 }} isAnimationActive={false} />
            {chartSeries.length > 2 && (
              <Area dataKey={thirdSeries.key} name={thirdSeries.label} type="monotone" stroke={seriesColor(2)} fill={seriesColor(2)} fillOpacity={0.12} isAnimationActive={false} />
            )}
          </ComposedChart>
        );
      case "waterfall": {
        const waterfallData = createWaterfallData(normalized);
        return (
          <ComposedChart data={waterfallData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
            {renderAxes([])}
            <Bar dataKey="base" stackId="waterfall" fill="transparent" isAnimationActive={false} />
            <Bar dataKey="increase" name="افزایش" stackId="waterfall" isAnimationActive={false}>
              {waterfallData.map((row) => (
                <Cell key={String(row.category)} fill={Number(row.increase) > 0 ? seriesColor(2) : "transparent"} />
              ))}
            </Bar>
            <Bar dataKey="decrease" name="کاهش" stackId="waterfall" isAnimationActive={false}>
              {waterfallData.map((row) => (
                <Cell key={String(row.category)} fill={Number(row.decrease) > 0 ? seriesColor(3) : "transparent"} />
              ))}
            </Bar>
            <Line dataKey="total" name="جمع تجمعی" stroke={seriesColor(0)} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
          </ComposedChart>
        );
      }
      case "funnel": {
        const funnelData = normalized.map((row) => ({
          ...row,
          chartValue: Math.abs(Number(row[firstSeries.key] ?? 0))
        }));
        return (
          <FunnelChart>
            {renderTooltip()}
            <Funnel
              dataKey="chartValue"
              nameKey="category"
              data={funnelData}
              isAnimationActive={false}
            >
              {funnelData.map((_, index) => (
                <Cell key={index} fill={seriesColor(index)} />
              ))}
              <LabelList
                dataKey="category"
                position="right"
                fill={palette.text}
                fontSize={10}
              />
            </Funnel>
          </FunnelChart>
        );
      }
      case "treemap": {
        const treeData = normalized.map((row) => ({
          ...row,
          chartValue: Math.abs(Number(row[firstSeries.key] ?? 0))
        }));
        return (
          <Treemap
            data={treeData}
            dataKey="chartValue"
            nameKey="category"
            stroke="#fff"
            fill={seriesColor(0)}
            isAnimationActive={false}
          />
        );
      }
      case "population-pyramid": {
        const pyramidData = normalized.map((row) => ({
          ...row,
          leftValue: -Math.abs(Number(row[firstSeries.key] ?? 0)),
          rightValue: Math.abs(Number(row[secondSeries.key] ?? 0))
        }));
        return (
          <BarChart data={pyramidData} layout="vertical" stackOffset="sign" margin={{ top: 8, right: 18, bottom: 2, left: 8 }}>
            <XAxis type="number" tick={axisTick} tickLine={false} axisLine={false} tickFormatter={numberLabel} />
            <YAxis type="category" dataKey="category" tick={axisTick} tickLine={false} axisLine={false} width={78} />
            {renderGrid()}
            {renderTooltip()}
            <Legend wrapperStyle={{ fontFamily: "inherit", fontSize: 10 }} />
            <Bar dataKey="leftValue" name={firstSeries.label} fill={seriesColor(0)} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="rightValue" name={secondSeries.label} fill={seriesColor(1)} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        );
      }
      case "lollipop":
        return (
          <ComposedChart data={chartData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
            {renderAxes(chartSeries)}
            <Bar dataKey={firstSeries.key} name={firstSeries.label} fill={seriesColor(0)} barSize={4} isAnimationActive={false} />
            <Scatter data={chartData} dataKey={firstSeries.key} name={firstSeries.label} legendType="none" fill={seriesColor(1)} isAnimationActive={false} />
          </ComposedChart>
        );
      default:
        return (
          <BarChart data={chartData} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
            {renderAxes(chartSeries)}
            {commonBars([firstSeries])}
          </BarChart>
        );
    }
  };

  return (
    <div
      className={styles.frame}
      data-design={designId}
      style={{
        height,
        "--chart-accent": palette.colors[0],
        "--chart-surface": palette.surface,
        "--chart-border": palette.border,
        "--chart-text": palette.text
      } as CSSProperties}
      dir="ltr"
    >
      {normalized.length === 0 ? (
        <div className={styles.empty}>برای نمایش نمودار، داده وارد کنید.</div>
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          {renderChart()}
        </ResponsiveContainer>
      )}
    </div>
  );
}
