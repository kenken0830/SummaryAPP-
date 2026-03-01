// Dashboard types
export interface OutputEntry { category: string; count: number; }
export interface RevenueEntry { category: string; amount: number; }
export interface AdSpendEntry { platform: string; amount: number; }
export interface DailyLog {
  date: string;
  done: OutputEntry[];
  revenue: RevenueEntry[];
  adSpend: AdSpendEntry[];
  notes: string;
  totalRevenue: number;
  totalAdSpend: number;
}
export type EventType = "done" | "revenue" | "ad_spend" | "funnel" | "base_kpi";
export interface DailyEvent {
  id: number;
  date: string;
  type: EventType;
  payload: Record<string, unknown>;
  createdAt: string;
}
export interface FunnelItem { step: string; done: boolean; }
export interface BaseKpi { metric: string; value: number | string; }
export interface AggregatedStats {
  outputs: Record<string, number>;
  revenue: Record<string, number>;
  totalRevenue: number;
  totalAdSpend: number;
}
export interface WeekStats {
  weekStart: string;
  weekEnd: string;
  days: DailyLog[];
  goals: OutputEntry[];
  totals: AggregatedStats;
}
export interface MonthStats {
  month: string;
  monthStart: string;
  monthEnd: string;
  days: DailyLog[];
  target: { month: string; revenueTarget: number; mix: RevenueEntry[] };
  totals: AggregatedStats;
  daysElapsed: number;
  daysInMonth: number;
  dailyAverage: number;
  forecast: number;
}

// Timeseries (for charts)
export interface TimeseriesPoint {
  date: string;
  outputs: Record<string, number>;
  totalRevenue: number;
  totalAdSpend: number;
}

// Daily Log Form DTOs
export interface OutputDTO { tempId: string; category: string; count: number; }
export interface RevenueDTO { tempId: string; category: string; amount: number; }
export interface DailyLogDTO {
  date: string;
  outputs: OutputDTO[];
  revenues: RevenueDTO[];
  notes: string;
}
export interface BreakdownResponse {
  outputs: OutputEntry[];
  revenue: RevenueEntry[];
  adSpend: AdSpendEntry[];
  notes: string;
}

// AIMovie types
export interface AIMovieProject {
  slug: string;
  title?: string;
  completedSteps?: number;
  totalSteps?: number;
  steps: PipelineStepEntry[];
  completionPercent: number;
  lastModified: string;
}
export interface PipelineStepEntry {
  step: PipelineStepDef;
  status: "pending" | "in-progress" | "completed";
  jpFile: string | null;
  enFile: string | null;
  versions: string[];
  latestVersion: string | null;
  hasReview: boolean;
}
export interface PipelineStepDef {
  id: string;
  order: number;
  label: { ja: string; en: string };
  description: { ja: string; en: string };
  agent: string;
  skillName: string;
  outputFileBase: string;
  inputDependencies: string[];
}

// KijiSakusei types
export interface KijiRunParams {
  theme: string;
  audience: string;
  goal: string;
  wordCount: string;
  diagrams: string;
  paidOption: string;
  platforms: string;
  memo: string;
}
export interface KijiProgress {
  type: "progress" | "phase" | "final" | "error";
  phase?: string;
  status?: string;
  error?: string;
}

// SRT types
export interface TranscriptionResult {
  success: boolean;
  srt: string;
  segments_count: number;
  duration: number;
  full_text: string;
  model_used: string;
  language: string;
  error?: string;
}

// YouTubeDL types
export interface YtdlJob {
  ok: boolean;
  job_id: string;
  message: string;
  error?: string;
}
export interface YtdlStatus {
  ok: boolean;
  job_id: string;
  state: "idle" | "running" | "done";
  success: boolean | null;
  message: string;
  progress: string;
  logs: string[];
}

// Video types
export interface VideoProbe {
  codec: string;
  width: number;
  height: number;
  duration: number;
  fps: string;
  rotation: number;
  colorSpace: string;
}

// YouTube Pipeline types
export type ChannelId = "FocusRoom" | "NeonNight" | "QuietRain";

export interface YtPipelineInboxFile {
  filename: string;
  channel: ChannelId;
  fullPath: string;
  sizeBytes: number;
  lastModified: string;
}

export interface YtPipelineScanResult {
  channel: ChannelId;
  files: YtPipelineInboxFile[];
}

export interface YtPipelineJobState {
  jobId: string;
  state: "queued" | "running" | "done" | "error";
  channel: ChannelId;
  sourceFile: string;
  title: string;
  progress: string;
  percent: number;
  currentStep: "long" | "short_15" | "short_20" | "short_10" | "metadata" | "idle";
  stepsCompleted: number;
  totalSteps: number;
  logs: string[];
  success: boolean | null;
  outputFiles: YtPipelineOutputFiles | null;
  error: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface YtPipelineOutputFiles {
  long: string;
  shorts: string[];
  metadata: string;
}

export interface YtPipelineMetadata {
  channel: ChannelId;
  title: string;
  description: string;
  tags: string[];
  pinnedComment: string;
  outputFiles: YtPipelineOutputFiles;
  createdAt: string;
}

// Tool definitions
export interface ToolDef {
  id: string;
  name: string;
  sub: string;
  description: string;
  href: string;
  hrefPrefix: string;
  icon: string;
  accentVar: string;
  accentClass: string;
}
