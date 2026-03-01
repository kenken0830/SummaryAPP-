"use client";

import Card from "@/components/ui/card";
import StatCard from "@/components/ui/stat-card";
import ProgressBar from "@/components/ui/progress-bar";
import Badge from "@/components/ui/badge";
import ChartPanel from "@/components/dashboard/charts/chart-panel";
import LineChart from "@/components/dashboard/charts/line-chart";
import StackedBarChart from "@/components/dashboard/charts/stacked-bar-chart";
import HorizontalBarChart from "@/components/dashboard/charts/horizontal-bar-chart";
import { formatCurrency, formatDate } from "@/lib/utils";
import { OUTPUT_CATEGORIES } from "@/lib/constants";
import { ChevronRight } from "lucide-react";
import type { WeekStats } from "@/types";

interface WeekSectionProps {
  data: WeekStats;
}

function shortDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function WeekSection({ data }: WeekSectionProps) {
  const totalOutputs = Object.values(data.totals.outputs).reduce(
    (s, v) => s + v,
    0,
  );

  const goalMap: Record<string, number> = {};
  (data.goals ?? []).forEach((g) => {
    goalMap[g.category] = g.count;
  });

  // --- Chart data derivation ---
  const dates = data.days.map((d) => shortDate(d.date));
  const revenueByDay = data.days.map((d) => d.totalRevenue);

  // Stacked bar: outputs by category
  const allCats = new Set<string>();
  data.days.forEach((d) => d.done.forEach((o) => allCats.add(o.category)));
  const categories = Array.from(allCats);
  const stackedData: Record<string, number[]> = {};
  for (const cat of categories) {
    stackedData[cat] = data.days.map((d) => {
      const entry = d.done.find((o) => o.category === cat);
      return entry?.count ?? 0;
    });
  }

  // Horizontal bar: revenue by category, sorted desc
  const revEntries = Object.entries(data.totals.revenue).sort(
    (a, b) => b[1] - a[1],
  );
  const revLabels = revEntries.map(([cat]) => cat);
  const revValues = revEntries.map(([, amount]) => amount);

  return (
    <>
      {/* Date range */}
      <p className="text-xs text-subtext mb-4 animate-in">
        {formatDate(data.weekStart)} – {formatDate(data.weekEnd)}
      </p>

      {/* Summary stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6 animate-in stagger-1">
        <StatCard label="週間アウトプット" value={totalOutputs} accent="lavender" />
        <StatCard
          label="週間売上"
          value={formatCurrency(data.totals.totalRevenue)}
          accent="emerald"
        />
        <StatCard
          label="週間広告費"
          value={formatCurrency(data.totals.totalAdSpend)}
          accent="amber"
        />
      </div>

      {/* Charts */}
      {data.days.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6 animate-in stagger-2">
          <ChartPanel title="日別売上推移" subtitle="Daily Revenue">
            <LineChart
              dates={dates}
              values={revenueByDay}
              height={240}
              formatValue={(v) => `¥${(v / 1000).toFixed(0)}k`}
            />
          </ChartPanel>

          <ChartPanel title="日別アウトプット" subtitle="Daily Outputs by Category">
            <StackedBarChart
              dates={dates}
              categories={categories}
              data={stackedData}
              height={240}
            />
          </ChartPanel>
        </div>
      )}

      {revLabels.length > 0 && (
        <div className="mb-6 animate-in stagger-3">
          <ChartPanel title="チャネル別売上ランキング" subtitle="Revenue by Channel">
            <HorizontalBarChart
              labels={revLabels}
              values={revValues}
              height={Math.max(120, revLabels.length * 32 + 40)}
              formatValue={(v) => `¥${v.toLocaleString()}`}
            />
          </ChartPanel>
        </div>
      )}

      {/* Weekly goals table */}
      <Card className="mb-6 animate-in stagger-4">
        <h3 className="text-sm font-bold mb-4 text-text">週間目標 進捗</h3>
        <div className="space-y-3">
          {OUTPUT_CATEGORIES.map((cat) => {
            const goal = goalMap[cat] ?? 0;
            const actual = data.totals.outputs[cat] ?? 0;
            const pct = goal > 0 ? Math.round((actual / goal) * 100) : 0;
            const isOver = actual >= goal && goal > 0;

            return (
              <div key={cat} className="group">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-subtext truncate max-w-[50%]">
                    {cat}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-text">
                      {actual}
                      <span className="text-muted"> / {goal}</span>
                    </span>
                    {isOver && <Badge variant="success">達成</Badge>}
                  </div>
                </div>
                <ProgressBar
                  value={pct}
                  accent={isOver ? "emerald" : pct > 50 ? "accent" : "amber"}
                />
              </div>
            );
          })}
        </div>
      </Card>

      {/* Daily breakdown */}
      <Card className="animate-in stagger-5">
        <h3 className="text-sm font-bold mb-4 text-text">日別推移</h3>
        {data.days.length > 0 ? (
          <div className="space-y-2">
            {data.days.map((day) => {
              const dayOutputs = day.done.reduce((s, d) => s + d.count, 0);
              return (
                <div
                  key={day.date}
                  className="flex items-center justify-between py-2 px-3 rounded-lg bg-surface-0/50 hover:bg-surface-1/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <ChevronRight size={14} className="text-muted" />
                    <span className="text-xs font-medium text-text">
                      {formatDate(day.date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-subtext">
                      出力: <span className="font-mono text-accent">{dayOutputs}</span>
                    </span>
                    <span className="text-xs text-subtext">
                      売上:{" "}
                      <span className="font-mono text-emerald">
                        {formatCurrency(day.totalRevenue)}
                      </span>
                    </span>
                    <span className="text-xs text-subtext">
                      広告:{" "}
                      <span className="font-mono text-amber">
                        {formatCurrency(day.totalAdSpend)}
                      </span>
                    </span>
                  </div>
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
