"use client";

import Card from "@/components/ui/card";
import StatCard from "@/components/ui/stat-card";
import ProgressBar from "@/components/ui/progress-bar";
import ChartPanel from "@/components/dashboard/charts/chart-panel";
import LineChart from "@/components/dashboard/charts/line-chart";
import GroupedBarChart from "@/components/dashboard/charts/grouped-bar-chart";
import HorizontalBarChart from "@/components/dashboard/charts/horizontal-bar-chart";
import { formatCurrency } from "@/lib/utils";
import { Zap } from "lucide-react";
import type { MonthStats } from "@/types";

interface MonthSectionProps {
  data: MonthStats;
}

function shortDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function MonthSection({ data }: MonthSectionProps) {
  const revenueTarget = data.target?.revenueTarget ?? 0;
  const currentRevenue = data.totals.totalRevenue;
  const revenuePct =
    revenueTarget > 0
      ? Math.round((currentRevenue / revenueTarget) * 100)
      : 0;
  const isOnTrack = data.forecast >= revenueTarget && revenueTarget > 0;

  // --- Chart data derivation ---

  // Chart 1: Cumulative revenue line + target pace
  const dates = data.days.map((d) => shortDate(d.date));
  const cumulativeRevenue = data.days.reduce((acc, d, i) => {
    acc.push((acc[i - 1] ?? 0) + d.totalRevenue);
    return acc;
  }, [] as number[]);
  const paceValues = revenueTarget > 0
    ? data.days.map((_, i) =>
        Math.round(((i + 1) / data.daysInMonth) * revenueTarget),
      )
    : undefined;

  // Chart 2: Category actual vs goal
  const revCategories = Object.keys(data.totals.revenue);
  const actualValues = revCategories.map((c) => data.totals.revenue[c]);
  const goalValues = revCategories.map(
    (c) => data.target?.mix?.find((m) => m.category === c)?.amount ?? 0,
  );
  const hasGoals = goalValues.some((v) => v > 0);

  // Chart 3: Category mix horizontal bar (sorted desc)
  const mixEntries = Object.entries(data.totals.revenue).sort(
    (a, b) => b[1] - a[1],
  );
  const mixLabels = mixEntries.map(([cat]) => cat);
  const mixValues = mixEntries.map(([, amount]) => amount);

  return (
    <>
      {/* Month label */}
      <p className="text-xs text-subtext mb-4 animate-in">{data.month}</p>

      {/* Revenue target big progress */}
      <Card
        className="mb-6 animate-in stagger-1"
        glow={isOnTrack ? "emerald" : undefined}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-text">月間売上目標</h3>
          <span className="text-xs font-mono text-subtext">{revenuePct}%</span>
        </div>
        <ProgressBar
          value={revenuePct}
          accent={
            revenuePct >= 100
              ? "emerald"
              : revenuePct >= 60
                ? "accent"
                : "amber"
          }
          className="h-3 mb-3"
        />
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold font-mono text-emerald">
            {formatCurrency(currentRevenue)}
          </span>
          <span className="text-sm text-subtext">
            / {formatCurrency(revenueTarget)}
          </span>
        </div>
      </Card>

      {/* Forecast panel */}
      <Card className="mb-6 animate-in stagger-2">
        <div className="flex items-center gap-2 mb-4">
          <Zap size={16} className="text-amber" />
          <h3 className="text-sm font-bold text-text">予測パネル</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard
            label="日次平均"
            value={formatCurrency(data.dailyAverage)}
            accent="cyan"
          />
          <StatCard
            label="月末予測"
            value={formatCurrency(data.forecast)}
            accent={isOnTrack ? "emerald" : "amber"}
            subtitle={isOnTrack ? "目標達成見込み" : "目標未達見込み"}
          />
          <StatCard
            label="経過日数"
            value={`${data.daysElapsed} / ${data.daysInMonth}`}
            accent="lavender"
          />
          <StatCard
            label="広告費合計"
            value={formatCurrency(data.totals.totalAdSpend)}
            accent="rose"
          />
        </div>
      </Card>

      {/* Charts */}
      {data.days.length > 0 && (
        <div className="space-y-4 mb-6 animate-in stagger-3">
          {/* Cumulative revenue + target pace */}
          <ChartPanel title="累計売上推移" subtitle="Cumulative Revenue vs Target Pace">
            <LineChart
              dates={dates}
              values={cumulativeRevenue}
              goalValues={paceValues}
              height={280}
              formatValue={(v) => `¥${(v / 1000).toFixed(0)}k`}
            />
          </ChartPanel>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Category actual vs goal */}
            {hasGoals && (
              <ChartPanel title="カテゴリ別 実績 vs 目標" subtitle="Actual vs Goal">
                <GroupedBarChart
                  categories={revCategories}
                  actual={actualValues}
                  goal={goalValues}
                  height={240}
                  formatValue={(v) => `¥${(v / 1000).toFixed(0)}k`}
                />
              </ChartPanel>
            )}

            {/* Category mix */}
            {mixLabels.length > 0 && (
              <ChartPanel title="カテゴリ構成比" subtitle="Revenue Mix">
                <HorizontalBarChart
                  labels={mixLabels}
                  values={mixValues}
                  height={Math.max(120, mixLabels.length * 32 + 40)}
                  formatValue={(v) => `¥${v.toLocaleString()}`}
                />
              </ChartPanel>
            )}
          </div>
        </div>
      )}

      {/* Revenue category breakdown */}
      <Card className="animate-in stagger-4">
        <h3 className="text-sm font-bold mb-4 text-text">収益カテゴリ別</h3>
        {Object.keys(data.totals.revenue).length > 0 ? (
          <div className="space-y-3">
            {Object.entries(data.totals.revenue).map(([cat, amount]) => {
              const mixEntry = data.target?.mix?.find(
                (m) => m.category === cat,
              );
              const catTarget = mixEntry?.amount ?? 0;
              const catPct =
                catTarget > 0 ? Math.round((amount / catTarget) * 100) : 0;

              return (
                <div key={cat}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-subtext">{cat}</span>
                    <span className="text-xs font-mono text-text">
                      {formatCurrency(amount)}
                      {catTarget > 0 && (
                        <span className="text-muted">
                          {" "}
                          / {formatCurrency(catTarget)}
                        </span>
                      )}
                    </span>
                  </div>
                  {catTarget > 0 && (
                    <ProgressBar
                      value={catPct}
                      accent={catPct >= 100 ? "emerald" : "cyan"}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted text-center py-4">データなし</p>
        )}
      </Card>
    </>
  );
}
