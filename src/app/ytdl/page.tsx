"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import {
  Download,
  Play,
  Square,
  Loader2,
  AlertCircle,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { YtdlJob, YtdlStatus } from "@/types";

const modeOptions = [
  { value: "video", label: "動画 (映像+音声)" },
  { value: "audio", label: "音声のみ (MP3)" },
  { value: "both", label: "動画+音声 (別々)" },
];

const STATUS_DOT_COLORS: Record<string, string> = {
  idle: "bg-muted",
  running: "bg-amber animate-pulse",
  done: "bg-emerald",
};

const STATUS_LABELS: Record<string, string> = {
  idle: "待機中",
  running: "処理中",
  done: "完了",
};

function isValidYouTubeUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.hostname === "www.youtube.com" ||
      u.hostname === "youtube.com" ||
      u.hostname === "youtu.be" ||
      u.hostname === "m.youtube.com"
    );
  } catch {
    return false;
  }
}

export default function YtdlPage() {
  const [url, setUrl] = useState("");
  const [outputDir, setOutputDir] = useState("D:\\ダウンロード");
  const [mode, setMode] = useState("video");
  const [jobState, setJobState] = useState<"idle" | "running" | "done">("idle");
  const [logs, setLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);

  const logRef = useRef<HTMLTextAreaElement>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  const urlValid = url.trim() === "" || isValidYouTubeUrl(url);

  const pollStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/ytdl/status");
      if (!res.ok) return;
      const data: YtdlStatus = await res.json();

      setJobState(data.state);
      setLogs(data.logs ?? []);
      setProgress(data.progress ?? "");
      setMessage(data.message ?? "");

      if (data.state === "done" || data.state === "idle") {
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
      }
    } catch {
      // skip
    }
  }, []);

  async function handleDownload() {
    if (!url.trim() || !isValidYouTubeUrl(url)) return;
    setError(null);
    setLogs([]);
    setProgress("");
    setMessage("");

    try {
      const res = await fetch("/api/ytdl/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, outputDir, mode }),
      });
      const data: YtdlJob = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "ダウンロード開始に失敗しました");
      }
      setJobId(data.job_id);
      setJobState("running");
      pollRef.current = setInterval(pollStatus, 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    }
  }

  async function handleChannelDownload() {
    if (!url.trim() || !isValidYouTubeUrl(url)) return;
    setError(null);
    setLogs([]);
    setProgress("");
    setMessage("");

    try {
      const res = await fetch("/api/ytdl/channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, outputDir, mode }),
      });
      const data: YtdlJob = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "チャンネルDL開始に失敗しました");
      }
      setJobId(data.job_id);
      setJobState("running");
      pollRef.current = setInterval(pollStatus, 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    }
  }

  async function handleStop() {
    try {
      await fetch("/api/ytdl/stop", { method: "POST" });
      setJobState("idle");
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    } catch {
      // silent
    }
  }

  // Cleanup on unmount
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
  }, [logs]);

  return (
    <>
      <PageHeader title="YTダウンロード" subtitle="YouTube DL" />

      {/* Config */}
      <Card className="mb-6 animate-in stagger-1">
        <div className="flex items-center gap-2 mb-4">
          <Download size={16} className="text-emerald" />
          <h3 className="text-sm font-bold text-text">ダウンロード設定</h3>
        </div>

        <div className="space-y-4">
          <div>
            <Input
              label="YouTube URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              error={!urlValid ? "有効なYouTube URLを入力してください" : undefined}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="出力先ディレクトリ"
              value={outputDir}
              onChange={(e) => setOutputDir(e.target.value)}
              placeholder="D:\ダウンロード"
            />
            <Select
              label="モード"
              options={modeOptions}
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            />
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-3 mt-5 pt-4 border-t border-border/30">
          <Button
            onClick={handleDownload}
            disabled={!url.trim() || !urlValid || jobState === "running"}
          >
            {jobState === "running" ? (
              <Loader2 size={14} className="mr-1.5 animate-spin" />
            ) : (
              <Play size={14} className="mr-1.5" />
            )}
            ダウンロード
          </Button>
          <Button
            variant="secondary"
            onClick={handleChannelDownload}
            disabled={!url.trim() || !urlValid || jobState === "running"}
          >
            <Download size={14} className="mr-1.5" />
            チャンネル一括DL
          </Button>
          <Button
            variant="danger"
            onClick={handleStop}
            disabled={jobState !== "running"}
          >
            <Square size={14} className="mr-1.5" />
            停止
          </Button>
        </div>
      </Card>

      {/* Error */}
      {error && (
        <Card className="flex items-center gap-3 p-4 mb-6 animate-in">
          <AlertCircle size={18} className="text-rose" />
          <span className="text-sm text-rose">{error}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setError(null)}
          >
            閉じる
          </Button>
        </Card>
      )}

      {/* Status */}
      <Card className="mb-6 animate-in stagger-2">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-text">ステータス</h3>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "w-2.5 h-2.5 rounded-full",
                STATUS_DOT_COLORS[jobState]
              )}
            />
            <span className="text-xs text-subtext">
              {STATUS_LABELS[jobState]}
            </span>
          </div>
        </div>

        {progress && (
          <div className="mb-2">
            <Badge variant="info">{progress}</Badge>
          </div>
        )}

        {message && (
          <p className="text-xs text-subtext mb-2">{message}</p>
        )}

        {jobState === "done" && (
          <div className="flex items-center gap-2 py-2">
            <div className="w-5 h-5 rounded-full bg-emerald/15 flex items-center justify-center">
              <Check size={12} className="text-emerald" />
            </div>
            <span className="text-sm text-emerald font-medium">
              ダウンロード完了
            </span>
          </div>
        )}
      </Card>

      {/* Log viewer */}
      <Card className="animate-in stagger-3">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-sm font-bold text-text">ログ</span>
          {jobState === "running" && (
            <Loader2 size={12} className="text-emerald animate-spin" />
          )}
          <span className="text-[11px] text-muted ml-auto">
            {logs.length} 行
          </span>
        </div>
        <textarea
          ref={logRef}
          readOnly
          value={logs.join("\n")}
          className="w-full h-72 bg-void/50 border border-border/50 rounded-lg p-3 text-xs font-mono text-subtext resize-none focus:outline-none"
          placeholder="ログがここに表示されます..."
        />
      </Card>
    </>
  );
}
