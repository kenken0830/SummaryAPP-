"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Textarea from "@/components/ui/textarea";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import { Upload, Check, AlertCircle, Loader2, FileText } from "lucide-react";

interface PasteResult {
  success: boolean;
  message: string;
  events_created?: number;
  date?: string;
  errors?: string[];
}

export default function DashboardUpdatePage() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PasteResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/dashboard/paste-log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "送信に失敗しました");
      }
      setResult(data);
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHeader
        title="ログ更新"
        subtitle="[LOG] YAML形式のデータを貼り付けて登録"
      />

      <Card className="mb-6 animate-in stagger-1">
        <div className="flex items-center gap-2 mb-4">
          <FileText size={16} className="text-accent" />
          <h3 className="text-sm font-bold text-text">ログ入力</h3>
        </div>

        <Textarea
          label="[LOG] YAML データ"
          rows={16}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`[LOG]\ndate: 2025-01-15\ndone:\n  - Shorts: 2\n  - note: 1\nrevenue:\n  - note（単品）: 3000\nad_spend:\n  - X: 1500`}
        />

        <div className="flex items-center gap-3 mt-4">
          <Button
            onClick={handleSubmit}
            disabled={loading || !text.trim()}
          >
            {loading ? (
              <Loader2 size={14} className="mr-1.5 animate-spin" />
            ) : (
              <Upload size={14} className="mr-1.5" />
            )}
            送信
          </Button>
          {text.trim() && (
            <span className="text-[11px] text-muted">
              {text.split("\n").length} 行
            </span>
          )}
        </div>
      </Card>

      {/* Result */}
      {result && (
        <Card className="animate-in stagger-2" glow="emerald">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-full bg-emerald/15 flex items-center justify-center">
              <Check size={14} className="text-emerald" />
            </div>
            <h3 className="text-sm font-bold text-emerald">送信成功</h3>
          </div>
          <p className="text-sm text-subtext mb-3">{result.message}</p>
          <div className="flex items-center gap-3">
            {result.date && (
              <Badge variant="info">{result.date}</Badge>
            )}
            {result.events_created != null && (
              <Badge variant="success">
                {result.events_created} イベント作成
              </Badge>
            )}
          </div>
          {result.errors && result.errors.length > 0 && (
            <div className="mt-3 space-y-1">
              {result.errors.map((err, i) => (
                <p key={i} className="text-xs text-rose">
                  {err}
                </p>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Error */}
      {error && (
        <Card className="animate-in stagger-2">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-rose" />
            <span className="text-sm text-rose">{error}</span>
          </div>
        </Card>
      )}
    </>
  );
}
