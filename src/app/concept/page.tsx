"use client";

import { useState, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import {
  Music,
  RefreshCw,
  Copy,
  Check,
  Clock,
  Film,
  Loader2,
  Terminal,
  ArrowDown,
  Play,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Types ── */
interface AudioFile {
  filename: string;
  fullPath: string;
  sizeBytes: number;
  series: string | null;
  title: string;
  slug: string;
  durationSec?: number;
  durationFormatted?: string;
}

interface MixInfo {
  totalFiles: number;
  totalDurationSec: number;
  totalDurationFormatted: string;
  series: string | null;
}

interface TracklistItem {
  order: number;
  title: string;
  filename: string;
  startTime: string;
  startSec: number;
  durationSec: number;
  durationFormatted: string;
}

interface ClipDef {
  id: string;
  composition: "wide" | "medium" | "closeup";
  order: number;
}

interface ClipPlan {
  audio_duration_sec: number;
  clip_duration_sec: number;
  total_clips: number;
  scene_cycle_sec: number;
  total_cycles: number;
  crossfade_sec: number;
  effective_clip_sec: number;
  clips: ClipDef[];
  assembly_order: string;
  domoai_settings: string;
}

interface PromptItem {
  order: number;
  composition: string;
  label: string;
  imagePrompt: string;
  domoai: string;
  domoaiDuration: number;
}

interface MixAnalyzeResult {
  mode: "mix";
  slug: string;
  series: string | null;
  title: string;
  totalDurationSec: number;
  totalDurationFormatted: string;
  trackCount: number;
  tracklist: TracklistItem[];
  tempo: string;
  clipPlan: ClipPlan;
  prompts: PromptItem[];
  ffmpegConcat: string;
}

/* ── Copy Button ── */
function CopyBtn({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button
      onClick={handleCopy}
      className={cn(
        "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all shrink-0",
        copied ? "bg-emerald/15 text-emerald" : "bg-surface-1 text-subtext hover:text-text hover:bg-surface-2",
      )}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {label ?? (copied ? "コピー済" : "コピー")}
    </button>
  );
}

/* ── Step Number ── */
function StepNum({ n, done, active }: { n: number; done?: boolean; active?: boolean }) {
  return (
    <div className={cn(
      "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 transition-all",
      done ? "bg-emerald/20 text-emerald" :
      active ? "bg-cyan/20 text-cyan ring-2 ring-cyan/30" :
      "bg-surface-1 text-muted",
    )}>
      {done ? <Check size={14} /> : n}
    </div>
  );
}

/* ── Main Page ── */
export default function ConceptPage() {
  const [audioFiles, setAudioFiles] = useState<AudioFile[]>([]);
  const [mixInfo, setMixInfo] = useState<MixInfo | null>(null);
  const [scanning, setScanning] = useState(true);
  const [analyzingMix, setAnalyzingMix] = useState(false);
  const [mixResult, setMixResult] = useState<MixAnalyzeResult | null>(null);
  const [showTracklist, setShowTracklist] = useState(false);
  const [showFfmpeg, setShowFfmpeg] = useState(false);

  // Scan audio directory
  const scanAudio = useCallback(async () => {
    setScanning(true);
    try {
      const res = await fetch("/api/concept/generate");
      if (res.ok) {
        const data = await res.json();
        setAudioFiles(data.files ?? []);
        setMixInfo(data.mix ?? null);
      }
    } catch {
      // ignore
    } finally {
      setScanning(false);
    }
  }, []);

  useEffect(() => { scanAudio(); }, [scanAudio]);

  // Analyze all files as a mix
  const analyzeMix = useCallback(async () => {
    setAnalyzingMix(true);
    setMixResult(null);
    try {
      const series = audioFiles[0]?.series || undefined;
      const seriesName = series || "BGM";
      const res = await fetch("/api/concept/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "mix", mixTitle: `${seriesName} Mix`, series }),
      });
      if (res.ok) {
        setMixResult(await res.json());
      }
    } catch {
      // ignore
    } finally {
      setAnalyzingMix(false);
    }
  }, [audioFiles]);

  const hasFiles = audioFiles.length > 0;
  const hasResult = mixResult !== null;

  return (
    <>
      <PageHeader title="映像コンセプト" subtitle="BGM動画を作る3ステップ">
        <Button variant="ghost" size="sm" onClick={scanAudio}>
          <RefreshCw size={14} className="mr-1.5" />
          再読み込み
        </Button>
      </PageHeader>

      <div className="max-w-3xl mx-auto space-y-4">

        {/* ═══ STEP 1: 音源を確認 ═══ */}
        <Card className="animate-in stagger-1">
          <div className="flex items-center gap-3 mb-4">
            <StepNum n={1} done={hasFiles} active={!hasFiles} />
            <div>
              <h3 className="text-sm font-bold text-text">音源を確認</h3>
              <p className="text-[11px] text-muted">D:/Cursor/音源 に置いた音源ファイル</p>
            </div>
          </div>

          {scanning ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="text-cyan animate-spin" />
              <span className="text-xs text-muted ml-2">スキャン中...</span>
            </div>
          ) : !hasFiles ? (
            <div className="text-center py-8 bg-surface-0/30 rounded-lg">
              <Music size={28} className="text-muted mx-auto mb-2" />
              <p className="text-sm text-subtext">音源ファイルが見つかりません</p>
              <p className="text-xs text-muted mt-1">
                <code className="text-cyan">D:/Cursor/音源/</code> に .wav / .mp3 を配置してください
              </p>
            </div>
          ) : (
            <>
              {/* Summary */}
              <div className="flex items-center gap-4 p-3 rounded-lg bg-surface-0/40 mb-3">
                <div className="flex items-center gap-2">
                  <Music size={14} className="text-cyan" />
                  <span className="text-sm font-bold text-text">{mixInfo?.totalFiles ?? audioFiles.length}曲</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock size={12} className="text-muted" />
                  <span className="text-sm font-mono text-subtext">{mixInfo?.totalDurationFormatted ?? "?"}</span>
                </div>
                {mixInfo?.series && (
                  <Badge variant={mixInfo.series === "NeonNight" ? "warning" : mixInfo.series === "FocusRoom" ? "info" : "default"}>
                    {mixInfo.series}
                  </Badge>
                )}
              </div>

              {/* File list - compact */}
              <div className="space-y-1">
                {audioFiles.map((file, i) => (
                  <div key={file.fullPath} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-surface-0/30 transition-colors">
                    <span className="text-xs font-mono text-muted w-5 text-right">{i + 1}.</span>
                    <span className="text-xs text-text truncate flex-1">{file.title}</span>
                    <span className="text-[11px] font-mono text-subtext">{file.durationFormatted ?? ""}</span>
                    {file.series && (
                      <Badge variant={file.series === "NeonNight" ? "warning" : file.series === "FocusRoom" ? "info" : "default"}>
                        {file.series}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        {/* Arrow */}
        {hasFiles && (
          <div className="flex justify-center">
            <ArrowDown size={16} className="text-muted" />
          </div>
        )}

        {/* ═══ STEP 2: 動画設計を計算 ═══ */}
        {hasFiles && (
          <Card className="animate-in stagger-2">
            <div className="flex items-center gap-3 mb-4">
              <StepNum n={2} done={hasResult} active={!hasResult} />
              <div className="flex-1">
                <h3 className="text-sm font-bold text-text">動画設計を計算</h3>
                <p className="text-[11px] text-muted">nanobanana pro + DOMOAIで何本の動画を作ればいいか自動算出</p>
              </div>
              {!hasResult && (
                <Button variant="primary" size="sm" onClick={analyzeMix} disabled={analyzingMix}>
                  {analyzingMix ? (
                    <>
                      <Loader2 size={12} className="animate-spin mr-1.5" />
                      計算中...
                    </>
                  ) : (
                    <>
                      <Play size={12} className="mr-1.5" />
                      計算する
                    </>
                  )}
                </Button>
              )}
            </div>

            {hasResult ? (
              <>
                {/* Result: Key Numbers */}
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="bg-cyan/5 border border-cyan/20 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold font-mono text-cyan">{mixResult.clipPlan.total_clips}</p>
                    <p className="text-[11px] text-subtext mt-1">DOMOAIで作る動画数</p>
                  </div>
                  <div className="bg-surface-0/40 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold font-mono text-text">{mixResult.totalDurationFormatted}</p>
                    <p className="text-[11px] text-subtext mt-1">完成動画の長さ</p>
                  </div>
                  <div className="bg-surface-0/40 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold font-mono text-text">{mixResult.clipPlan.total_cycles}回</p>
                    <p className="text-[11px] text-subtext mt-1">ループ回数</p>
                  </div>
                </div>

                {/* ── Prompt Cards ── */}
                <div className="space-y-3 mb-4">
                  <p className="text-xs text-subtext">
                    nanobanana proで{mixResult.clipPlan.total_clips}枚の画像を生成 → DOMOAIで各{mixResult.prompts[0]?.domoaiDuration ?? 10}秒ループ動画化：
                  </p>
                  {mixResult.prompts.map((p) => {
                    const color = p.composition === "wide" ? "blue" : p.composition === "medium" ? "amber" : "rose";
                    const compLabel = p.composition === "wide" ? "引き" : p.composition === "medium" ? "中景" : "寄り";
                    return (
                      <div
                        key={p.order}
                        className={cn(
                          "rounded-lg border overflow-hidden",
                          color === "blue" ? "border-blue-500/30" :
                          color === "amber" ? "border-amber-500/30" :
                          "border-rose-500/30",
                        )}
                      >
                        {/* Header */}
                        <div className={cn(
                          "flex items-center gap-2 px-3 py-2",
                          color === "blue" ? "bg-blue-500/10" :
                          color === "amber" ? "bg-amber-500/10" :
                          "bg-rose-500/10",
                        )}>
                          <span className={cn(
                            "text-xs font-bold",
                            color === "blue" ? "text-blue-400" :
                            color === "amber" ? "text-amber-400" :
                            "text-rose-400",
                          )}>
                            {p.order}本目
                          </span>
                          <span className="text-[10px] text-muted">{compLabel}</span>
                          <span className="text-xs text-text font-medium flex-1">{p.label}</span>
                          <span className="text-[10px] font-mono text-cyan bg-cyan/10 px-2 py-0.5 rounded-full">
                            DOMOAI {p.domoaiDuration}秒
                          </span>
                        </div>

                        {/* Image prompt (nanobanana pro) */}
                        <div className="px-3 py-2 bg-void/30">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <span className="text-[10px] text-muted uppercase tracking-wider shrink-0">nanobanana pro</span>
                            <CopyBtn text={p.imagePrompt} label="コピー" />
                          </div>
                          <p className="text-[11px] text-subtext leading-relaxed font-mono">{p.imagePrompt}</p>
                        </div>

                        {/* DOMOAI motion note */}
                        <div className="px-3 py-2 border-t border-border/20">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                              <span className="text-[10px] text-muted uppercase tracking-wider">DOMOAI モーション指示</span>
                              <p className="text-[11px] text-subtext mt-0.5">{p.domoai}</p>
                            </div>
                            <CopyBtn text={p.domoai} label="コピー" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* How it works - compact */}
                <div className="bg-surface-0/30 rounded-lg p-3 mb-3">
                  <p className="text-[11px] text-subtext leading-relaxed">
                    <span className="text-text font-medium">流れ：</span>
                    nanobanana proで画像生成 → DOMOAIにアップロードして{mixResult.prompts[0]?.domoaiDuration ?? 10}秒ループ動画化 →
                    {mixResult.clipPlan.total_clips}本を繋いで{mixResult.clipPlan.scene_cycle_sec}秒サイクル →
                    {mixResult.clipPlan.total_cycles}回ループで{mixResult.totalDurationFormatted}の完成動画
                  </p>
                </div>

                {/* Collapsible: Tracklist */}
                <button
                  onClick={() => setShowTracklist(!showTracklist)}
                  className="flex items-center gap-2 px-3 py-2 w-full rounded-lg hover:bg-surface-0/30 transition-colors text-left"
                >
                  {showTracklist ? <ChevronDown size={12} className="text-muted" /> : <ChevronRight size={12} className="text-muted" />}
                  <span className="text-xs text-subtext">トラックリスト（タイムスタンプ）</span>
                </button>
                {showTracklist && (
                  <div className="bg-void/40 rounded-lg overflow-hidden mt-1 mb-2">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border/30">
                          <th className="text-left px-3 py-2 text-[10px] text-overlay">#</th>
                          <th className="text-left px-3 py-2 text-[10px] text-overlay">タイトル</th>
                          <th className="text-right px-3 py-2 text-[10px] text-overlay">開始</th>
                          <th className="text-right px-3 py-2 text-[10px] text-overlay">長さ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mixResult.tracklist.map((t) => (
                          <tr key={t.order} className="border-b border-border/10">
                            <td className="px-3 py-1.5 font-mono text-muted">{t.order}</td>
                            <td className="px-3 py-1.5 text-text">{t.title}</td>
                            <td className="px-3 py-1.5 text-right font-mono text-subtext">{t.startTime}</td>
                            <td className="px-3 py-1.5 text-right font-mono text-subtext">{t.durationFormatted}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Collapsible: FFmpeg */}
                <button
                  onClick={() => setShowFfmpeg(!showFfmpeg)}
                  className="flex items-center gap-2 px-3 py-2 w-full rounded-lg hover:bg-surface-0/30 transition-colors text-left"
                >
                  {showFfmpeg ? <ChevronDown size={12} className="text-muted" /> : <ChevronRight size={12} className="text-muted" />}
                  <span className="text-xs text-subtext">FFmpegコマンド（音源結合）</span>
                </button>
                {showFfmpeg && (
                  <div className="mt-1 mb-2">
                    <div className="flex justify-end mb-1">
                      <CopyBtn text={mixResult.ffmpegConcat} />
                    </div>
                    <pre className="bg-void/60 rounded-lg p-3 text-[11px] font-mono text-subtext overflow-x-auto whitespace-pre-wrap leading-relaxed">
                      {mixResult.ffmpegConcat}
                    </pre>
                  </div>
                )}
              </>
            ) : !analyzingMix ? (
              <div className="text-center py-6 bg-surface-0/20 rounded-lg">
                <Film size={24} className="text-muted mx-auto mb-2" />
                <p className="text-xs text-muted">「計算する」を押すと、最適な動画本数がわかります</p>
              </div>
            ) : null}
          </Card>
        )}

        {/* Arrow */}
        {hasResult && (
          <div className="flex justify-center">
            <ArrowDown size={16} className="text-muted" />
          </div>
        )}

        {/* ═══ STEP 3: コンセプト生成 ═══ */}
        {hasResult && (
          <Card className="animate-in stagger-3">
            <div className="flex items-center gap-3 mb-4">
              <StepNum n={3} />
              <div>
                <h3 className="text-sm font-bold text-text">DOMOAIプロンプトを生成</h3>
                <p className="text-[11px] text-muted">Claude Codeで以下のコマンドを実行</p>
              </div>
            </div>

            <div className="bg-void/60 rounded-lg p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Terminal size={16} className="text-cyan" />
                <code className="text-sm font-mono text-cyan font-bold">/auto-concept</code>
              </div>
              <CopyBtn text="/auto-concept" label="コマンドをコピー" />
            </div>

            <div className="mt-3 space-y-2 text-[11px] text-subtext">
              <p>このコマンドを実行すると、以下が自動生成されます：</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center gap-2 p-2 rounded bg-surface-0/30">
                  <Badge variant="info">1</Badge>
                  <span>DOMOAIプロンプト {mixResult.clipPlan.total_clips}本分</span>
                </div>
                <div className="flex items-center gap-2 p-2 rounded bg-surface-0/30">
                  <Badge variant="warning">2</Badge>
                  <span>YouTubeタイトル・概要欄</span>
                </div>
                <div className="flex items-center gap-2 p-2 rounded bg-surface-0/30">
                  <Badge variant="error">3</Badge>
                  <span>サムネイル用テキスト</span>
                </div>
                <div className="flex items-center gap-2 p-2 rounded bg-surface-0/30">
                  <Badge variant="default">4</Badge>
                  <span>FFmpeg結合コマンド</span>
                </div>
              </div>
            </div>
          </Card>
        )}

      </div>
    </>
  );
}
