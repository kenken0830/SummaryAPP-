"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Button from "@/components/ui/button";
import StatCard from "@/components/ui/stat-card";
import Badge from "@/components/ui/badge";
import {
  Scissors,
  Play,
  Loader2,
  AlertCircle,
  Eye,
  Check,
  FileText,
  Plus,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { VideoProbe } from "@/types";

interface Segment {
  label: string;
  start: string;
  end: string;
}

const presetOptions = [
  { value: "ultrafast", label: "ultrafast" },
  { value: "superfast", label: "superfast" },
  { value: "veryfast", label: "veryfast" },
  { value: "faster", label: "faster" },
  { value: "fast", label: "fast" },
  { value: "medium", label: "medium (推奨)" },
  { value: "slow", label: "slow (高品質)" },
  { value: "slower", label: "slower" },
  { value: "veryslow", label: "veryslow (最高品質)" },
];

export default function VideoPage() {
  const [inputPath, setInputPath] = useState("");
  const [probe, setProbe] = useState<VideoProbe | null>(null);
  const [probing, setProbing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);

  const [segments, setSegments] = useState<Segment[]>([
    { label: "CutA", start: "00:00:00", end: "00:00:10" },
    { label: "CutB", start: "00:00:10", end: "00:00:20" },
    { label: "Main", start: "00:00:20", end: "00:01:00" },
  ]);
  const [crf, setCrf] = useState(23);
  const [preset, setPreset] = useState("medium");
  const [outputPath, setOutputPath] = useState("");

  const [encoding, setEncoding] = useState(false);
  const [encodeError, setEncodeError] = useState<string | null>(null);
  const [encodeDone, setEncodeDone] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const logRef = useRef<HTMLTextAreaElement>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  async function handleProbe() {
    if (!inputPath.trim()) return;
    setProbing(true);
    setProbeError(null);
    setProbe(null);

    try {
      const res = await fetch("/api/video/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: inputPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "解析に失敗しました");
      setProbe(data);
    } catch (e) {
      setProbeError(e instanceof Error ? e.message : "エラーが発生しました");
    } finally {
      setProbing(false);
    }
  }

  function updateSegment(index: number, field: keyof Segment, value: string) {
    setSegments(
      segments.map((s, i) =>
        i === index ? { ...s, [field]: value } : s
      )
    );
  }

  function addSegment() {
    setSegments([
      ...segments,
      { label: `Cut${segments.length + 1}`, start: "00:00:00", end: "00:00:00" },
    ]);
  }

  function removeSegment(index: number) {
    if (segments.length <= 1) return;
    setSegments(segments.filter((_, i) => i !== index));
  }

  const pollStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/video/status");
      if (!res.ok) return;
      const data = await res.json();

      if (data.logs) {
        setLogs(data.logs);
      }

      if (data.state === "done" || data.state === "idle") {
        setEncoding(false);
        setEncodeDone(data.success !== false);
        if (pollRef.current) {
          clearInterval(pollRef.current);
          pollRef.current = null;
        }
      }
    } catch {
      // polling error, skip
    }
  }, []);

  async function handleEncode() {
    setEncoding(true);
    setEncodeError(null);
    setEncodeDone(false);
    setLogs([]);

    try {
      const res = await fetch("/api/video/concat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inputPath,
          segments,
          crf,
          preset,
          outputPath: outputPath || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "エンコード開始に失敗しました");

      // Start polling
      pollRef.current = setInterval(pollStatus, 2000);
    } catch (e) {
      setEncoding(false);
      setEncodeError(e instanceof Error ? e.message : "エラーが発生しました");
    }
  }

  // Cleanup polling on unmount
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
      <PageHeader title="動画編集" subtitle="FFmpegエディタ" />

      {/* Input file */}
      <Card className="mb-6 animate-in stagger-1">
        <div className="flex items-center gap-2 mb-4">
          <Scissors size={16} className="text-amber" />
          <h3 className="text-sm font-bold text-text">入力ファイル</h3>
        </div>

        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Input
              label="動画ファイルパス"
              value={inputPath}
              onChange={(e) => setInputPath(e.target.value)}
              placeholder="例: D:\Videos\input.mp4"
            />
          </div>
          <Button onClick={handleProbe} disabled={probing || !inputPath.trim()}>
            {probing ? (
              <Loader2 size={14} className="mr-1.5 animate-spin" />
            ) : (
              <Eye size={14} className="mr-1.5" />
            )}
            解析
          </Button>
        </div>

        {probeError && (
          <div className="flex items-center gap-2 mt-3">
            <AlertCircle size={14} className="text-rose" />
            <span className="text-xs text-rose">{probeError}</span>
          </div>
        )}
      </Card>

      {/* Probe results */}
      {probe && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-6 animate-in stagger-2">
          <StatCard label="コーデック" value={probe.codec} accent="amber" />
          <StatCard label="解像度" value={`${probe.width}x${probe.height}`} accent="cyan" />
          <StatCard
            label="長さ"
            value={`${Math.floor(probe.duration / 60)}:${String(Math.floor(probe.duration % 60)).padStart(2, "0")}`}
            accent="lavender"
          />
          <StatCard label="FPS" value={probe.fps} accent="emerald" />
          <StatCard label="回転" value={`${probe.rotation}°`} accent="rose" />
          <StatCard label="色空間" value={probe.colorSpace || "N/A"} accent="blue" />
          <StatCard
            label="サイズ"
            value={`${probe.width}x${probe.height}`}
            accent="amber"
          />
        </div>
      )}

      {/* Segment config */}
      <Card className="mb-6 animate-in stagger-3">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-text">セグメント設定</h3>
          <Button variant="ghost" size="sm" onClick={addSegment}>
            <Plus size={12} className="mr-1" />
            追加
          </Button>
        </div>

        <div className="space-y-3">
          {segments.map((seg, i) => (
            <div
              key={i}
              className="flex items-end gap-3 py-2 px-3 rounded-lg bg-surface-0/30"
            >
              <Input
                label="ラベル"
                value={seg.label}
                onChange={(e) => updateSegment(i, "label", e.target.value)}
                className="!w-24"
              />
              <Input
                label="開始"
                value={seg.start}
                onChange={(e) => updateSegment(i, "start", e.target.value)}
                placeholder="HH:MM:SS"
                className="!w-28"
              />
              <Input
                label="終了"
                value={seg.end}
                onChange={(e) => updateSegment(i, "end", e.target.value)}
                placeholder="HH:MM:SS"
                className="!w-28"
              />
              <button
                onClick={() => removeSegment(i)}
                disabled={segments.length <= 1}
                className="p-2 text-muted hover:text-rose transition-colors rounded-lg hover:bg-rose/10 disabled:opacity-30"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* Encode settings */}
      <Card className="mb-6 animate-in stagger-4">
        <h3 className="text-sm font-bold mb-4 text-text">エンコード設定</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-[11px] text-overlay tracking-wide uppercase mb-1.5">
              CRF ({crf})
            </label>
            <input
              type="range"
              min={0}
              max={51}
              value={crf}
              onChange={(e) => setCrf(Number(e.target.value))}
              className="w-full accent-amber h-2 bg-surface-1 rounded-full appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-muted mt-1">
              <span>高品質 (0)</span>
              <span>低品質 (51)</span>
            </div>
          </div>
          <Select
            label="プリセット"
            options={presetOptions}
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
          />
          <Input
            label="出力パス (任意)"
            value={outputPath}
            onChange={(e) => setOutputPath(e.target.value)}
            placeholder="未指定の場合は自動生成"
          />
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={handleEncode}
            disabled={encoding || !inputPath.trim()}
          >
            {encoding ? (
              <Loader2 size={14} className="mr-1.5 animate-spin" />
            ) : (
              <Play size={14} className="mr-1.5" />
            )}
            エンコード開始
          </Button>
          {encodeDone && (
            <Badge variant="success">
              <Check size={12} className="mr-1" />
              完了
            </Badge>
          )}
          {encodeError && (
            <span className="text-xs text-rose flex items-center gap-1">
              <AlertCircle size={12} />
              {encodeError}
            </span>
          )}
        </div>
      </Card>

      {/* Log output */}
      {(logs.length > 0 || encoding) && (
        <Card className="animate-in stagger-5">
          <div className="flex items-center gap-2 mb-3">
            <FileText size={14} className="text-amber" />
            <h3 className="text-sm font-bold text-text">ログ出力</h3>
            {encoding && (
              <Loader2 size={12} className="text-amber animate-spin" />
            )}
          </div>
          <textarea
            ref={logRef}
            readOnly
            value={logs.join("\n")}
            className="w-full h-64 bg-void/50 border border-border/50 rounded-lg p-3 text-xs font-mono text-subtext resize-none focus:outline-none"
          />
        </Card>
      )}
    </>
  );
}
