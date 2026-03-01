"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Card from "@/components/ui/card";
import StatCard from "@/components/ui/stat-card";
import Badge from "@/components/ui/badge";
import Skeleton from "@/components/ui/skeleton";
import ChartPanel from "@/components/dashboard/charts/chart-panel";
import MiniLineChart from "@/components/dashboard/charts/mini-line-chart";
import MiniBarChart from "@/components/dashboard/charts/mini-bar-chart";
import DailyLogForm from "@/components/dashboard/daily-log-form";
import { formatCurrency, todayStr } from "@/lib/utils";
import { Check, X } from "lucide-react";
import type { AggregatedStats, FunnelItem, BaseKpi, TimeseriesPoint, OutputDTO, RevenueDTO, DailyLogDTO, BreakdownResponse } from "@/types";

interface TodaySectionProps {
  stats: AggregatedStats | null;
  funnel: FunnelItem[];
  baseKpi: BaseKpi[];
  onDataChanged: () => void;
}

function shortDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + "T12:00:00");
  d.setDate(d.getDate() + n);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function TodaySection({ stats, funnel, baseKpi, onDataChanged }: TodaySectionProps) {
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [timeseries, setTimeseries] = useState<TimeseriesPoint[]>([]);
  const [breakdown, setBreakdown] = useState<BreakdownResponse | null>(null);
  const [loadingCharts, setLoadingCharts] = useState(true);
  const [loadingForm, setLoadingForm] = useState(true);
  const [saving, setSaving] = useState(false);
  const prevDateRef = useRef(selectedDate);

  const totalOutputs = stats
    ? Object.values(stats.outputs).reduce((s, v) => s + v, 0)
    : 0;
  const totalRevenue = stats?.totalRevenue ?? 0;
  const totalAdSpend = stats?.totalAdSpend ?? 0;
  const netProfit = totalRevenue - totalAdSpend;

  // Fetch 7-day timeseries for charts
  const fetchTimeseries = useCallback(async (date: string) => {
    setLoadingCharts(true);
    try {
      const from = addDays(date, -6);
      const res = await fetch(`/api/dashboard/timeseries?from=${from}&to=${date}`);
      if (res.ok) {
        setTimeseries(await res.json());
      }
    } catch {
      // silently ignore
    } finally {
      setLoadingCharts(false);
    }
  }, []);

  // Fetch breakdown for form
  const fetchBreakdown = useCallback(async (date: string) => {
    setLoadingForm(true);
    try {
      const res = await fetch(`/api/dashboard/breakdown?date=${date}`);
      if (res.ok) {
        setBreakdown(await res.json());
      }
    } catch {
      // silently ignore
    } finally {
      setLoadingForm(false);
    }
  }, []);

  useEffect(() => {
    fetchTimeseries(selectedDate);
    fetchBreakdown(selectedDate);
  }, [selectedDate, fetchTimeseries, fetchBreakdown]);

  const handleSave = async (dto: DailyLogDTO) => {
    setSaving(true);
    try {
      const res = await fetch("/api/dashboard/daily-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dto),
      });
      if (res.ok) {
        // Refetch breakdown + timeseries after save
        await Promise.all([fetchBreakdown(selectedDate), fetchTimeseries(selectedDate)]);
        onDataChanged();
      }
    } finally {
      setSaving(false);
    }
  };

  // Convert breakdown to form DTOs
  const formOutputs: OutputDTO[] = (breakdown?.outputs ?? []).map((o) => ({
    tempId: crypto.randomUUID(),
    category: o.category,
    count: o.count,
  }));
  const formRevenues: RevenueDTO[] = (breakdown?.revenue ?? []).map((r) => ({
    tempId: crypto.randomUUID(),
    category: r.category,
    amount: r.amount,
  }));

  // Chart data from timeseries
  const chartLabels = timeseries.map((p) => shortDate(p.date));
  const chartRevenue = timeseries.map((p) => p.totalRevenue);
  const chartOutputs = timeseries.map((p) =>
    Object.values(p.outputs).reduce((s, v) => s + v, 0),
  );

  return (
    <>
      {/* Date Picker */}
      <div className="mb-4 animate-in">
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="bg-deep border border-border rounded-lg px-3 py-2 text-sm text-text focus:border-accent/50 outline-none transition-colors"
        />
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6 animate-in stagger-1">
        <StatCard label="アウトプット" value={totalOutputs} accent="lavender" />
        <StatCard label="売上" value={formatCurrency(totalRevenue)} accent="emerald" />
        <StatCard label="広告費" value={formatCurrency(totalAdSpend)} accent="amber" />
        <StatCard
          label="純利益"
          value={formatCurrency(netProfit)}
          accent={netProfit >= 0 ? "green" : "red"}
          subtitle={netProfit >= 0 ? "黒字" : "赤字"}
        />
      </div>

      {/* Mini Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 animate-in stagger-2">
        {loadingCharts ? (
          <>
            <Skeleton className="h-[160px]" />
            <Skeleton className="h-[160px]" />
          </>
        ) : (
          <>
            <ChartPanel title="7日間 売上推移" subtitle="Revenue Trend">
              <MiniLineChart values={chartRevenue} labels={chartLabels} />
            </ChartPanel>
            <ChartPanel title="7日間 アウトプット数" subtitle="Output Count">
              <MiniBarChart values={chartOutputs} labels={chartLabels} />
            </ChartPanel>
          </>
        )}
      </div>

      {/* Daily Log Form */}
      <div className="animate-in stagger-3">
        {loadingForm ? (
          <div className="space-y-4 mb-6">
            <Skeleton className="h-[200px]" />
            <Skeleton className="h-[200px]" />
            <Skeleton className="h-[100px]" />
          </div>
        ) : (
          <DailyLogForm
            key={selectedDate}
            date={selectedDate}
            initialOutputs={formOutputs}
            initialRevenues={formRevenues}
            initialNotes={breakdown?.notes ?? ""}
            onSave={handleSave}
            saving={saving}
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Output breakdown */}
        <Card className="animate-in stagger-4">
          <h3 className="text-sm font-bold mb-3 text-text">アウトプット内訳</h3>
          {stats && Object.keys(stats.outputs).length > 0 ? (
            <div className="space-y-2">
              {Object.entries(stats.outputs).map(([cat, count]) => (
                <div
                  key={cat}
                  className="flex items-center justify-between py-1.5 border-b border-border/30 last:border-0"
                >
                  <span className="text-xs text-subtext">{cat}</span>
                  <Badge variant="info">{count}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted py-4 text-center">データなし</p>
          )}
        </Card>

        {/* Revenue breakdown */}
        <Card className="animate-in stagger-5">
          <h3 className="text-sm font-bold mb-3 text-text">収益内訳</h3>
          {stats && Object.keys(stats.revenue).length > 0 ? (
            <div className="space-y-2">
              {Object.entries(stats.revenue).map(([cat, amount]) => (
                <div
                  key={cat}
                  className="flex items-center justify-between py-1.5 border-b border-border/30 last:border-0"
                >
                  <span className="text-xs text-subtext">{cat}</span>
                  <span className="text-xs font-mono text-emerald">
                    {formatCurrency(amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted py-4 text-center">データなし</p>
          )}
        </Card>

        {/* Funnel checklist */}
        <Card className="animate-in stagger-6">
          <h3 className="text-sm font-bold mb-3 text-text">ファネルチェック</h3>
          {funnel.length > 0 ? (
            <div className="space-y-2">
              {funnel.map((item, i) => (
                <div key={i} className="flex items-center gap-2.5 py-1.5">
                  {item.done ? (
                    <div className="w-5 h-5 rounded-full bg-emerald/15 flex items-center justify-center">
                      <Check size={12} className="text-emerald" />
                    </div>
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-surface-1 flex items-center justify-center">
                      <X size={12} className="text-muted" />
                    </div>
                  )}
                  <span className="text-xs text-subtext">{item.step}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted py-4 text-center">未設定</p>
          )}
        </Card>

        {/* Base KPI */}
        <Card className="animate-in stagger-7">
          <h3 className="text-sm font-bold mb-3 text-text">ベースKPI</h3>
          {baseKpi.length > 0 ? (
            <div className="space-y-2">
              {baseKpi.map((kpi, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between py-1.5 border-b border-border/30 last:border-0"
                >
                  <span className="text-xs text-subtext">{kpi.metric}</span>
                  <span className="text-xs font-mono text-accent">{kpi.value}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted py-4 text-center">未設定</p>
          )}
        </Card>
      </div>
    </>
  );
}
