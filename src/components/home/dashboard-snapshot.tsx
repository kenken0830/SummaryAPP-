"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { formatCurrency, todayStr } from "@/lib/utils";
import { TrendingUp, ArrowRight, Loader2 } from "lucide-react";
import type { AggregatedStats } from "@/types";

export default function DashboardSnapshot() {
  const [stats, setStats] = useState<AggregatedStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);

    fetch(`/api/dashboard/events?date=${todayStr()}&mode=aggregated`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setStats(data);
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        setLoading(false);
      });

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  if (loading) {
    return (
      <div className="card p-4 mb-6 flex items-center justify-center animate-in">
        <Loader2 size={20} className="text-accent animate-spin" />
      </div>
    );
  }

  if (!stats) return null;

  const totalOutputs = Object.values(stats.outputs).reduce((s, v) => s + v, 0);
  const netProfit = stats.totalRevenue - stats.totalAdSpend;

  return (
    <Link href="/dashboard" className="group block mb-6 animate-in">
      <div className="card p-4 border border-border hover:border-border-glow transition-all duration-300">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp size={16} className="text-accent" />
            <span className="text-xs font-bold text-text">今日のサマリー</span>
            <span className="text-[10px] text-overlay hidden md:inline">
              Today&apos;s Summary
            </span>
          </div>
          <ArrowRight
            size={14}
            className="text-muted group-hover:text-accent group-hover:translate-x-1 transition-all"
          />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <p className="text-[10px] text-overlay uppercase tracking-wide">
              アウトプット
            </p>
            <p className="text-lg font-bold font-mono text-accent">
              {totalOutputs}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-overlay uppercase tracking-wide">
              売上
            </p>
            <p className="text-lg font-bold font-mono text-emerald">
              {formatCurrency(stats.totalRevenue)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-overlay uppercase tracking-wide">
              広告費
            </p>
            <p className="text-lg font-bold font-mono text-amber">
              {formatCurrency(stats.totalAdSpend)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-overlay uppercase tracking-wide">
              純利益
            </p>
            <p
              className={`text-lg font-bold font-mono ${netProfit >= 0 ? "text-emerald" : "text-rose"}`}
            >
              {formatCurrency(netProfit)}
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}
