"use client";

import ReactECharts from "echarts-for-react";
import { CHART_COLORS, CHART_TEXT } from "@/lib/echarts-theme";

interface MiniBarChartProps {
  values: number[];
  labels?: string[];
  height?: number;
  color?: string;
}

export default function MiniBarChart({
  values,
  labels,
  height = 120,
  color = CHART_COLORS.accent,
}: MiniBarChartProps) {
  const option = {
    backgroundColor: "transparent",
    grid: { top: 8, right: 8, bottom: labels ? 20 : 8, left: 8 },
    xAxis: {
      type: "category",
      data: labels ?? values.map((_, i) => i),
      show: !!labels,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: "#9a9ab8", fontSize: 10 },
    },
    yAxis: { type: "value", show: false },
    tooltip: {
      trigger: "axis",
      backgroundColor: "#161624",
      borderColor: "#2a2a44",
      textStyle: { color: CHART_TEXT, fontSize: 11 },
    },
    series: [
      {
        type: "bar",
        data: values,
        itemStyle: {
          color,
          borderRadius: [3, 3, 0, 0],
        },
        barMaxWidth: 24,
      },
    ],
  };

  return <ReactECharts option={option} style={{ height }} notMerge />;
}
