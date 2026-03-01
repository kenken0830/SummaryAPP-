"use client";

import { useState, useRef } from "react";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Select from "@/components/ui/select";
import Input from "@/components/ui/input";
import Button from "@/components/ui/button";
import StatCard from "@/components/ui/stat-card";
import Badge from "@/components/ui/badge";
import {
  Upload,
  Loader2,
  AlertCircle,
  Download,
  Subtitles,
  Check,
  FileText,
  Clock,
} from "lucide-react";
import type { TranscriptionResult } from "@/types";
import { cn } from "@/lib/utils";

const modelOptions = [
  { value: "tiny", label: "tiny (最速・低精度)" },
  { value: "base", label: "base (バランス)" },
  { value: "small", label: "small (推奨)" },
  { value: "medium", label: "medium (高精度)" },
  { value: "large", label: "large (最高精度)" },
];

export default function SrtPage() {
  const [file, setFile] = useState<File | null>(null);
  const [model, setModel] = useState("small");
  const [maxChars, setMaxChars] = useState("10");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TranscriptionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileDrop(e: React.DragEvent) {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) setFile(droppedFile);
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (selected) setFile(selected);
  }

  async function handleTranscribe() {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("model", model);
      formData.append("max_chars", maxChars);

      const res = await fetch("/api/srt/transcribe", {
        method: "POST",
        body: formData,
      });

      const data: TranscriptionResult = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "変換に失敗しました");
      }
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "エラーが発生しました");
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadSrt() {
    if (!result?.srt) return;
    const blob = new Blob([result.srt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const baseName = file?.name?.replace(/\.[^.]+$/, "") ?? "output";
    a.download = `${baseName}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function formatDuration(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}分${s}秒`;
  }

  return (
    <>
      <PageHeader title="字幕生成" subtitle="AI Whisper変換" />

      {/* Upload area */}
      <Card className="mb-6 animate-in stagger-1">
        <div className="flex items-center gap-2 mb-4">
          <Subtitles size={16} className="text-rose" />
          <h3 className="text-sm font-bold text-text">音声ファイル</h3>
        </div>

        {/* File drop zone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleFileDrop}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200",
            file
              ? "border-emerald/40 bg-emerald/5"
              : "border-border hover:border-border-glow hover:bg-surface-0/30"
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,video/*,.mp3,.wav,.mp4,.m4a,.ogg,.flac,.webm"
            onChange={handleFileSelect}
            className="hidden"
          />
          {file ? (
            <div className="flex items-center justify-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald/10 flex items-center justify-center">
                <Check size={20} className="text-emerald" />
              </div>
              <div className="text-left">
                <p className="text-sm font-medium text-text">{file.name}</p>
                <p className="text-[11px] text-subtext">
                  {(file.size / 1024 / 1024).toFixed(1)} MB
                </p>
              </div>
            </div>
          ) : (
            <>
              <Upload size={28} className="text-muted mx-auto mb-2" />
              <p className="text-sm text-subtext">
                クリックまたはドラッグ&ドロップ
              </p>
              <p className="text-[11px] text-muted mt-1">
                MP3, WAV, MP4, M4A, OGG, FLAC, WebM
              </p>
            </>
          )}
        </div>

        {/* Settings */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <Select
            label="モデル"
            options={modelOptions}
            value={model}
            onChange={(e) => setModel(e.target.value)}
          />
          <Input
            label="最大文字数/行"
            type="number"
            min={1}
            max={50}
            value={maxChars}
            onChange={(e) => setMaxChars(e.target.value)}
          />
          <div className="flex items-end">
            <Button
              onClick={handleTranscribe}
              disabled={!file || loading}
              className="w-full"
            >
              {loading ? (
                <Loader2 size={14} className="mr-1.5 animate-spin" />
              ) : (
                <Subtitles size={14} className="mr-1.5" />
              )}
              変換する
            </Button>
          </div>
        </div>
      </Card>

      {/* Error */}
      {error && (
        <Card className="flex items-center gap-3 p-4 mb-6 animate-in">
          <AlertCircle size={18} className="text-rose" />
          <span className="text-sm text-rose">{error}</span>
        </Card>
      )}

      {/* Loading indicator */}
      {loading && (
        <Card className="text-center py-12 mb-6 animate-in">
          <Loader2 size={32} className="text-rose animate-spin mx-auto mb-3" />
          <p className="text-sm text-subtext">音声を解析中...</p>
          <p className="text-[11px] text-muted mt-1">
            ファイルサイズによって数分かかる場合があります
          </p>
        </Card>
      )}

      {/* Result */}
      {result && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6 animate-in stagger-1">
            <StatCard
              label="セグメント数"
              value={result.segments_count}
              accent="rose"
            />
            <StatCard
              label="音声長"
              value={formatDuration(result.duration)}
              accent="cyan"
            />
            <StatCard
              label="使用モデル"
              value={result.model_used}
              accent="lavender"
            />
            <StatCard
              label="言語"
              value={result.language}
              accent="amber"
            />
          </div>

          {/* SRT Preview */}
          <Card className="mb-6 animate-in stagger-2">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileText size={14} className="text-rose" />
                <h3 className="text-sm font-bold text-text">SRT プレビュー</h3>
              </div>
              <Button size="sm" onClick={handleDownloadSrt}>
                <Download size={12} className="mr-1" />
                SRT ダウンロード
              </Button>
            </div>
            <pre className="bg-void/50 border border-border/50 rounded-lg p-4 text-xs font-mono text-subtext max-h-[400px] overflow-auto whitespace-pre-wrap leading-relaxed">
              {result.srt}
            </pre>
          </Card>

          {/* Full text */}
          <Card className="animate-in stagger-3">
            <div className="flex items-center gap-2 mb-3">
              <Clock size={14} className="text-cyan" />
              <h3 className="text-sm font-bold text-text">全文テキスト</h3>
            </div>
            <p className="text-xs text-subtext leading-relaxed whitespace-pre-wrap">
              {result.full_text}
            </p>
          </Card>
        </>
      )}
    </>
  );
}
