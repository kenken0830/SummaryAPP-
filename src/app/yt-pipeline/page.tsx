"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import ProgressBar from "@/components/ui/progress-bar";
import {
  Music,
  RefreshCw,
  Play,
  Loader2,
  AlertCircle,
  Check,
  FileText,
  FolderOpen,
  Copy,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronRight,
  Hash,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  ChannelId,
  YtPipelineInboxFile,
  YtPipelineJobState,
  YtPipelineScanResult,
  YtPipelineMetadata,
} from "@/types";

const CHANNELS: { id: ChannelId; label: string; color: string }[] = [
  { id: "FocusRoom", label: "Focus Room", color: "text-teal" },
  { id: "NeonNight", label: "Neon Night", color: "text-mauve" },
  { id: "QuietRain", label: "Quiet Rain", color: "text-cyan" },
];

const STEP_LABELS: Record<string, string> = {
  long: "ロング動画生成",
  short_15: "Short 15秒",
  short_20: "Short 20秒",
  short_10: "Short 10秒",
  metadata: "メタデータ生成",
  idle: "待機中",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

function formatElapsed(startedAt: string): string {
  const elapsed = Math.round((Date.now() - new Date(startedAt).getTime()) / 1000);
  const m = Math.floor(elapsed / 60);
  const s = elapsed % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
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
        "flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-all shrink-0",
        copied ? "bg-emerald/15 text-emerald" : "bg-surface-1 text-subtext hover:text-text hover:bg-surface-2",
      )}
    >
      {copied ? <Check size={11} /> : <Copy size={11} />}
      {label ?? (copied ? "コピー済" : "コピー")}
    </button>
  );
}

/* ── Main Page ── */
export default function YtPipelinePage() {
  const [activeChannel, setActiveChannel] = useState<ChannelId>("FocusRoom");
  const [scanResults, setScanResults] = useState<YtPipelineScanResult[]>([]);
  const [jobs, setJobs] = useState<YtPipelineJobState[]>([]);
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logRef = useRef<HTMLPreElement>(null);

  // Scan inbox
  const handleScan = useCallback(async () => {
    setScanning(true);
    setError(null);
    try {
      const res = await fetch("/api/yt-pipeline/scan");
      if (!res.ok) throw new Error("スキャン失敗");
      const data = await res.json();
      setScanResults(data.results ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    }
    setScanning(false);
  }, []);

  // Poll job statuses
  const pollJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/yt-pipeline/status");
      if (!res.ok) return;
      const data = await res.json();
      setJobs(data.jobs ?? []);
    } catch {
      /* ignore */
    }
  }, []);

  // Process single file
  async function handleProcess(file: YtPipelineInboxFile) {
    setProcessing((prev) => new Set(prev).add(file.fullPath));
    setError(null);
    try {
      const res = await fetch("/api/yt-pipeline/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: file.channel, filePath: file.fullPath }),
      });
      if (!res.ok) throw new Error("処理開始に失敗");
      const data = await res.json();
      setSelectedJobId(data.jobId);
      await pollJobs();
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    }
    setProcessing((prev) => {
      const next = new Set(prev);
      next.delete(file.fullPath);
      return next;
    });
  }

  // Process all files in active channel
  async function handleProcessAll() {
    setError(null);
    try {
      const res = await fetch("/api/yt-pipeline/process-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: activeChannel }),
      });
      if (!res.ok) throw new Error("一括処理の開始に失敗");
      const data = await res.json();
      if (data.jobIds?.length > 0) {
        setSelectedJobId(data.jobIds[0].jobId);
      }
      await pollJobs();
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    }
  }

  // Start/stop polling when jobs are active
  useEffect(() => {
    const hasRunning = jobs.some((j) => j.state === "running" || j.state === "queued");
    if (hasRunning && !pollRef.current) {
      pollRef.current = setInterval(pollJobs, 2000);
    } else if (!hasRunning && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, [jobs, pollJobs]);

  // Initial load
  useEffect(() => {
    handleScan();
    pollJobs();
  }, [handleScan, pollJobs]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // Auto-scroll logs
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [selectedJobId, jobs]);

  const activeFiles = scanResults.find((r) => r.channel === activeChannel)?.files ?? [];
  const selectedJob = jobs.find((j) => j.jobId === selectedJobId);
  const runningCount = jobs.filter((j) => j.state === "running").length;
  const doneCount = jobs.filter((j) => j.state === "done").length;

  // Load metadata from completed job
  const [metadata, setMetadata] = useState<YtPipelineMetadata | null>(null);
  useEffect(() => {
    if (!selectedJob?.outputFiles?.metadata) {
      setMetadata(null);
      return;
    }
    if (selectedJob.state !== "done") {
      setMetadata(null);
      return;
    }
    // Read metadata from file via a separate fetch — but since it's local,
    // we reconstruct it from the job data
    const m: YtPipelineMetadata = {
      channel: selectedJob.channel,
      title: `${selectedJob.title} | Official Audio`,
      description: selectedJob.channel === "FocusRoom"
        ? `🎵 Spotify Playlist: https://open.spotify.com/playlist/0OOLfZzQM5wGZRBxO4h05B?si=vslucdm9R0Soe9U7ZorAhg\n\n${selectedJob.title} | Official Audio\n\nEnjoy this track for studying, working, and relaxation.\n\nSubscribe for more ${selectedJob.channel} content!`
        : `${selectedJob.title} | Official Audio\n\nEnjoy this track for studying, working, and relaxation.\n\nSubscribe for more ${selectedJob.channel} content!`,
      tags: [],
      pinnedComment: selectedJob.channel === "FocusRoom"
        ? "🎵 Listen on Spotify: https://open.spotify.com/playlist/0OOLfZzQM5wGZRBxO4h05B?si=vslucdm9R0Soe9U7ZorAhg"
        : `🎵 Enjoy ${selectedJob.title}! Subscribe for more.`,
      outputFiles: selectedJob.outputFiles,
      createdAt: selectedJob.completedAt ?? new Date().toISOString(),
    };
    setMetadata(m);
  }, [selectedJob]);

  return (
    <>
      <PageHeader title="YouTube生成" subtitle="音楽動画パイプライン">
        <Button variant="ghost" size="sm" onClick={handleScan} disabled={scanning}>
          {scanning ? (
            <Loader2 size={14} className="mr-1.5 animate-spin" />
          ) : (
            <RefreshCw size={14} className="mr-1.5" />
          )}
          更新
        </Button>
      </PageHeader>

      {/* Error */}
      {error && (
        <Card className="flex items-center gap-3 p-4 mb-6 animate-in">
          <AlertCircle size={18} className="text-rose shrink-0" />
          <span className="text-sm text-rose flex-1">{error}</span>
          <Button variant="ghost" size="sm" onClick={() => setError(null)}>
            閉じる
          </Button>
        </Card>
      )}

      {/* Channel Tabs */}
      <Card className="mb-6 animate-in stagger-1">
        <div className="flex gap-1 p-1 bg-void/40 rounded-lg">
          {CHANNELS.map((ch) => {
            const count = scanResults.find((r) => r.channel === ch.id)?.files.length ?? 0;
            return (
              <button
                key={ch.id}
                onClick={() => setActiveChannel(ch.id)}
                className={cn(
                  "flex-1 py-2.5 px-4 rounded-md text-sm font-medium transition-all flex items-center justify-center gap-2",
                  activeChannel === ch.id
                    ? "bg-surface-1 text-text shadow-sm"
                    : "text-subtext hover:text-text",
                )}
              >
                <Music size={14} className={activeChannel === ch.id ? ch.color : ""} />
                {ch.label}
                {count > 0 && (
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                      activeChannel === ch.id ? "bg-teal/20 text-teal" : "bg-surface-1 text-muted",
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Stats Row */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <Card className="animate-in stagger-2 text-center py-3">
          <p className="text-[10px] text-overlay tracking-wide uppercase mb-1">Inbox</p>
          <p className="text-lg font-bold font-mono text-text">{activeFiles.length}</p>
        </Card>
        <Card className="animate-in stagger-2 text-center py-3">
          <p className="text-[10px] text-overlay tracking-wide uppercase mb-1">処理中</p>
          <p className="text-lg font-bold font-mono text-amber">{runningCount}</p>
        </Card>
        <Card className="animate-in stagger-2 text-center py-3">
          <p className="text-[10px] text-overlay tracking-wide uppercase mb-1">完了</p>
          <p className="text-lg font-bold font-mono text-emerald">{doneCount}</p>
        </Card>
      </div>

      {/* Inbox File List */}
      <Card className="mb-6 animate-in stagger-3">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FolderOpen size={16} className="text-teal" />
            <h3 className="text-sm font-bold text-text">
              Inbox: {activeChannel}
            </h3>
            <Badge>{activeFiles.length} ファイル</Badge>
          </div>
          {activeFiles.length > 0 && (
            <Button size="sm" onClick={handleProcessAll}>
              <Play size={12} className="mr-1" />
              全て処理
            </Button>
          )}
        </div>
        {scanning ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 size={20} className="text-teal animate-spin" />
          </div>
        ) : activeFiles.length === 0 ? (
          <div className="text-center py-8">
            <FileText size={28} className="text-muted mx-auto mb-2" />
            <p className="text-sm text-subtext">ファイルが見つかりません</p>
            <p className="text-xs text-muted mt-1">
              inbox/{activeChannel}/ に .wav または .mp3 ファイルを配置してください
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {activeFiles.map((file) => (
              <div
                key={file.fullPath}
                className="flex items-center justify-between py-2.5 px-3 rounded-lg bg-surface-0/30 border border-border/30 hover:border-border/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Music size={14} className="text-teal shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm text-text truncate">{file.filename}</p>
                    <p className="text-[10px] text-muted">
                      {formatBytes(file.sizeBytes)} · {new Date(file.lastModified).toLocaleDateString("ja-JP")}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleProcess(file)}
                  disabled={processing.has(file.fullPath)}
                >
                  {processing.has(file.fullPath) ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <>
                      <Play size={12} className="mr-1" />
                      処理
                    </>
                  )}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Job Queue */}
      {jobs.length > 0 && (
        <Card className="mb-6 animate-in stagger-4">
          <div className="flex items-center gap-2 mb-4">
            <Hash size={16} className="text-teal" />
            <h3 className="text-sm font-bold text-text">ジョブキュー</h3>
            <Badge>{jobs.length} ジョブ</Badge>
          </div>
          <div className="space-y-3">
            {jobs.map((job) => {
              const isSelected = selectedJobId === job.jobId;
              return (
                <div
                  key={job.jobId}
                  onClick={() => setSelectedJobId(job.jobId)}
                  className={cn(
                    "p-3 rounded-lg border transition-all cursor-pointer",
                    isSelected
                      ? "border-teal/50 bg-teal/5"
                      : "border-border/30 bg-surface-0/20 hover:border-border/60",
                  )}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-text truncate">{job.title}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant={
                          job.channel === "FocusRoom"
                            ? "info"
                            : job.channel === "NeonNight"
                              ? "warning"
                              : "default"
                        }
                      >
                        {job.channel}
                      </Badge>
                      {job.state === "running" && (
                        <Loader2 size={12} className="text-teal animate-spin" />
                      )}
                      {job.state === "done" && job.success && (
                        <CheckCircle2 size={14} className="text-emerald" />
                      )}
                      {job.state === "error" && <XCircle size={14} className="text-rose" />}
                    </div>
                  </div>
                  {job.state === "running" && (
                    <>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] text-overlay">
                          {STEP_LABELS[job.currentStep]}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted font-mono">
                            <Clock size={10} className="inline mr-0.5" />
                            {formatElapsed(job.startedAt)}
                          </span>
                          <span className="text-xs font-mono text-teal font-bold">{job.percent}%</span>
                        </div>
                      </div>
                      <ProgressBar value={job.percent} accent="cyan" />
                      <p className="text-[10px] text-muted mt-1">
                        ステップ {job.stepsCompleted}/{job.totalSteps}
                      </p>
                    </>
                  )}
                  {job.state === "done" && (
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="success">完了</Badge>
                      <span className="text-[10px] text-muted">
                        {job.completedAt && new Date(job.completedAt).toLocaleTimeString("ja-JP")}
                      </span>
                    </div>
                  )}
                  {job.state === "error" && (
                    <div className="mt-1">
                      <Badge variant="error">エラー</Badge>
                      <p className="text-xs text-rose mt-1">{job.error}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Metadata Preview */}
      {selectedJob?.state === "done" && metadata && (
        <Card className="mb-6 animate-in stagger-5">
          <div className="flex items-center gap-2 mb-4">
            <FileText size={16} className="text-teal" />
            <h3 className="text-sm font-bold text-text">メタデータ</h3>
            <Badge variant="success">{selectedJob.title}</Badge>
          </div>

          {/* Title */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-overlay tracking-wide uppercase font-medium">
                タイトル
              </span>
              <CopyBtn text={metadata.title} />
            </div>
            <div className="bg-void/60 rounded-lg px-3 py-2 text-sm text-text font-medium select-all">
              {metadata.title}
            </div>
          </div>

          {/* Description */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-overlay tracking-wide uppercase font-medium">
                概要欄
              </span>
              <CopyBtn text={metadata.description} />
            </div>
            <pre className="bg-void/60 rounded-lg px-3 py-2 text-xs text-subtext font-mono leading-relaxed whitespace-pre-wrap select-all">
              {metadata.description}
            </pre>
          </div>

          {/* Pinned Comment */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-overlay tracking-wide uppercase font-medium">
                固定コメント
              </span>
              <CopyBtn text={metadata.pinnedComment} />
            </div>
            <div className="bg-void/60 rounded-lg px-3 py-2 text-xs text-subtext font-mono select-all">
              {metadata.pinnedComment}
            </div>
          </div>

          {/* Output Files */}
          {selectedJob.outputFiles && (
            <div>
              <span className="text-[11px] text-overlay tracking-wide uppercase font-medium block mb-1">
                出力ファイル
              </span>
              <div className="bg-void/60 rounded-lg px-3 py-2 text-xs text-muted font-mono space-y-1">
                <p>
                  <span className="text-accent">Long:</span> {selectedJob.outputFiles.long}
                </p>
                {selectedJob.outputFiles.shorts.map((s, i) => (
                  <p key={i}>
                    <span className="text-cyan">Short {i + 1}:</span> {s}
                  </p>
                ))}
                <p>
                  <span className="text-emerald">Meta:</span> {selectedJob.outputFiles.metadata}
                </p>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Logs */}
      {selectedJob && (
        <Card className="mb-6 animate-in stagger-6">
          <button
            onClick={() => setShowLogs(!showLogs)}
            className="flex items-center gap-2 w-full text-left"
          >
            {showLogs ? (
              <ChevronDown size={14} className="text-muted" />
            ) : (
              <ChevronRight size={14} className="text-muted" />
            )}
            <span className="text-sm font-bold text-text">FFmpeg ログ</span>
            <Badge>{selectedJob.logs.length} 行</Badge>
          </button>
          {showLogs && (
            <pre
              ref={logRef}
              className="mt-3 bg-void/60 rounded-lg p-4 text-[11px] text-muted font-mono leading-relaxed overflow-x-auto max-h-[400px] overflow-y-auto whitespace-pre-wrap break-words"
            >
              {selectedJob.logs.length > 0
                ? selectedJob.logs.join("\n")
                : "ログがありません"}
            </pre>
          )}
        </Card>
      )}
    </>
  );
}
