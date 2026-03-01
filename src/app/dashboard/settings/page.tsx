"use client";

import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import { OUTPUT_CATEGORIES, REVENUE_CATEGORIES } from "@/lib/constants";
import { Save, Loader2, Check, AlertCircle, Trash2, Plus } from "lucide-react";

export default function DashboardSettingsPage() {
  // Weekly goals state
  const [goals, setGoals] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    OUTPUT_CATEGORIES.forEach((cat) => (init[cat] = 0));
    return init;
  });
  const [goalsSaving, setGoalsSaving] = useState(false);
  const [goalsSuccess, setGoalsSuccess] = useState(false);
  const [goalsError, setGoalsError] = useState<string | null>(null);

  // Monthly targets state
  const [revenueTarget, setRevenueTarget] = useState<number>(0);
  const [mix, setMix] = useState<{ category: string; amount: number }[]>([
    { category: REVENUE_CATEGORIES[0], amount: 0 },
  ]);
  const [targetSaving, setTargetSaving] = useState(false);
  const [targetSuccess, setTargetSuccess] = useState(false);
  const [targetError, setTargetError] = useState<string | null>(null);

  // Load current settings
  const loadSettings = useCallback(async () => {
    try {
      const [goalsRes, targetRes] = await Promise.all([
        fetch("/api/dashboard/goals"),
        fetch("/api/dashboard/targets"),
      ]);
      if (goalsRes.ok) {
        const data = await goalsRes.json();
        if (data.goals) {
          const loaded: Record<string, number> = {};
          OUTPUT_CATEGORIES.forEach((cat) => (loaded[cat] = 0));
          (data.goals as { category: string; count: number }[]).forEach(
            (g) => {
              if (g.category in loaded) loaded[g.category] = g.count;
            }
          );
          setGoals(loaded);
        }
      }
      if (targetRes.ok) {
        const data = await targetRes.json();
        if (data.revenueTarget != null) setRevenueTarget(data.revenueTarget);
        if (data.mix) setMix(data.mix);
      }
    } catch {
      // silently fail on load
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function saveGoals() {
    setGoalsSaving(true);
    setGoalsError(null);
    setGoalsSuccess(false);
    try {
      const body = OUTPUT_CATEGORIES.map((cat) => ({
        category: cat,
        count: goals[cat] ?? 0,
      }));
      const res = await fetch("/api/dashboard/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goals: body }),
      });
      if (!res.ok) throw new Error("保存に失敗しました");
      setGoalsSuccess(true);
      setTimeout(() => setGoalsSuccess(false), 3000);
    } catch (e) {
      setGoalsError(e instanceof Error ? e.message : "エラー");
    } finally {
      setGoalsSaving(false);
    }
  }

  async function saveTargets() {
    setTargetSaving(true);
    setTargetError(null);
    setTargetSuccess(false);
    try {
      const res = await fetch("/api/dashboard/targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revenueTarget, mix }),
      });
      if (!res.ok) throw new Error("保存に失敗しました");
      setTargetSuccess(true);
      setTimeout(() => setTargetSuccess(false), 3000);
    } catch (e) {
      setTargetError(e instanceof Error ? e.message : "エラー");
    } finally {
      setTargetSaving(false);
    }
  }

  function addMixEntry() {
    const usedCats = new Set(mix.map((m) => m.category));
    const next = REVENUE_CATEGORIES.find((c) => !usedCats.has(c));
    if (next) {
      setMix([...mix, { category: next, amount: 0 }]);
    }
  }

  function removeMixEntry(index: number) {
    setMix(mix.filter((_, i) => i !== index));
  }

  function updateMix(index: number, field: "category" | "amount", value: string | number) {
    setMix(
      mix.map((m, i) =>
        i === index ? { ...m, [field]: field === "amount" ? Number(value) : value } : m
      )
    );
  }

  return (
    <>
      <PageHeader
        title="設定"
        subtitle="週間目標・月間ターゲットの管理"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Goals */}
        <Card className="animate-in stagger-1">
          <h3 className="text-sm font-bold mb-4 text-text">週間目標</h3>
          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
            {OUTPUT_CATEGORIES.map((cat) => (
              <div key={cat} className="flex items-center gap-3">
                <span className="text-xs text-subtext flex-1 truncate min-w-0">
                  {cat}
                </span>
                <Input
                  type="number"
                  min={0}
                  value={goals[cat]}
                  onChange={(e) =>
                    setGoals({ ...goals, [cat]: Number(e.target.value) })
                  }
                  className="!w-20 text-center"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 mt-5 pt-4 border-t border-border/30">
            <Button onClick={saveGoals} disabled={goalsSaving} size="sm">
              {goalsSaving ? (
                <Loader2 size={14} className="mr-1.5 animate-spin" />
              ) : (
                <Save size={14} className="mr-1.5" />
              )}
              保存
            </Button>
            {goalsSuccess && (
              <Badge variant="success">
                <Check size={12} className="mr-1" />
                保存完了
              </Badge>
            )}
            {goalsError && (
              <span className="text-xs text-rose flex items-center gap-1">
                <AlertCircle size={12} />
                {goalsError}
              </span>
            )}
          </div>
        </Card>

        {/* Monthly Targets */}
        <Card className="animate-in stagger-2">
          <h3 className="text-sm font-bold mb-4 text-text">月間ターゲット</h3>

          <Input
            label="月間売上目標（円）"
            type="number"
            min={0}
            value={revenueTarget}
            onChange={(e) => setRevenueTarget(Number(e.target.value))}
          />

          <div className="mt-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] text-overlay tracking-wide uppercase">
                カテゴリ別ミックス
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={addMixEntry}
                disabled={mix.length >= REVENUE_CATEGORIES.length}
              >
                <Plus size={12} className="mr-1" />
                追加
              </Button>
            </div>

            <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
              {mix.map((entry, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="flex-1">
                    <select
                      className="bg-deep border border-border rounded-lg px-3 py-2 text-xs text-text focus:border-accent/50 outline-none w-full transition-colors"
                      value={entry.category}
                      onChange={(e) =>
                        updateMix(i, "category", e.target.value)
                      }
                    >
                      {REVENUE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    value={entry.amount}
                    onChange={(e) =>
                      updateMix(i, "amount", e.target.value)
                    }
                    className="!w-28"
                    placeholder="金額"
                  />
                  <button
                    onClick={() => removeMixEntry(i)}
                    className="p-2 text-muted hover:text-rose transition-colors rounded-lg hover:bg-rose/10"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 mt-5 pt-4 border-t border-border/30">
            <Button onClick={saveTargets} disabled={targetSaving} size="sm">
              {targetSaving ? (
                <Loader2 size={14} className="mr-1.5 animate-spin" />
              ) : (
                <Save size={14} className="mr-1.5" />
              )}
              保存
            </Button>
            {targetSuccess && (
              <Badge variant="success">
                <Check size={12} className="mr-1" />
                保存完了
              </Badge>
            )}
            {targetError && (
              <span className="text-xs text-rose flex items-center gap-1">
                <AlertCircle size={12} />
                {targetError}
              </span>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
