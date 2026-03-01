"use client";

import ReactECharts from "echarts-for-react";
import { CHART_COLORS, CHART_TEXT } from "@/lib/echarts-theme";

interface MiniLineChartProps {
  values: number[];
  labels?: string[];
  height?: number;
  color?: string;
}

export default function MiniLineChart({
  values,
  labels,
  height = 120,
  color = CHART_COLORS.emerald,
}: MiniLineChartProps) {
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
        type: "line",
        data: values,
        smooth: true,
        symbol: "none",
        lineStyle: { color, width: 2 },
        areaStyle: {
          color: {
            type: "linear",
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: color + "40" },
              { offset: 1, color: color + "05" },
            ],
          },
        },
      },
    ],
  };

  return <ReactECharts option={option} style={{ height }} notMerge />;
}
