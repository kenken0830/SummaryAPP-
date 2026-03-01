"use client";

import { cn } from "@/lib/utils";

export type DashboardTab = "today" | "week" | "month";

interface TabSwitcherProps {
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
}

const tabs: { id: DashboardTab; label: string; sub: string }[] = [
  { id: "today", label: "今日", sub: "Today" },
  { id: "week", label: "週間", sub: "Week" },
  { id: "month", label: "月次", sub: "Month" },
];

export default function TabSwitcher({ activeTab, onTabChange }: TabSwitcherProps) {
  return (
    <div className="inline-flex items-center bg-surface-0 border border-border rounded-xl p-1 mb-6 animate-in">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={cn(
            "relative px-5 py-2 rounded-lg text-xs font-medium transition-all duration-200",
            activeTab === tab.id
              ? "bg-accent/15 text-accent shadow-sm"
              : "text-subtext hover:text-text hover:bg-surface-1/50",
          )}
        >
          <span>{tab.label}</span>
          <span className="hidden md:inline text-[10px] text-overlay ml-1.5">
            {tab.sub}
          </span>
        </button>
      ))}
    </div>
  );
}
