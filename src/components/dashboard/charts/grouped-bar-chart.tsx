"use client";

import ReactECharts from "echarts-for-react";
import { baseChartOption, CHART_COLORS } from "@/lib/echarts-theme";

interface GroupedBarChartProps {
  categories: string[];
  actual: number[];
  goal: number[];
  height?: number;
  actualColor?: string;
  goalColor?: string;
  formatValue?: (v: number) => string;
}

export default function GroupedBarChart({
  categories,
  actual,
  goal,
  height = 240,
  actualColor = CHART_COLORS.emerald,
  goalColor = CHART_COLORS.accent,
  formatValue,
}: GroupedBarChartProps) {
  const option = {
    ...baseChartOption,
    grid: { top: 32, right: 16, bottom: 8, left: 8, containLabel: true },
    xAxis: {
      ...baseChartOption.xAxis,
      type: "category",
      data: categories,
      axisLabel: {
        ...baseChartOption.xAxis.axisLabel,
        rotate: categories.length > 5 ? 30 : 0,
        width: 80,
        overflow: "truncate" as const,
      },
    },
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
    legend: {
      top: 0,
      right: 0,
      textStyle: { color: baseChartOption.textStyle.color, fontSize: 10 },
      itemWidth: 10,
      itemHeight: 10,
    },
    series: [
      {
        name: "実績",
        type: "bar",
        data: actual,
        itemStyle: { color: actualColor, borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 24,
      },
      {
        name: "目標",
        type: "bar",
        data: goal,
        itemStyle: { color: goalColor, opacity: 0.4, borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 24,
      },
    ],
  };

  return <ReactECharts option={option} style={{ height }} notMerge />;
}
