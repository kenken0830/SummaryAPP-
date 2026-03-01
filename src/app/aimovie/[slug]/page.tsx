"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import Button from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import {
  Loader2,
  AlertCircle,
  Copy,
  Check,
  FileText,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Image,
  Film,
  Clock,
  Hash,
  Mic,
  Sparkles,
  Video,
  History,
  Save,
  RotateCcw,
  Trash2,
  Eye,
  ArrowLeft,
  X,
  Volume2,
  Plus,
  Wand2,
  ClipboardPaste,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AIMovieProject, PipelineStepEntry } from "@/types";

const statusColor: Record<string, string> = {
  pending: "bg-muted border-muted",
  "in-progress": "bg-amber/20 border-amber",
  completed: "bg-emerald/20 border-emerald",
};

const statusLabel: Record<string, string> = {
  pending: "未着手",
  "in-progress": "進行中",
  completed: "完了",
};

interface FileContent {
  name: string;
  content: string;
  loading: boolean;
  error: boolean;
}

/* ── Shotlist table parser ── */
interface ShotCut {
  cutNumber: string;
  timecode: string;
  duration: string;
  shotType: string;
  visual: string;
  audio: string;
  notes: string;
  chapter: string;
}

const shotTypeColor: Record<string, string> = {
  FC: "bg-blue/15 text-blue",
  SC: "bg-emerald/15 text-emerald",
  TX: "bg-amber/15 text-amber",
  "FC+TX": "bg-violet/15 text-violet",
  "SC+TX": "bg-cyan/15 text-cyan",
  "SC+FC": "bg-teal/15 text-teal",
  DG: "bg-rose/15 text-rose",
  AN: "bg-pink/15 text-pink",
};

function parseShotlist(content: string): ShotCut[] {
  const lines = content.split("\n");
  const cuts: ShotCut[] = [];
  let currentChapter = "";
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("### ")) {
      currentChapter = trimmed.replace(/^###\s+/, "");
      continue;
    }
    if (!trimmed.startsWith("|")) continue;
    const cells = trimmed.split("|").map((c) => c.trim()).filter(Boolean);
    if (cells.length < 6) continue;
    const first = cells[0];
    if (first === "Cut#" || first === "Cut" || first.startsWith("---") || first.startsWith("Timecode")) continue;
    if (/^-+$/.test(first)) continue;
    if (!/^\d{2,4}$/.test(first)) continue;
    cuts.push({
      cutNumber: first,
      timecode: cells[1] || "",
      duration: cells[2] || "",
      shotType: cells[3] || "",
      visual: cells[4] || "",
      audio: cells[5] || "",
      notes: cells[6] || "",
      chapter: currentChapter,
    });
  }
  return cuts;
}

/* ── Prompts file parser ── */
interface PromptCut {
  cutNumber: string;
  timecode: string;
  duration: string;
  shotType: string;
  dialogue: string;
  imagePrompt: string;
  videoPrompt: string;
  voicePrompt: string;
}

/* ── ElevenLabs v3 voice prompt generator ── */
function generateVoicePrompt(dialogue: string, shotType: string, cutNumber: string, notes: string): string {
  if (!dialogue || dialogue === "（なし - SE音のみ）" || dialogue === "（なし - BGMフェードイン）" || dialogue === "（なし）") {
    return "";
  }

  // Determine emotional/delivery tags based on context
  const cutNum = parseInt(cutNumber, 10);
  let tags: string[] = [];
  let pacing = "";

  // Analyze dialogue content for emotional cues
  const d = dialogue;
  if (d.includes("はい、どうも") || d.includes("挨拶")) {
    tags.push("[cheerfully]", "[warm tone]");
    pacing = "moderate";
  } else if (d.includes("注意") || d.includes("リスク") || d.includes("⚠") || d.includes("削除")) {
    tags.push("[serious tone]", "[cautionary]");
    pacing = "slower";
  } else if (d.includes("すごい") || d.includes("見て") || d.includes("！") || d.includes("できる")) {
    tags.push("[excited]", "[enthusiastic]");
    pacing = "slightly faster";
  } else if (d.includes("ということで") || d.includes("まとめ") || d.includes("最後")) {
    tags.push("[warm tone]", "[concluding]");
    pacing = "measured";
  } else if (d.includes("チャンネル登録") || d.includes("よろしく")) {
    tags.push("[friendly]", "[encouraging]");
    pacing = "upbeat";
  } else if (d.includes("？") || d.includes("思います") || d.includes("かも")) {
    tags.push("[thoughtful]", "[conversational]");
    pacing = "natural";
  } else if (d.includes("じゃ") || d.includes("見て") || d.includes("早速")) {
    tags.push("[energetic]", "[transition]");
    pacing = "slightly faster";
  } else {
    tags.push("[natural]", "[conversational]");
    pacing = "moderate";
  }

  // Shot type adjustments
  if (shotType.includes("TX") && !shotType.includes("FC")) {
    // Text-only cuts: no voice needed
    return "";
  }
  if (shotType === "FC") {
    tags.push("[direct to camera]");
  }

  // Chapter/section context
  if (cutNum <= 12) {
    // Hook section: more energetic
    if (!tags.includes("[cheerfully]") && !tags.includes("[excited]")) {
      tags = tags.filter(t => t !== "[natural]");
      tags.push("[engaging]");
    }
  } else if (cutNum >= 85) {
    // Ending: warm wrap-up
    if (!tags.includes("[warm tone]")) tags.push("[warm tone]");
  }

  // Build the voice prompt
  const tagStr = tags.join(" ");
  const cleanDialogue = dialogue
    .replace(/[「」]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Add natural pauses with ellipsis for long sentences
  let processedDialogue = cleanDialogue;
  if (cleanDialogue.length > 60) {
    // Add breathing pauses at natural break points
    processedDialogue = cleanDialogue
      .replace(/、/g, "、...")
      .replace(/。/g, "。 ");
  }

  return `${tagStr}\n${processedDialogue}`;
}

function parsePrompts(content: string): PromptCut[] {
  const cuts: PromptCut[] = [];
  const sections = content.split(/^## Cut /m).filter(Boolean);
  for (const section of sections) {
    const lines = section.split("\n");
    const cutNum = lines[0]?.trim() || "";
    if (!/^\d{2,4}$/.test(cutNum)) continue;

    let timecode = "";
    let duration = "";
    let shotType = "";
    let dialogue = "";
    let imagePrompt = "";
    let videoPrompt = "";
    let voicePrompt = "";

    for (const line of lines) {
      if (line.startsWith("**タイムコード**:")) timecode = line.replace("**タイムコード**:", "").trim();
      if (line.startsWith("**尺**:")) duration = line.replace("**尺**:", "").trim();
      if (line.startsWith("**画種**:")) shotType = line.replace("**画種**:", "").trim();
      if (line.startsWith("**セリフ**:")) dialogue = line.replace("**セリフ**:", "").trim();
      if (line.startsWith("**画像プロンプト**:")) imagePrompt = line.replace("**画像プロンプト**:", "").trim();
      if (line.startsWith("**動画プロンプト**:")) videoPrompt = line.replace("**動画プロンプト**:", "").trim();
      if (line.startsWith("**音声プロンプト**:")) voicePrompt = line.replace("**音声プロンプト**:", "").trim();
    }

    // Auto-generate voice prompt if not present in file
    if (!voicePrompt && dialogue) {
      voicePrompt = generateVoicePrompt(dialogue, shotType, cutNum, "");
    }

    cuts.push({ cutNumber: cutNum, timecode, duration, shotType, dialogue, imagePrompt, videoPrompt, voicePrompt });
  }
  return cuts;
}

/* ── Prompt version history ── */
interface PromptVersion {
  filename: string;
  version: number;
  modified: string;
  size: number;
  isCurrent: boolean;
  title?: string;
  cutCount?: number;
}

function extractVersionFileList(
  fileList: { name: string; size: number; modified: string }[],
  baseName: string
): PromptVersion[] {
  const versions: PromptVersion[] = [];
  const currentFile = `${baseName}.md`;
  const versionPattern = new RegExp(`^${baseName}-v(\\d+)\\.md$`);
  for (const f of fileList) {
    if (f.name === currentFile) {
      versions.push({ filename: f.name, version: 0, modified: f.modified, size: f.size, isCurrent: true });
    }
    const m = f.name.match(versionPattern);
    if (m) {
      versions.push({ filename: f.name, version: parseInt(m[1], 10), modified: f.modified, size: f.size, isCurrent: false });
    }
  }
  // Sort: current first, then by version descending
  versions.sort((a, b) => {
    if (a.isCurrent) return -1;
    if (b.isCurrent) return 1;
    return b.version - a.version;
  });
  return versions;
}

/** Extract title/cuts metadata from prompts file content */
function extractPromptMeta(content: string): { title?: string; cutCount?: number } {
  let title: string | undefined;
  let cutCount: number | undefined;
  const titleMatch = content.match(/<!--\s*meta:title=(.+?)\s*-->/);
  if (titleMatch) title = titleMatch[1];
  const cutsMatch = content.match(/<!--\s*meta:cuts=(\d+)\s*-->/);
  if (cutsMatch) cutCount = parseInt(cutsMatch[1], 10);
  // Fallback: extract title from second heading line
  if (!title) {
    const lines = content.split("\n").slice(0, 5);
    for (const line of lines) {
      if (line.startsWith("# ") && !line.includes("カット別") && !line.includes("プロンプト")) {
        title = line.replace(/^#\s+/, "").trim();
        break;
      }
    }
  }
  // Fallback: count cuts
  if (!cutCount) {
    const cutMatches = content.match(/^## Cut \d+/gm);
    if (cutMatches) cutCount = cutMatches.length;
  }
  return { title, cutCount };
}

/** Map step ID → base file name for version history */
function getStepBaseName(entry: PipelineStepEntry): string {
  if (entry.jpFile) return entry.jpFile.replace(/\.md$/, "");
  // Fallback: use step.id
  return entry.step.id;
}

/** Step ID → Japanese label mapping for UI */
const stepLabelMap: Record<string, string> = {
  brief: "企画ブリーフ",
  "hook-pack": "フックバック",
  structure: "構成表",
  script: "ナレーション台本",
  shotlist: "カット割り",
  "demo-runbook": "実演手順書",
  "publish-kit": "公開キット",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${mm}/${dd} ${hh}:${min}`;
}

/* ── Shotlist → Prompts generator ── */
function autoExtractTitle(shotlistText: string): string {
  const m = shotlistText.match(/^#\s+Shot List:\s*(.+)/m);
  if (m) return m[1].trim();
  const h = shotlistText.match(/^#\s+(.+)/m);
  if (h) return h[1].trim();
  return "新規プロンプト";
}

function generatePromptsFromShotlist(shotlistText: string, title: string): string {
  const cuts = parseShotlist(shotlistText);
  if (cuts.length === 0) return "";

  const sections: string[] = [
    `<!-- meta:title=${title} -->`,
    `<!-- meta:cuts=${cuts.length} -->`,
    `<!-- meta:generated=${new Date().toISOString()} -->`,
    `# カット別 画像・動画プロンプト`,
    `# ${title}`,
    "",
    "---",
    "",
  ];

  for (const cut of cuts) {
    const st = cut.shotType;
    const vis = cut.visual;
    const audio = cut.audio;
    const notes = cut.notes;
    const isFC = st.includes("FC");
    const isSC = st.includes("SC");
    const isTX = st.includes("TX");
    const isDG = st === "DG";
    const isAN = st === "AN";

    // Determine dialogue
    let dialogue = "（なし）";
    if (audio.includes("ナレーション") || audio.includes("セリフ")) {
      // Extract dialogue hint from visual/notes
      const quoteMatch = vis.match(/[「＋](.+?)[」]/);
      if (quoteMatch) {
        dialogue = `「${quoteMatch[1]}」`;
      } else if (vis.includes("話者")) {
        dialogue = `「（台本参照 - Cut ${cut.cutNumber}）」`;
      } else {
        dialogue = `「（ナレーション - Cut ${cut.cutNumber}）」`;
      }
    }
    if (audio === "SE" || audio.includes("SE音")) {
      dialogue = "（なし - SE音のみ）";
    }
    if (audio.includes("BGM") && !audio.includes("ナレーション")) {
      dialogue = "（なし - BGMフェードイン）";
    }

    // Generate image prompt based on shot type and visual description
    let imagePrompt = "";
    if (isTX && !isFC && !isSC) {
      // Text overlay only
      const textContent = vis.replace(/テロップ/g, "text overlay").replace(/話者\s*\+?\s*/, "");
      imagePrompt = `Bold Japanese typography text overlay on dark gradient background. Content: "${vis}". Modern sans-serif font, subtle gradient glow effect, minimal cinematic title card style, professional presentation aesthetic, dark theme.`;
    } else if (isFC && isTX) {
      // Face cam + text overlay
      const telopContent = vis.match(/テロップ[「＋](.+?)[」]/)?.[1] || vis;
      imagePrompt = `YouTube video frame: presenter speaking to camera (face cam) with Japanese text overlay "${telopContent}". Modern studio setup, warm lighting, dark background, lower-third text design with accent color, professional YouTube aesthetic, 16:9 aspect ratio.`;
    } else if (isFC) {
      // Face cam only
      imagePrompt = `YouTube presenter speaking directly to camera. Clean studio background, professional lighting, friendly expression, modern setup with subtle bokeh background, 16:9 aspect ratio, warm tones.`;
    } else if (isSC && isTX) {
      // Screen capture + text
      imagePrompt = `Screen recording mockup: ${vis}. Dark theme UI, modern flat design, with Japanese text annotation overlay, clean layout, professional tutorial screenshot aesthetic.`;
    } else if (isSC) {
      // Screen capture
      imagePrompt = `Screen recording mockup: ${vis}. Dark theme interface, modern flat UI design, realistic screenshot composition, professional software tutorial aesthetic, 16:9 aspect ratio.`;
    } else if (isDG) {
      // Diagram
      imagePrompt = `Clean infographic diagram: ${vis}. Minimal flat design, dark background, accent color highlights, professional data visualization, modern tech presentation style.`;
    } else if (isAN) {
      // Animation
      imagePrompt = `Motion graphics illustration: ${vis}. Smooth vector animation style, dark background with vibrant accent colors, modern motion design aesthetic.`;
    } else {
      imagePrompt = `${vis}. Professional YouTube video frame, modern dark theme aesthetic, 16:9 aspect ratio.`;
    }

    // Generate video prompt
    let videoPrompt = "";
    const durSec = parseInt(cut.duration.replace(/s$/, ""), 10) || 5;
    if (isTX && !isFC && !isSC) {
      videoPrompt = `Text animation: "${vis}" appears with fade-in and subtle scale effect. ${durSec}-second duration, smooth easing, dark background with gradient, modern kinetic typography.`;
    } else if (isFC) {
      videoPrompt = `Presenter talking to camera, natural gestures and expressions, ${durSec}-second clip. Slight camera movement for dynamism, professional studio lighting, warm color grading.`;
    } else if (isSC) {
      videoPrompt = `Screen recording: ${vis}. Cursor moves naturally across the interface, UI elements respond to interactions, ${durSec}-second clip, dark theme, smooth scrolling and transitions.`;
    } else {
      videoPrompt = `${vis}. ${durSec}-second clip, smooth motion, dark theme aesthetic, professional production quality.`;
    }

    // Generate voice prompt
    const voicePrompt = generateVoicePrompt(dialogue, st, cut.cutNumber, notes);

    sections.push(`## Cut ${cut.cutNumber}`);
    sections.push(`**タイムコード**: ${cut.timecode}`);
    sections.push(`**尺**: ${cut.duration}`);
    sections.push(`**画種**: ${st}`);
    sections.push(`**セリフ**: ${dialogue}`);
    sections.push(`**画像プロンプト**: ${imagePrompt}`);
    sections.push(`**動画プロンプト**: ${videoPrompt}`);
    if (voicePrompt) {
      sections.push(`**音声プロンプト**: ${voicePrompt}`);
    }
    sections.push("");
    sections.push("---");
    sections.push("");
  }

  // Embed source shotlist at the end
  sections.push("");
  sections.push("<!-- source:start -->");
  sections.push(shotlistText);
  sections.push("<!-- source:end -->");

  return sections.join("\n");
}

/* ── Copy Button ── */
function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }
  return (
    <button
      onClick={handleCopy}
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-all duration-200 shrink-0",
        copied
          ? "bg-emerald/15 text-emerald"
          : "bg-surface-1 text-subtext hover:text-text hover:bg-surface-2"
      )}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {label ?? (copied ? "コピー済" : "コピー")}
    </button>
  );
}

/* ── Per-cut card for shotlist table view ── */
function ShotCutCard({ cut }: { cut: ShotCut }) {
  return (
    <div className="bg-surface-0/50 border border-border rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="flex items-center gap-1 text-xs font-mono font-bold text-text">
          <Hash size={12} className="text-accent" />
          {cut.cutNumber}
        </span>
        <span className="flex items-center gap-1 text-[11px] text-subtext font-mono">
          <Clock size={11} />
          {cut.timecode}
        </span>
        <Badge variant="default">{cut.duration}</Badge>
        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium", shotTypeColor[cut.shotType] || "bg-surface-1 text-subtext")}>
          {cut.shotType}
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-accent">
            <Image size={12} />
            画面要素
          </span>
          <CopyButton text={cut.visual} />
        </div>
        <div className="bg-void/60 rounded-md px-3 py-2 text-xs text-text font-mono leading-relaxed select-all cursor-text">
          {cut.visual}
        </div>
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-cyan">
            <Film size={12} />
            音声
          </span>
          <CopyButton text={cut.audio} />
        </div>
        <div className="bg-void/60 rounded-md px-3 py-2 text-xs text-subtext font-mono leading-relaxed select-all cursor-text">
          {cut.audio}
        </div>
      </div>
      {cut.notes && (
        <div className="flex items-center gap-2 pt-0.5">
          <span className="text-[10px] text-muted">備考:</span>
          <span className="text-[11px] text-subtext">{cut.notes}</span>
        </div>
      )}
    </div>
  );
}

/* ── Per-cut card for PROMPTS view (image/video prompts + dialogue) ── */
function PromptCutCard({ cut }: { cut: PromptCut }) {
  return (
    <div className="bg-surface-0/50 border border-border rounded-lg p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="flex items-center gap-1 text-sm font-mono font-bold text-text">
          <Hash size={14} className="text-accent" />
          {cut.cutNumber}
        </span>
        <span className="flex items-center gap-1 text-[11px] text-subtext font-mono">
          <Clock size={11} />
          {cut.timecode}
        </span>
        <Badge variant="default">{cut.duration}</Badge>
        <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium", shotTypeColor[cut.shotType] || "bg-surface-1 text-subtext")}>
          {cut.shotType}
        </span>
      </div>

      {/* Dialogue / Narration */}
      {cut.dialogue && cut.dialogue !== "（なし - SE音のみ）" && cut.dialogue !== "（なし - BGMフェードイン）" && cut.dialogue !== "（なし）" && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-amber">
              <Mic size={12} />
              セリフ
            </span>
            <CopyButton text={cut.dialogue} />
          </div>
          <div className="bg-amber/5 border border-amber/20 rounded-md px-3 py-2 text-xs text-text leading-relaxed select-all cursor-text">
            {cut.dialogue}
          </div>
        </div>
      )}

      {/* Image Prompt */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-accent">
            <Sparkles size={12} />
            画像プロンプト
          </span>
          <CopyButton text={cut.imagePrompt} />
        </div>
        <div className="bg-accent/5 border border-accent/20 rounded-md px-3 py-2 text-xs text-text font-mono leading-relaxed select-all cursor-text whitespace-pre-wrap">
          {cut.imagePrompt}
        </div>
      </div>

      {/* Video Prompt */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-cyan">
            <Video size={12} />
            動画プロンプト
          </span>
          <CopyButton text={cut.videoPrompt} />
        </div>
        <div className="bg-cyan/5 border border-cyan/20 rounded-md px-3 py-2 text-xs text-text font-mono leading-relaxed select-all cursor-text whitespace-pre-wrap">
          {cut.videoPrompt}
        </div>
      </div>

      {/* Voice Prompt (ElevenLabs v3) */}
      {cut.voicePrompt && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald">
              <Volume2 size={12} />
              音声プロンプト
              <span className="text-[9px] text-muted font-normal ml-1">ElevenLabs v3</span>
            </span>
            <CopyButton text={cut.voicePrompt} />
          </div>
          <div className="bg-emerald/5 border border-emerald/20 rounded-md px-3 py-2 text-xs text-text font-mono leading-relaxed select-all cursor-text whitespace-pre-wrap">
            {cut.voicePrompt}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Shotlist table view with chapter grouping ── */
function ShotlistView({ content }: { content: string }) {
  const cuts = useMemo(() => parseShotlist(content), [content]);
  const [collapsedChapters, setCollapsedChapters] = useState<Set<string>>(new Set());
  if (cuts.length === 0) return null;

  const chapters: { name: string; cuts: ShotCut[] }[] = [];
  let current: { name: string; cuts: ShotCut[] } | null = null;
  for (const cut of cuts) {
    if (!current || current.name !== cut.chapter) {
      current = { name: cut.chapter || "カット", cuts: [] };
      chapters.push(current);
    }
    current.cuts.push(cut);
  }

  function toggleChapter(name: string) {
    setCollapsedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <h4 className="text-[11px] text-overlay tracking-wide uppercase">
        カット別ビュー ({cuts.length}カット)
      </h4>
      {chapters.map((ch) => {
        const isCollapsed = collapsedChapters.has(ch.name);
        return (
          <div key={ch.name}>
            <button onClick={() => toggleChapter(ch.name)} className="flex items-center gap-2 w-full text-left mb-2 group">
              {isCollapsed
                ? <ChevronRight size={14} className="text-muted group-hover:text-subtext transition-colors" />
                : <ChevronDown size={14} className="text-muted group-hover:text-subtext transition-colors" />}
              <span className="text-xs font-bold text-text">{ch.name}</span>
              <Badge variant="default">{ch.cuts.length}カット</Badge>
            </button>
            {!isCollapsed && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 ml-5">
                {ch.cuts.map((cut) => <ShotCutCard key={cut.cutNumber} cut={cut} />)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Prompts view ── */
function PromptsView({ content }: { content: string }) {
  const cuts = useMemo(() => parsePrompts(content), [content]);
  const [collapsedChapters, setCollapsedChapters] = useState<Set<string>>(new Set());
  if (cuts.length === 0) return null;

  // Group into chapters by cut number ranges
  const chapterRanges: { name: string; start: number; end: number }[] = [
    { name: "Chapter 0: Hook / イントロ", start: 1, end: 12 },
    { name: "Chapter 1: セットアップ", start: 13, end: 19 },
    { name: "Chapter 2: デスクトップ整理", start: 20, end: 34 },
    { name: "Chapter 3: 確定申告", start: 35, end: 49 },
    { name: "Chapter 4: 旅行/デートプラン", start: 50, end: 57 },
    { name: "Chapter 5: X分析スキル作成", start: 58, end: 78 },
    { name: "Chapter 6: コネクタ/スケジュール", start: 79, end: 82 },
    { name: "Chapter 7: 料金プラン", start: 83, end: 84 },
    { name: "Chapter 8: おわりに", start: 85, end: 90 },
  ];

  const chapters = chapterRanges.map((range) => ({
    name: range.name,
    cuts: cuts.filter((c) => {
      const n = parseInt(c.cutNumber, 10);
      return n >= range.start && n <= range.end;
    }),
  })).filter((ch) => ch.cuts.length > 0);

  function toggleChapter(name: string) {
    setCollapsedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <h4 className="text-[11px] text-overlay tracking-wide uppercase">
        プロンプトビュー ({cuts.length}カット)
      </h4>
      {chapters.map((ch) => {
        const isCollapsed = collapsedChapters.has(ch.name);
        return (
          <div key={ch.name}>
            <button onClick={() => toggleChapter(ch.name)} className="flex items-center gap-2 w-full text-left mb-2 group">
              {isCollapsed
                ? <ChevronRight size={14} className="text-muted group-hover:text-subtext transition-colors" />
                : <ChevronDown size={14} className="text-muted group-hover:text-subtext transition-colors" />}
              <span className="text-xs font-bold text-text">{ch.name}</span>
              <Badge variant="default">{ch.cuts.length}カット</Badge>
            </button>
            {!isCollapsed && (
              <div className="grid grid-cols-1 gap-3 ml-5">
                {ch.cuts.map((cut) => <PromptCutCard key={cut.cutNumber} cut={cut} />)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Main page ── */
export default function AIMovieProjectPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [project, setProject] = useState<AIMovieProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStep, setSelectedStep] = useState<number>(0);
  const [files, setFiles] = useState<FileContent[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [collapsedFiles, setCollapsedFiles] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<"raw" | "cuts" | "prompts">("prompts");
  const [promptsContent, setPromptsContent] = useState<string | null>(null);
  const [promptsLoading, setPromptsLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [promptVersions, setPromptVersions] = useState<PromptVersion[]>([]);
  const [viewingVersion, setViewingVersion] = useState<PromptVersion | null>(null);
  const [historySaving, setHistorySaving] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [generateInput, setGenerateInput] = useState("");
  const [generateTitle, setGenerateTitle] = useState("");
  const [generating, setGenerating] = useState(false);

  const fetchProject = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`/api/aimovie/projects/${slug}`, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error("プロジェクトの取得に失敗しました");
      const data = await res.json();
      setProject(data);
      if (data.steps?.length > 0) {
        const activeIdx = data.steps.findIndex(
          (s: PipelineStepEntry) => s.status !== "completed"
        );
        setSelectedStep(activeIdx >= 0 ? activeIdx : 0);
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setError("サーバーに接続できません（タイムアウト）");
      } else {
        setError(e instanceof Error ? e.message : "エラーが発生しました");
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  function getFileList(entry: PipelineStepEntry): string[] {
    const list: string[] = [];
    if (entry.jpFile) list.push(entry.jpFile);
    if (entry.enFile) list.push(entry.enFile);
    (entry.versions ?? []).forEach((v) => { if (!list.includes(v)) list.push(v); });
    return list;
  }

  const loadAllFiles = useCallback(async (entry: PipelineStepEntry) => {
    const fileNames = getFileList(entry);
    if (fileNames.length === 0) {
      setFiles([]);
      return;
    }
    setFilesLoading(true);
    setCollapsedFiles(new Set());
    const results = await Promise.all(
      fileNames.map(async (name): Promise<FileContent> => {
        try {
          const res = await fetch(`/api/aimovie/projects/${slug}/file?name=${encodeURIComponent(name)}`);
          if (!res.ok) return { name, content: "", loading: false, error: true };
          const data = await res.json();
          return { name, content: data.content ?? "", loading: false, error: false };
        } catch {
          return { name, content: "", loading: false, error: true };
        }
      })
    );
    setFiles(results);
    setFilesLoading(false);
  }, [slug]);

  // Load the current step file content (e.g., prompts.md, brief.md)
  const loadStepContent = useCallback(async (baseName: string) => {
    setPromptsLoading(true);
    const fileName = `${baseName}.md`;
    try {
      const res = await fetch(`/api/aimovie/projects/${slug}/file?name=${encodeURIComponent(fileName)}`);
      if (res.ok) {
        const data = await res.json();
        setPromptsContent(data.content ?? null);
      } else {
        setPromptsContent(null);
      }
    } catch {
      setPromptsContent(null);
    }
    setPromptsLoading(false);
  }, [slug]);

  // Fetch version history for a given step base name
  const loadVersionHistory = useCallback(async (baseName: string) => {
    try {
      const res = await fetch(`/api/aimovie/projects/${slug}/files`);
      if (!res.ok) return;
      const fileList = await res.json();
      const versions = extractVersionFileList(fileList, baseName);
      // Fetch content of each version to extract title/cutCount
      const enriched = await Promise.all(
        versions.map(async (ver) => {
          try {
            const r = await fetch(`/api/aimovie/projects/${slug}/file?name=${encodeURIComponent(ver.filename)}`);
            if (r.ok) {
              const d = await r.json();
              const content = d.content ?? "";
              const meta = extractPromptMeta(content);
              return { ...ver, title: meta.title, cutCount: meta.cutCount };
            }
          } catch { /* ignore */ }
          return ver;
        })
      );
      setPromptVersions(enriched);
    } catch { /* ignore */ }
  }, [slug]);


  const isShotlistStep = project?.steps[selectedStep]?.step.id === "shotlist";

  // Compute current step base name for version/file operations
  const currentStepBase = useMemo(() => {
    if (!project || !project.steps[selectedStep]) return "prompts";
    const entry = project.steps[selectedStep];
    // For shotlist step, the generated content goes to "prompts" (not "shotlist")
    if (entry.step.id === "shotlist") return "prompts";
    return getStepBaseName(entry);
  }, [project, selectedStep]);

  const currentStepLabel = useMemo(() => {
    if (!project || !project.steps[selectedStep]) return "";
    const entry = project.steps[selectedStep];
    return entry.step.label.ja || stepLabelMap[entry.step.id] || entry.step.id;
  }, [project, selectedStep]);

  // Generate/save content for the current step
  const generateForStep = useCallback(async () => {
    if (!generateInput.trim()) return;
    const title = generateTitle.trim() || autoExtractTitle(generateInput);
    const baseName = currentStepBase;
    const targetFile = `${baseName}.md`;
    setGenerating(true);
    try {
      let generated: string;
      // For shotlist step, try structured generation from table
      if (project?.steps[selectedStep]?.step.id === "shotlist") {
        const structured = generatePromptsFromShotlist(generateInput, title);
        if (structured) {
          generated = structured;
        } else {
          generated = [
            `<!-- meta:title=${title} -->`,
            `<!-- meta:generated=${new Date().toISOString()} -->`,
            `# ${title}`,
            "", "---", "",
            generateInput.trim(),
          ].join("\n");
        }
      } else {
        // For all other steps: wrap content with metadata
        generated = [
          `<!-- meta:title=${title} -->`,
          `<!-- meta:generated=${new Date().toISOString()} -->`,
          `# ${title}`,
          "", "---", "",
          generateInput.trim(),
        ].join("\n");
      }
      // If existing content exists, save it to history first
      if (promptsContent) {
        const maxVer = promptVersions.reduce((max, v) => Math.max(max, v.version), 0);
        const nextVer = maxVer + 1;
        await fetch(`/api/aimovie/projects/${slug}/file`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: `${baseName}-v${nextVer}.md`, content: promptsContent }),
        });
      }
      // Save new content
      const res = await fetch(`/api/aimovie/projects/${slug}/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: targetFile, content: generated }),
      });
      if (res.ok) {
        setPromptsContent(generated);
        setViewingVersion(null);
        setGenerateOpen(false);
        setGenerateInput("");
        setGenerateTitle("");
        if (isShotlistStep) setViewMode("prompts");
        await loadVersionHistory(baseName);
        // Also reload files for the step
        if (project && project.steps[selectedStep]) {
          await loadAllFiles(project.steps[selectedStep]);
        }
      }
    } catch {
      alert("保存中にエラーが発生しました。");
    }
    setGenerating(false);
  }, [generateInput, generateTitle, slug, promptsContent, promptVersions, currentStepBase, project, selectedStep, loadVersionHistory, isShotlistStep, loadAllFiles]);

  // Save current step file as a new version ({base}-v{N}.md)
  const saveToHistory = useCallback(async () => {
    if (!promptsContent) return;
    setHistorySaving(true);
    const baseName = currentStepBase;
    try {
      const maxVer = promptVersions.reduce((max, v) => Math.max(max, v.version), 0);
      const nextVer = maxVer + 1;
      const filename = `${baseName}-v${nextVer}.md`;
      const res = await fetch(`/api/aimovie/projects/${slug}/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: filename, content: promptsContent }),
      });
      if (res.ok) {
        await loadVersionHistory(baseName);
      }
    } catch { /* ignore */ }
    setHistorySaving(false);
  }, [slug, promptsContent, promptVersions, currentStepBase, loadVersionHistory]);

  // Load a specific version and display it (read-only)
  const openVersion = useCallback(async (ver: PromptVersion) => {
    if (ver.isCurrent) {
      setViewingVersion(null);
      await loadStepContent(currentStepBase);
      return;
    }
    setPromptsLoading(true);
    try {
      const res = await fetch(`/api/aimovie/projects/${slug}/file?name=${encodeURIComponent(ver.filename)}`);
      if (res.ok) {
        const data = await res.json();
        setPromptsContent(data.content ?? null);
        setViewingVersion(ver);
      }
    } catch { /* ignore */ }
    setPromptsLoading(false);
  }, [slug, currentStepBase, loadStepContent]);

  // Restore a version as the current step file
  const restoreVersion = useCallback(async (ver: PromptVersion) => {
    const label = ver.title || `v${ver.version}`;
    const targetFile = `${currentStepBase}.md`;
    if (!confirm(`「${label}」を最新として復元しますか？\n現在の ${targetFile} は上書きされます。`)) return;
    try {
      const res = await fetch(`/api/aimovie/projects/${slug}/file?name=${encodeURIComponent(ver.filename)}`);
      if (!res.ok) return;
      const data = await res.json();
      const putRes = await fetch(`/api/aimovie/projects/${slug}/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: targetFile, content: data.content }),
      });
      if (putRes.ok) {
        setPromptsContent(data.content);
        setViewingVersion(null);
        await loadVersionHistory(currentStepBase);
      }
    } catch { /* ignore */ }
  }, [slug, currentStepBase, loadVersionHistory]);

  // Delete a version
  const deleteVersion = useCallback(async (ver: PromptVersion) => {
    const label = ver.title || `v${ver.version}`;
    if (!confirm(`「${label}」を削除しますか？`)) return;
    try {
      const res = await fetch(`/api/aimovie/projects/${slug}/file?name=${encodeURIComponent(ver.filename)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (viewingVersion?.filename === ver.filename) {
          setViewingVersion(null);
          await loadStepContent(currentStepBase);
        }
        await loadVersionHistory(currentStepBase);
      }
    } catch { /* ignore */ }
  }, [slug, viewingVersion, currentStepBase, loadStepContent, loadVersionHistory]);

  // Back to current version
  const backToCurrent = useCallback(async () => {
    setViewingVersion(null);
    await loadStepContent(currentStepBase);
  }, [currentStepBase, loadStepContent]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  useEffect(() => {
    if (project && project.steps[selectedStep]) {
      const entry = project.steps[selectedStep];
      loadAllFiles(entry);
      // Load step content and version history for all steps
      const baseName = entry.step.id === "shotlist" ? "prompts" : getStepBaseName(entry);
      loadStepContent(baseName);
      loadVersionHistory(baseName);
      setViewingVersion(null);
      setHistoryOpen(false);
    }
  }, [project, selectedStep, loadAllFiles, loadStepContent, loadVersionHistory]);

  const shotlistContent = useMemo(() => {
    if (!isShotlistStep) return null;
    const jpFile = files.find((f) => !f.error && f.content && !f.name.endsWith("-en.md"));
    return jpFile?.content ?? null;
  }, [isShotlistStep, files]);

  function toggleCollapse(name: string) {
    setCollapsedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  if (loading) {
    return (
      <>
        <PageHeader title={slug} />
        <div className="flex items-center justify-center py-20">
          <Loader2 size={32} className="text-mauve animate-spin" />
        </div>
      </>
    );
  }

  if (error || !project) {
    return (
      <>
        <PageHeader title={slug} />
        <Card className="flex items-center gap-3 p-6">
          <AlertCircle size={20} className="text-rose" />
          <span className="text-sm text-rose">
            {error ?? "プロジェクトが見つかりません"}
          </span>
          <Button variant="ghost" size="sm" onClick={fetchProject}>
            再試行
          </Button>
        </Card>
      </>
    );
  }

  const currentEntry = project.steps[selectedStep];

  return (
    <>
      <PageHeader
        title={project.title || slug}
        subtitle={`プロジェクト: ${slug}`}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => setGenerateOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald/10 text-emerald hover:bg-emerald/20 border border-emerald/20 transition-colors"
          >
            <Wand2 size={14} />
            新規作成
          </button>
          <Button variant="ghost" size="sm" onClick={fetchProject}>
            <RefreshCw size={14} className="mr-1.5" />
            更新
          </Button>
        </div>
      </PageHeader>

      {/* Pipeline Stepper */}
      <Card className="mb-6 animate-in stagger-1">
        <h3 className="text-[11px] text-overlay tracking-wide uppercase mb-4">
          パイプライン
        </h3>
        <div className="flex items-center gap-1 overflow-x-auto pb-2">
          {project.steps.map((entry, i) => (
            <button
              key={entry.step.id}
              onClick={() => setSelectedStep(i)}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0",
                i === selectedStep
                  ? "bg-surface-1 border border-border-glow"
                  : "hover:bg-surface-0/60"
              )}
            >
              <div className={cn("w-2.5 h-2.5 rounded-full border", statusColor[entry.status])} />
              <span className={cn(i === selectedStep ? "text-text" : "text-subtext")}>
                {entry.step.label.ja}
              </span>
            </button>
          ))}
        </div>
      </Card>

      {/* Step Info */}
      <Card className="mb-4 animate-in stagger-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-bold text-text">
              {currentEntry?.step.label.ja}
            </h3>
            <Badge
              variant={
                currentEntry?.status === "completed"
                  ? "success"
                  : currentEntry?.status === "in-progress"
                  ? "warning"
                  : "default"
              }
            >
              {statusLabel[currentEntry?.status] ?? currentEntry?.status}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            {currentEntry?.step.agent && (
              <span className="text-[11px] text-muted">
                エージェント: {currentEntry.step.agent}
              </span>
            )}
            {/* View mode toggle for shotlist */}
            {isShotlistStep && (shotlistContent || promptsContent) && (
              <div className="flex items-center bg-surface-1 rounded-lg p-0.5">
                {promptsContent && (
                  <button
                    onClick={() => setViewMode("prompts")}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-medium transition-all",
                      viewMode === "prompts" ? "bg-accent/15 text-accent" : "text-muted hover:text-subtext"
                    )}
                  >
                    プロンプト
                  </button>
                )}
                {shotlistContent && (
                  <button
                    onClick={() => setViewMode("cuts")}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-medium transition-all",
                      viewMode === "cuts" ? "bg-accent/15 text-accent" : "text-muted hover:text-subtext"
                    )}
                  >
                    カット別
                  </button>
                )}
                <button
                  onClick={() => setViewMode("raw")}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-medium transition-all",
                    viewMode === "raw" ? "bg-accent/15 text-accent" : "text-muted hover:text-subtext"
                  )}
                >
                  原文
                </button>
              </div>
            )}
          </div>
        </div>
        {currentEntry?.step.description.ja && (
          <p className="text-xs text-subtext mt-2">
            {currentEntry.step.description.ja}
          </p>
        )}
      </Card>

      {/* File Contents */}
      {filesLoading || promptsLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={24} className="text-accent animate-spin" />
        </div>
      ) : files.length === 0 && !promptsContent ? (
        <Card className="text-center py-12 animate-in stagger-3">
          <FileText size={32} className="text-muted mx-auto mb-2" />
          <p className="text-sm text-subtext mb-1">このステップにはまだファイルがありません</p>
          <p className="text-xs text-muted mb-4">テキストを貼り付けて{currentStepLabel}を作成できます</p>
          <button
            onClick={() => setGenerateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-emerald text-white hover:bg-emerald/90 transition-colors"
          >
            <Plus size={14} />
            {currentStepLabel}を作成
          </button>
        </Card>
      ) : (
        <>
          {/* Prompts view */}
          {isShotlistStep && viewMode === "prompts" && promptsContent && (
            <Card className="mb-4 animate-in stagger-3">
              {/* History bar */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  {viewingVersion && (
                    <button
                      onClick={backToCurrent}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-amber/10 text-amber hover:bg-amber/20 transition-colors"
                    >
                      <ArrowLeft size={12} />
                      最新に戻る
                    </button>
                  )}
                  {viewingVersion && (
                    <Badge variant="warning">
                      {viewingVersion.title || `v${viewingVersion.version}`} を閲覧中
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!viewingVersion && (
                    <>
                      <button
                        onClick={() => setGenerateOpen(true)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-emerald/10 text-emerald hover:bg-emerald/20 transition-colors"
                      >
                        <Plus size={12} />
                        新規生成
                      </button>
                      <button
                        onClick={saveToHistory}
                        disabled={historySaving}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-accent/10 text-accent hover:bg-accent/20 transition-colors disabled:opacity-50"
                      >
                        {historySaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                        履歴に保存
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setHistoryOpen(!historyOpen)}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors",
                      historyOpen ? "bg-accent/15 text-accent" : "bg-surface-1 text-subtext hover:text-text hover:bg-surface-2"
                    )}
                  >
                    <History size={12} />
                    履歴
                    {promptVersions.length > 1 && (
                      <span className="bg-accent/20 text-accent text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                        {promptVersions.length - 1}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* History panel */}
              {historyOpen && (
                <div className="mb-4 border border-border rounded-lg bg-surface-0/50 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-surface-1/50">
                    <span className="text-[11px] font-medium text-text">生成履歴</span>
                    <button onClick={() => setHistoryOpen(false)} className="text-muted hover:text-subtext">
                      <X size={14} />
                    </button>
                  </div>
                  {promptVersions.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-muted">
                      履歴がありません
                    </div>
                  ) : (
                    <div className="divide-y divide-border max-h-[360px] overflow-y-auto">
                      {promptVersions.map((ver) => {
                        const isActive = ver.isCurrent && !viewingVersion;
                        const isViewing = viewingVersion?.filename === ver.filename;
                        return (
                          <div
                            key={ver.filename}
                            className={cn(
                              "px-3 py-3 group cursor-pointer hover:bg-surface-1/30 transition-colors",
                              (isActive || isViewing) && "bg-accent/5"
                            )}
                            onClick={() => {
                              if (ver.isCurrent) backToCurrent();
                              else openVersion(ver);
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span className="text-xs font-bold text-text truncate">
                                  {ver.title || (ver.isCurrent ? "最新" : `バージョン ${ver.version}`)}
                                </span>
                                {ver.isCurrent && <Badge variant="success">現在</Badge>}
                                {isViewing && <Badge variant="warning">閲覧中</Badge>}
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                {!ver.isCurrent && (
                                  <>
                                    <button
                                      onClick={(e) => { e.stopPropagation(); restoreVersion(ver); }}
                                      className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium bg-accent/10 text-accent hover:bg-accent/20 transition-colors"
                                      title="復元"
                                    >
                                      <RotateCcw size={11} />
                                    </button>
                                    <button
                                      onClick={(e) => { e.stopPropagation(); deleteVersion(ver); }}
                                      className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium bg-rose/10 text-rose hover:bg-rose/20 transition-colors"
                                      title="削除"
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-muted font-mono">
                                {formatDate(ver.modified)}
                              </span>
                              {ver.cutCount && (
                                <span className="text-[10px] text-accent font-medium">{ver.cutCount}カット</span>
                              )}
                              <span className="text-[10px] text-muted">{formatFileSize(ver.size)}</span>
                              {!ver.isCurrent && (
                                <span className="text-[10px] text-muted font-mono">v{ver.version}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <PromptsView content={promptsContent} />
            </Card>
          )}

          {/* No prompts yet - CTA to generate */}
          {isShotlistStep && viewMode === "prompts" && !promptsContent && (
            <Card className="mb-4 animate-in stagger-3 text-center py-12">
              <Wand2 size={32} className="text-muted mx-auto mb-3" />
              <p className="text-sm text-subtext mb-1">プロンプトがまだ生成されていません</p>
              <p className="text-xs text-muted mb-4">Shotlist テーブルを貼り付けて、画像・動画・音声プロンプトを自動生成できます</p>
              <button
                onClick={() => setGenerateOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-emerald text-white hover:bg-emerald/90 transition-colors"
              >
                <Plus size={14} />
                プロンプトを生成
              </button>
            </Card>
          )}

          {/* Shotlist cut view */}
          {isShotlistStep && viewMode === "cuts" && shotlistContent && (
            <Card className="mb-4 animate-in stagger-3">
              <ShotlistView content={shotlistContent} />
            </Card>
          )}

          {/* History bar for non-shotlist steps */}
          {!isShotlistStep && (
            <Card className="mb-4 animate-in stagger-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-overlay tracking-wide uppercase font-medium">
                    {currentStepLabel}
                  </span>
                  {viewingVersion && (
                    <button
                      onClick={backToCurrent}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-amber/10 text-amber hover:bg-amber/20 transition-colors"
                    >
                      <ArrowLeft size={12} />
                      最新に戻る
                    </button>
                  )}
                  {viewingVersion && (
                    <Badge variant="warning">
                      {viewingVersion.title || `v${viewingVersion.version}`} を閲覧中
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!viewingVersion && (
                    <>
                      <button
                        onClick={() => setGenerateOpen(true)}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-emerald/10 text-emerald hover:bg-emerald/20 transition-colors"
                      >
                        <Plus size={12} />
                        新規作成
                      </button>
                      {promptsContent && (
                        <button
                          onClick={saveToHistory}
                          disabled={historySaving}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-accent/10 text-accent hover:bg-accent/20 transition-colors disabled:opacity-50"
                        >
                          {historySaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                          履歴に保存
                        </button>
                      )}
                    </>
                  )}
                  <button
                    onClick={() => setHistoryOpen(!historyOpen)}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors",
                      historyOpen ? "bg-accent/15 text-accent" : "bg-surface-1 text-subtext hover:text-text hover:bg-surface-2"
                    )}
                  >
                    <History size={12} />
                    履歴
                    {promptVersions.length > 1 && (
                      <span className="bg-accent/20 text-accent text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                        {promptVersions.length - 1}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* History panel */}
              {historyOpen && (
                <div className="mt-3 border border-border rounded-lg bg-surface-0/50 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-surface-1/50">
                    <span className="text-[11px] font-medium text-text">生成履歴</span>
                    <button onClick={() => setHistoryOpen(false)} className="text-muted hover:text-subtext">
                      <X size={14} />
                    </button>
                  </div>
                  {promptVersions.length === 0 ? (
                    <div className="px-3 py-4 text-center text-xs text-muted">
                      履歴がありません
                    </div>
                  ) : (
                    <div className="divide-y divide-border max-h-[360px] overflow-y-auto">
                      {promptVersions.map((ver) => {
                        const isActive = ver.isCurrent && !viewingVersion;
                        const isViewing = viewingVersion?.filename === ver.filename;
                        return (
                          <div
                            key={ver.filename}
                            className={cn(
                              "px-3 py-3 group cursor-pointer hover:bg-surface-1/30 transition-colors",
                              (isActive || isViewing) && "bg-accent/5"
                            )}
                            onClick={() => {
                              if (ver.isCurrent) backToCurrent();
                              else openVersion(ver);
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <span className="text-xs font-bold text-text truncate">
                                  {ver.title || (ver.isCurrent ? "最新" : `バージョン ${ver.version}`)}
                                </span>
                                {ver.isCurrent && <Badge variant="success">現在</Badge>}
                                {isViewing && <Badge variant="warning">閲覧中</Badge>}
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                {!ver.isCurrent && (
                                  <>
                                    <button
                                      onClick={(e) => { e.stopPropagation(); restoreVersion(ver); }}
                                      className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium bg-accent/10 text-accent hover:bg-accent/20 transition-colors"
                                      title="復元"
                                    >
                                      <RotateCcw size={11} />
                                    </button>
                                    <button
                                      onClick={(e) => { e.stopPropagation(); deleteVersion(ver); }}
                                      className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium bg-rose/10 text-rose hover:bg-rose/20 transition-colors"
                                      title="削除"
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-muted font-mono">
                                {formatDate(ver.modified)}
                              </span>
                              <span className="text-[10px] text-muted">{formatFileSize(ver.size)}</span>
                              {!ver.isCurrent && (
                                <span className="text-[10px] text-muted font-mono">v{ver.version}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Version content preview */}
              {viewingVersion && promptsContent && (
                <div className="mt-3">
                  <pre className="bg-void/60 rounded-lg p-4 text-xs text-subtext font-mono leading-relaxed overflow-x-auto max-h-[500px] overflow-y-auto whitespace-pre-wrap break-words select-all">
                    {promptsContent}
                  </pre>
                </div>
              )}
            </Card>
          )}

          {/* Raw file view */}
          {(!isShotlistStep || viewMode === "raw") && (
            <div className="space-y-3">
              {files.map((file, i) => {
                const isCollapsed = collapsedFiles.has(file.name);
                return (
                  <Card key={file.name} className={cn("animate-in", `stagger-${Math.min(i + 3, 6)}`)}>
                    <div className="flex items-center justify-between mb-0">
                      <button onClick={() => toggleCollapse(file.name)} className="flex items-center gap-2 text-left group">
                        {isCollapsed
                          ? <ChevronRight size={14} className="text-muted group-hover:text-subtext transition-colors" />
                          : <ChevronDown size={14} className="text-muted group-hover:text-subtext transition-colors" />}
                        <FileText size={14} className="text-accent" />
                        <span className="text-xs font-mono font-medium text-text">{file.name}</span>
                        {file.name.endsWith("-en.md") && <Badge variant="info">EN</Badge>}
                        {file.name.match(/-v\d+\.md$/) && <Badge variant="warning">ver</Badge>}
                      </button>
                      <div className="flex items-center gap-2">
                        {file.content && (
                          <span className="text-[10px] text-muted font-mono">
                            {file.content.split("\n").length} 行
                          </span>
                        )}
                        {!file.error && file.content && <CopyButton text={file.content} />}
                      </div>
                    </div>
                    {!isCollapsed && (
                      <div className="mt-3">
                        {file.error ? (
                          <div className="flex items-center gap-2 py-3 text-xs text-rose">
                            <AlertCircle size={14} />
                            ファイルの読み込みに失敗しました
                          </div>
                        ) : (
                          <pre className="bg-void/60 rounded-lg p-4 text-xs text-subtext font-mono leading-relaxed overflow-x-auto max-h-[500px] overflow-y-auto whitespace-pre-wrap break-words select-all">
                            {file.content || "(空)"}
                          </pre>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Generate from shotlist modal */}
      {generateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-void/60 backdrop-blur-sm">
          <div className="bg-surface-0 border border-border rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[85vh] flex flex-col">
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald/10 flex items-center justify-center">
                  <Wand2 size={16} className="text-emerald" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-text">{currentStepLabel} — 新規作成</h3>
                  <p className="text-[11px] text-muted">{isShotlistStep ? "Shotlist を貼り付けて画像・動画・音声プロンプトを一括生成" : `${currentStepLabel}のテキストを貼り付けて保存`}</p>
                </div>
              </div>
              <button
                onClick={() => { setGenerateOpen(false); setGenerateInput(""); setGenerateTitle(""); }}
                className="text-muted hover:text-subtext transition-colors p-1"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {/* Title input */}
              <div>
                <label className="text-[11px] font-medium text-subtext mb-1 block">タイトル</label>
                <input
                  type="text"
                  value={generateTitle}
                  onChange={(e) => setGenerateTitle(e.target.value)}
                  placeholder={generateInput ? autoExtractTitle(generateInput) : "案の内容から自動生成されます"}
                  className="w-full bg-void/60 border border-border rounded-lg px-3 py-2 text-sm text-text placeholder:text-muted/40 focus:outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20"
                />
                <p className="text-[10px] text-muted mt-1">空欄の場合は案の内容から自動でタイトルが付きます</p>
              </div>

              {/* Instructions */}
              <div className="bg-surface-1/50 border border-border rounded-lg px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <ClipboardPaste size={14} className="text-accent mt-0.5 shrink-0" />
                  <div className="text-[11px] text-subtext leading-relaxed">
                    <p>{isShotlistStep
                      ? "Shotlist（カット割り表）をそのまま貼り付けてください。画像・動画・音声プロンプトが一括生成されます。"
                      : `${currentStepLabel}のテキストを貼り付けてください。タイトルとメタデータが自動的に付与されて保存されます。`
                    }</p>
                    {promptsContent && (
                      <p className="mt-1 text-amber">現在の内容は自動的に履歴に保存されます。</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Textarea */}
              <textarea
                value={generateInput}
                onChange={(e) => {
                  setGenerateInput(e.target.value);
                  // Auto-extract title when pasting for the first time
                  if (!generateTitle && e.target.value.length > 50) {
                    const extracted = autoExtractTitle(e.target.value);
                    if (extracted !== "新規プロンプト") setGenerateTitle(extracted);
                  }
                }}
                placeholder={"# Shot List: プロジェクト名\n\n### Chapter 0: Hook / イントロ\n\n| Cut# | タイムコード | 尺 | 画種 | 画面要素 | 音声 | 備考 |\n|------|-----------|---|------|---------|------|------|\n| 001 | 0:00-0:04 | 4s | FC | 話者（フェイスカム） | ナレーション | 挨拶 |"}
                className="w-full h-[280px] bg-void/60 border border-border rounded-lg px-4 py-3 text-xs font-mono text-text placeholder:text-muted/40 resize-none focus:outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 leading-relaxed"
                spellCheck={false}
              />

              {/* Stats */}
              {generateInput && (
                <div className="flex items-center gap-2 text-[11px] text-muted">
                  <FileText size={12} />
                  {generateInput.split("\n").length} 行 · {(new Blob([generateInput]).size / 1024).toFixed(1)}KB
                  {(() => {
                    const preview = parseShotlist(generateInput);
                    return preview.length > 0
                      ? <span className="text-emerald font-medium ml-1">{preview.length} カット検出 → 画像・動画・音声プロンプトを生成</span>
                      : <span className="text-subtext ml-1">テキストとして保存</span>;
                  })()}
                </div>
              )}
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
              <button
                onClick={() => { setGenerateOpen(false); setGenerateInput(""); setGenerateTitle(""); }}
                className="px-4 py-2 rounded-lg text-xs font-medium text-subtext hover:text-text hover:bg-surface-1 transition-colors"
              >
                キャンセル
              </button>
              <button
                onClick={generateForStep}
                disabled={generating || !generateInput.trim()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-emerald text-white hover:bg-emerald/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {generating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    保存中...
                  </>
                ) : (
                  <>
                    <Wand2 size={14} />
                    {isShotlistStep ? "全プロンプトを生成" : `${currentStepLabel}を保存`}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
