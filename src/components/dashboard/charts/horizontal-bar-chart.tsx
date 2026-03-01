"use client";

import ReactECharts from "echarts-for-react";
import { baseChartOption, CHART_COLORS } from "@/lib/echarts-theme";

interface HorizontalBarChartProps {
  labels: string[];
  values: number[];
  height?: number;
  color?: string;
  formatValue?: (v: number) => string;
}

export default function HorizontalBarChart({
  labels,
  values,
  height = 200,
  color = CHART_COLORS.accent,
  formatValue,
}: HorizontalBarChartProps) {
  const option = {
    ...baseChartOption,
    grid: { top: 8, right: 16, bottom: 8, left: 8, containLabel: true },
    xAxis: {
      ...baseChartOption.xAxis,
      type: "value",
      axisLabel: {
        ...baseChartOption.xAxis.axisLabel,
        formatter: formatValue || undefined,
      },
    },
    yAxis: {
      ...baseChartOption.yAxis,
      type: "category",
      data: labels,
      inverse: true,
      axisLabel: {
        ...baseChartOption.yAxis.axisLabel,
        width: 120,
        overflow: "truncate" as const,
      },
    },
    tooltip: {
      ...baseChartOption.tooltip,
      trigger: "axis",
      axisPointer: { type: "shadow" },
    },
    series: [
      {
        type: "bar",
        data: values,
        itemStyle: {
          color: {
            type: "linear",
            x: 0, y: 0, x2: 1, y2: 0,
            colorStops: [
              { offset: 0, color: color + "80" },
              { offset: 1, color },
            ],
          },
          borderRadius: [0, 4, 4, 0],
        },
        barMaxWidth: 20,
      },
    ],
  };

  return <ReactECharts option={option} style={{ height }} notMerge />;
}
