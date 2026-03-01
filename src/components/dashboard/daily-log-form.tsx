"use client";

import { useState, useEffect } from "react";
import Card from "@/components/ui/card";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Textarea from "@/components/ui/textarea";
import { OUTPUT_CATEGORIES, REVENUE_CATEGORIES } from "@/lib/constants";
import { Plus, Trash2, Save, Loader2 } from "lucide-react";
import type { OutputDTO, RevenueDTO, DailyLogDTO } from "@/types";

interface DailyLogFormProps {
  date: string;
  initialOutputs: OutputDTO[];
  initialRevenues: RevenueDTO[];
  initialNotes: string;
  onSave: (dto: DailyLogDTO) => Promise<void>;
  saving: boolean;
}

function newOutputRow(): OutputDTO {
  return { tempId: crypto.randomUUID(), category: OUTPUT_CATEGORIES[0], count: 1 };
}

function newRevenueRow(): RevenueDTO {
  return { tempId: crypto.randomUUID(), category: REVENUE_CATEGORIES[0], amount: 0 };
}

export default function DailyLogForm({
  date,
  initialOutputs,
  initialRevenues,
  initialNotes,
  onSave,
  saving,
}: DailyLogFormProps) {
  const [outputs, setOutputs] = useState<OutputDTO[]>(initialOutputs);
  const [revenues, setRevenues] = useState<RevenueDTO[]>(initialRevenues);
  const [notes, setNotes] = useState(initialNotes);

  // Reset when initialOutputs / initialRevenues change (date change)
  useEffect(() => {
    setOutputs(initialOutputs);
    setRevenues(initialRevenues);
    setNotes(initialNotes);
  }, [initialOutputs, initialRevenues, initialNotes]);

  const handleSave = () => {
    onSave({ date, outputs, revenues, notes });
  };

  const outputOptions = OUTPUT_CATEGORIES.map((c) => ({ value: c, label: c }));
  const revenueOptions = REVENUE_CATEGORIES.map((c) => ({ value: c, label: c }));

  return (
    <div className="space-y-4 mb-6">
      {/* Outputs Table */}
      <Card>
        <h3 className="text-sm font-bold mb-3 text-text">アウトプット</h3>
        <div className="space-y-2">
          {outputs.map((row, i) => (
            <div key={row.tempId} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <Select
                  options={outputOptions}
                  value={row.category}
                  onChange={(e) => {
                    const next = [...outputs];
                    next[i] = { ...row, category: e.target.value };
                    setOutputs(next);
                  }}
                />
              </div>
              <div className="w-20">
                <Input
                  type="number"
                  min={0}
                  value={row.count}
                  onChange={(e) => {
                    const next = [...outputs];
                    next[i] = { ...row, count: parseInt(e.target.value) || 0 };
                    setOutputs(next);
                  }}
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setOutputs(outputs.filter((_, j) => j !== i))}
              >
                <Trash2 size={14} className="text-rose" />
              </Button>
            </div>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-2"
          onClick={() => setOutputs([...outputs, newOutputRow()])}
        >
          <Plus size={14} className="mr-1" />
          行追加
        </Button>
      </Card>

      {/* Revenue Table */}
      <Card>
        <h3 className="text-sm font-bold mb-3 text-text">売上</h3>
        <div className="space-y-2">
          {revenues.map((row, i) => (
            <div key={row.tempId} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <Select
                  options={revenueOptions}
                  value={row.category}
                  onChange={(e) => {
                    const next = [...revenues];
                    next[i] = { ...row, category: e.target.value };
                    setRevenues(next);
                  }}
                />
              </div>
              <div className="w-28">
                <Input
                  type="number"
                  min={0}
                  value={row.amount}
                  onChange={(e) => {
                    const next = [...revenues];
                    next[i] = { ...row, amount: parseInt(e.target.value) || 0 };
                    setRevenues(next);
                  }}
                  placeholder="¥"
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRevenues(revenues.filter((_, j) => j !== i))}
              >
                <Trash2 size={14} className="text-rose" />
              </Button>
            </div>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="mt-2"
          onClick={() => setRevenues([...revenues, newRevenueRow()])}
        >
          <Plus size={14} className="mr-1" />
          行追加
        </Button>
      </Card>

      {/* Notes */}
      <Card>
        <Textarea
          label="メモ"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="今日の振り返り..."
        />
      </Card>

      {/* Save Button */}
      <Button onClick={handleSave} disabled={saving} className="w-full">
        {saving ? (
          <>
            <Loader2 size={16} className="mr-2 animate-spin" />
            保存中...
          </>
        ) : (
          <>
            <Save size={16} className="mr-2" />
            保存
          </>
        )}
      </Button>
    </div>
  );
}
