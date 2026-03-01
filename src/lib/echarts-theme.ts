export const CHART_COLORS = {
  accent: "#8b7cf6",
  cyan: "#22d3ee",
  emerald: "#34d399",
  amber: "#fbbf24",
  rose: "#fb7185",
  blue: "#60a5fa",
  teal: "#2dd4bf",
  lavender: "#a78bfa",
  pink: "#f472b6",
  peach: "#fb923c",
} as const;

export const CHART_PALETTE = [
  CHART_COLORS.accent,
  CHART_COLORS.emerald,
  CHART_COLORS.cyan,
  CHART_COLORS.amber,
  CHART_COLORS.rose,
  CHART_COLORS.blue,
  CHART_COLORS.teal,
  CHART_COLORS.lavender,
  CHART_COLORS.pink,
  CHART_COLORS.peach,
];

export const CHART_TEXT = "#e2e2f0";
export const CHART_SUBTEXT = "#9a9ab8";
export const CHART_MUTED = "#3a3a58";

export const baseChartOption = {
  backgroundColor: "transparent",
  textStyle: { color: CHART_TEXT, fontFamily: "'Noto Sans JP', sans-serif" },
  tooltip: {
    backgroundColor: "#161624",
    borderColor: "#2a2a44",
    textStyle: { color: CHART_TEXT, fontSize: 12 },
  },
  grid: { top: 24, right: 16, bottom: 24, left: 48, containLabel: false },
  xAxis: {
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: { color: CHART_SUBTEXT, fontSize: 11 },
  },
  yAxis: {
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: { color: CHART_SUBTEXT, fontSize: 11 },
  },
};
