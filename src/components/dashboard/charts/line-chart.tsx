"use client";

import ReactECharts from "echarts-for-react";
import { baseChartOption, CHART_COLORS, CHART_SUBTEXT } from "@/lib/echarts-theme";

interface LineChartProps {
  dates: string[];
  values: number[];
  goalValues?: number[];
  height?: number;
  color?: string;
  goalColor?: string;
  formatValue?: (v: number) => string;
}

export default function LineChart({
  dates,
  values,
  goalValues,
  height = 240,
  color = CHART_COLORS.emerald,
  goalColor = CHART_SUBTEXT,
  formatValue,
}: LineChartProps) {
  const series: object[] = [
    {
      type: "line",
      data: values,
      smooth: true,
      symbol: "circle",
      symbolSize: 6,
      lineStyle: { color, width: 2 },
      itemStyle: { color },
      areaStyle: {
        color: {
          type: "linear",
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: color + "30" },
            { offset: 1, color: color + "05" },
          ],
        },
      },
    },
  ];

  if (goalValues) {
    series.push({
      type: "line",
      data: goalValues,
      lineStyle: { color: goalColor, width: 1.5, type: "dashed" as const },
      symbol: "none",
      itemStyle: { color: goalColor },
    });
  }

  const option = {
    ...baseChartOption,
    xAxis: { ...baseChartOption.xAxis, type: "category", data: dates },
    yAxis: {
      ...baseChartOption.yAxis,
      type: "value",
      axisLabel: {
        ...baseChartOption.yAxis.axisLabel,
        formatter: formatValue || undefined,
      },
    },
    tooltip: {
      ...baseChartOption.tooltip,
      trigger: "axis",
    },
    series,
  };

  return <ReactECharts option={option} style={{ height }} notMerge />;
}
