"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import TabSwitcher, { type DashboardTab } from "@/components/dashboard/tab-switcher";
import TodaySection from "@/components/dashboard/today-section";
import WeekSection from "@/components/dashboard/week-section";
import MonthSection from "@/components/dashboard/month-section";
import Card from "@/components/ui/card";
import Button from "@/components/ui/button";
import { TodaySkeleton, WeekSkeleton, MonthSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { RefreshCw, AlertCircle, Settings, FileText } from "lucide-react";
import { todayStr } from "@/lib/utils";
import type { AggregatedStats, FunnelItem, BaseKpi, WeekStats, MonthStats } from "@/types";

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("today");

  // Today data
  const [todayStats, setTodayStats] = useState<AggregatedStats | null>(null);
  const [funnel, setFunnel] = useState<FunnelItem[]>([]);
  const [baseKpi, setBaseKpi] = useState<BaseKpi[]>([]);

  // Week data
  const [weekData, setWeekData] = useState<WeekStats | null>(null);

  // Month data
  const [monthData, setMonthData] = useState<MonthStats | null>(null);

  // Shared
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetchedRef = useRef<Set<DashboardTab>>(new Set());

  // Read initial tab from URL hash
  useEffect(() => {
    const hash = window.location.hash.replace("#", "") as DashboardTab;
    if (hash === "week" || hash === "month") setActiveTab(hash);
  }, []);

  const fetchTabData = useCallback(
    async (tab: DashboardTab, force = false) => {
      if (fetchedRef.current.has(tab) && !force) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const opts = { signal: controller.signal };

        if (tab === "today") {
          const today = todayStr();
          const [aggRes, funnelRes, kpiRes] = await Promise.all([
            fetch(`/api/dashboard/events?date=${today}&mode=aggregated`, opts),
            fetch(`/api/dashboard/events?date=${today}&mode=funnel`, opts),
            fetch(`/api/dashboard/events?date=${today}&mode=base_kpi`, opts),
          ]);
          clearTimeout(timer);
          if (!aggRes.ok) throw new Error("データ取得に失敗しました");

          const aggData = await aggRes.json();
          const funnelData = await funnelRes.json();
          const kpiData = await kpiRes.json();

          setTodayStats(aggData);
          setFunnel(Array.isArray(funnelData) ? funnelData : funnelData.items ?? []);
          setBaseKpi(Array.isArray(kpiData) ? kpiData : kpiData.items ?? []);
        } else if (tab === "week") {
          const res = await fetch("/api/dashboard/stats?type=week", opts);
          clearTimeout(timer);
          if (!res.ok) throw new Error("データ取得に失敗しました");
          setWeekData(await res.json());
        } else {
          const res = await fetch("/api/dashboard/stats?type=month", opts);
          clearTimeout(timer);
          if (!res.ok) throw new Error("データ取得に失敗しました");
          setMonthData(await res.json());
        }

        fetchedRef.current = new Set(fetchedRef.current).add(tab);
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") {
          setError("サーバーに接続できません（タイムアウト）");
        } else {
          setError(e instanceof Error ? e.message : "エラーが発生しました");
        }
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    fetchTabData(activeTab);
  }, [activeTab, fetchTabData]);

  const handleTabChange = (tab: DashboardTab) => {
    setActiveTab(tab);
    window.history.replaceState(null, "", `/dashboard#${tab}`);
  };

  const handleRefresh = () => {
    fetchTabData(activeTab, true);
  };

  const handleDataChanged = useCallback(() => {
    fetchedRef.current.delete("today");
    fetchTabData("today", true);
  }, [fetchTabData]);

  return (
    <>
      <PageHeader title="ダッシュボード">
        <div className="flex items-center gap-1.5">
          <Link href="/dashboard/settings">
            <Button variant="ghost" size="sm" title="設定">
              <Settings size={14} />
            </Button>
          </Link>
          <Link href="/dashboard/update">
            <Button variant="ghost" size="sm" title="ログ更新">
              <FileText size={14} />
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={handleRefresh}>
            <RefreshCw size={14} className="mr-1.5" />
            更新
          </Button>
        </div>
      </PageHeader>

      <TabSwitcher activeTab={activeTab} onTabChange={handleTabChange} />

      <div key={activeTab}>
        {/* Error banner (shown above content if cached data exists) */}
        {error && (
          <div className="flex items-center gap-3 p-3 mb-4 rounded-lg bg-rose/10 border border-rose/20">
            <AlertCircle size={16} className="text-rose shrink-0" />
            <span className="text-xs text-rose flex-1">{error}</span>
            <Button variant="ghost" size="sm" onClick={handleRefresh}>
              再試行
            </Button>
          </div>
        )}

        {/* Skeleton loading */}
        {loading && !error && (
          <>
            {activeTab === "today" && <TodaySkeleton />}
            {activeTab === "week" && <WeekSkeleton />}
            {activeTab === "month" && <MonthSkeleton />}
          </>
        )}

        {/* Content (show even with errors if data is cached) */}
        {!loading && (
          <>
            {activeTab === "today" && (
              <TodaySection stats={todayStats} funnel={funnel} baseKpi={baseKpi} onDataChanged={handleDataChanged} />
            )}
            {activeTab === "week" && weekData && <WeekSection data={weekData} />}
            {activeTab === "month" && monthData && <MonthSection data={monthData} />}
          </>
        )}
      </div>
    </>
  );
}
