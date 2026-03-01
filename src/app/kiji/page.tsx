"use client";

import { useState, useRef, useCallback } from "react";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Textarea from "@/components/ui/textarea";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import {
  Play,
  Check,
  Loader2,
  AlertCircle,
  Download,
  FileText,
  Zap,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { KijiRunParams, KijiProgress } from "@/types";

type UIState = "input" | "progress" | "result";

const audienceOptions = [
  { value: "初心者", label: "初心者" },
  { value: "中級者", label: "中級者" },
  { value: "上級者", label: "上級者" },
  { value: "経営者", label: "経営者" },
  { value: "エンジニア", label: "エンジニア" },
  { value: "マーケター", label: "マーケター" },
  { value: "学生", label: "学生" },
];

const wordCountOptions = [
  { value: "1000", label: "1,000文字" },
  { value: "2000", label: "2,000文字" },
  { value: "3000", label: "3,000文字" },
  { value: "5000", label: "5,000文字" },
  { value: "8000", label: "8,000文字" },
  { value: "10000", label: "10,000文字" },
];

const fileLabels = [
  { key: "A", name: "記事本文", desc: "note / ブログ" },
  { key: "B", name: "YouTube台本", desc: "解説動画用" },
  { key: "C", name: "X スレッド", desc: "Twitter投稿" },
  { key: "D", name: "Instagram", desc: "カルーセル" },
  { key: "E", name: "LinkedIn", desc: "ビジネス投稿" },
  { key: "F", name: "メルマガ", desc: "メール配信" },
  { key: "G", name: "サマリー", desc: "要約・概要" },
  { key: "H", name: "図表データ", desc: "ダイアグラム" },
  { key: "I", name: "メタデータ", desc: "SEO・タグ" },
];

export default function KijiPage() {
  const [uiState, setUiState] = useState<UIState>("input");
  const [params, setParams] = useState<KijiRunParams>({
    theme: "",
    audience: "初心者",
    goal: "",
    wordCount: "3000",
    diagrams: "2",
    paidOption: "free",
    platforms: "note,YouTube,X",
    memo: "",
  });
  const [phases, setPhases] = useState<
    { phase: string; status: "done" | "running" | "pending" }[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [resultFiles, setResultFiles] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const updateParam = useCallback(
    (key: keyof KijiRunParams, value: string) => {
      setParams((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  async function handleGenerate() {
    if (!params.theme.trim()) return;
    setUiState("progress");
    setPhases([]);
    setError(null);
    setResultFiles([]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/kiji/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        signal: controller.signal,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "生成に失敗しました");
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("ストリーム取得に失敗しました");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          try {
            const msg: KijiProgress = JSON.parse(trimmed);

            if (msg.type === "phase" && msg.phase) {
              setPhases((prev) => {
                const updated = prev.map((p) =>
                  p.status === "running" ? { ...p, status: "done" as const } : p
                );
                return [...updated, { phase: msg.phase!, status: "running" }];
              });
            } else if (msg.type === "final") {
              setPhases((prev) =>
                prev.map((p) =>
                  p.status === "running"
                    ? { ...p, status: "done" as const }
                    : p
                )
              );
              setResultFiles(fileLabels.map((f) => f.key));
              setUiState("result");
            } else if (msg.type === "error") {
              throw new Error(msg.error ?? "生成中にエラーが発生しました");
            }
          } catch (parseErr) {
            // Non-JSON line, skip
          }
        }
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError(e instanceof Error ? e.message : "エラーが発生しました");
      setUiState("input");
    }
  }

  function handleReset() {
    abortRef.current?.abort();
    setUiState("input");
    setPhases([]);
    setError(null);
    setResultFiles([]);
  }

  async function handleDownloadZip() {
    try {
      const res = await fetch("/api/kiji/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: params.theme }),
      });
      if (!res.ok) throw new Error("ダウンロードに失敗しました");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${params.theme.slice(0, 30)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // silent
    }
  }

  return (
    <>
      <PageHeader title="コンテンツ生成" subtitle="マルチ媒体量産ツール" />

      {/* Error display */}
      {error && (
        <Card className="flex items-center gap-3 p-4 mb-6 animate-in">
          <AlertCircle size={18} className="text-rose" />
          <span className="text-sm text-rose">{error}</span>
          <Button variant="ghost" size="sm" onClick={() => setError(null)}>
            閉じる
          </Button>
        </Card>
      )}

      {/* INPUT STATE */}
      {uiState === "input" && (
        <Card className="animate-in stagger-1">
          <div className="flex items-center gap-2 mb-5">
            <Zap size={16} className="text-cyan" />
            <h3 className="text-sm font-bold text-text">生成パラメータ</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <Input
              label="テーマ"
              value={params.theme}
              onChange={(e) => updateParam("theme", e.target.value)}
              placeholder="例: AIを活用した副業の始め方"
            />
            <Select
              label="ターゲット読者"
              options={audienceOptions}
              value={params.audience}
              onChange={(e) => updateParam("audience", e.target.value)}
            />
            <Input
              label="記事の目的"
              value={params.goal}
              onChange={(e) => updateParam("goal", e.target.value)}
              placeholder="例: リスト獲得、商品訴求"
            />
            <Select
              label="文字数"
              options={wordCountOptions}
              value={params.wordCount}
              onChange={(e) => updateParam("wordCount", e.target.value)}
            />
            <Input
              label="図表数"
              type="number"
              min="0"
              max="10"
              value={params.diagrams}
              onChange={(e) => updateParam("diagrams", e.target.value)}
            />
            <Input
              label="配信プラットフォーム"
              value={params.platforms}
              onChange={(e) => updateParam("platforms", e.target.value)}
              placeholder="note,YouTube,X,Instagram,LinkedIn,メルマガ"
            />
          </div>

          <Textarea
            label="追加メモ"
            rows={3}
            value={params.memo}
            onChange={(e) => updateParam("memo", e.target.value)}
            placeholder="特別な指示や参考URLなど"
          />

          <div className="mt-5">
            <Button
              onClick={handleGenerate}
              disabled={!params.theme.trim()}
              className="w-full md:w-auto"
            >
              <Play size={14} className="mr-1.5" />
              生成開始
            </Button>
          </div>
        </Card>
      )}

      {/* PROGRESS STATE */}
      {uiState === "progress" && (
        <Card className="animate-in stagger-1">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Loader2 size={16} className="text-cyan animate-spin" />
              <h3 className="text-sm font-bold text-text">生成中...</h3>
            </div>
            <Button variant="danger" size="sm" onClick={handleReset}>
              中止
            </Button>
          </div>

          <div className="space-y-3">
            {phases.map((phase, i) => (
              <div
                key={i}
                className="flex items-center gap-3 py-2 px-3 rounded-lg bg-surface-0/50"
              >
                {phase.status === "done" ? (
                  <div className="w-5 h-5 rounded-full bg-emerald/15 flex items-center justify-center shrink-0">
                    <Check size={12} className="text-emerald" />
                  </div>
                ) : (
                  <Loader2
                    size={16}
                    className="text-cyan animate-spin shrink-0"
                  />
                )}
                <span
                  className={cn(
                    "text-sm",
                    phase.status === "done"
                      ? "text-subtext"
                      : "text-text font-medium"
                  )}
                >
                  {phase.phase}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* RESULT STATE */}
      {uiState === "result" && (
        <>
          <div className="flex items-center gap-3 mb-6 animate-in stagger-1">
            <Badge variant="success">
              <Check size={12} className="mr-1" />
              生成完了
            </Badge>
            <Button variant="ghost" size="sm" onClick={handleReset}>
              <RefreshCw size={14} className="mr-1" />
              新規生成
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
            {fileLabels.map((file, i) => (
              <Card
                key={file.key}
                className={cn(
                  "animate-in",
                  `stagger-${Math.min(i + 1, 6)}`,
                  "hover:border-border-glow transition-all duration-300"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-cyan/10 flex items-center justify-center shrink-0">
                    <FileText size={18} className="text-cyan" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-text">
                      {file.key}. {file.name}
                    </p>
                    <p className="text-[11px] text-muted">{file.desc}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Button onClick={handleDownloadZip} className="animate-in stagger-6">
            <Download size={14} className="mr-1.5" />
            ZIP ダウンロード
          </Button>
        </>
      )}
    </>
  );
}
