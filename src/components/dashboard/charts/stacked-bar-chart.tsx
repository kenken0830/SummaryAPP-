"use client";

import ReactECharts from "echarts-for-react";
import { baseChartOption, CHART_PALETTE } from "@/lib/echarts-theme";

interface StackedBarChartProps {
  dates: string[];
  categories: string[];
  data: Record<string, number[]>;
  height?: number;
}

export default function StackedBarChart({
  dates,
  categories,
  data,
  height = 240,
}: StackedBarChartProps) {
  const series = categories.map((cat, i) => ({
    name: cat,
    type: "bar" as const,
    stack: "total",
    data: data[cat] ?? [],
    itemStyle: { color: CHART_PALETTE[i % CHART_PALETTE.length] },
    barMaxWidth: 32,
  }));

  const option = {
    ...baseChartOption,
    xAxis: { ...baseChartOption.xAxis, type: "category", data: dates },
    yAxis: { ...baseChartOption.yAxis, type: "value" },
    tooltip: {
      ...baseChartOption.tooltip,
      trigger: "axis",
    },
    legend: {
      show: categories.length <= 8,
      bottom: 0,
      textStyle: { color: baseChartOption.textStyle.color, fontSize: 10 },
      itemWidth: 10,
      itemHeight: 10,
    },
    grid: { ...baseChartOption.grid, bottom: categories.length <= 8 ? 40 : 24 },
    series,
  };

  return <ReactECharts option={option} style={{ height }} notMerge />;
}
