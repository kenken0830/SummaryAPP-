import { spawn, execSync } from "child_process";
import { readdir, stat, writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type {
  ChannelId,
  YtPipelineJobState,
  YtPipelineMetadata,
  YtPipelineOutputFiles,
  YtPipelineInboxFile,
  YtPipelineScanResult,
} from "@/types";

// ── Constants ──────────────────────────────────────────
const CHANNELS: ChannelId[] = ["FocusRoom", "NeonNight", "QuietRain"];

const COVER_MAP: Record<ChannelId, string> = {
  FocusRoom: "cover_focusroom.png",
  NeonNight: "cover_neonnight.png",
  QuietRain: "cover_quietrain.png",
};

const CHANNEL_TAGS: Record<ChannelId, string[]> = {
  FocusRoom: ["lofi", "focus", "study music", "concentration", "focus room", "work music"],
  NeonNight: ["lofi", "chill", "night vibes", "neon", "ambient", "neon night"],
  QuietRain: ["rain sounds", "ambient", "relaxation", "sleep", "quiet rain", "nature sounds"],
};

const FOCUSROOM_SPOTIFY_URL =
  "https://open.spotify.com/playlist/0OOLfZzQM5wGZRBxO4h05B?si=vslucdm9R0Soe9U7ZorAhg";

const AUDIO_EXTENSIONS = [".wav", ".mp3"];
const SHORTS_DURATIONS = [15, 20, 10] as const;

// ── Directories ────────────────────────────────────────
function projectRoot(): string {
  return process.cwd();
}
function inboxDir(channel: ChannelId): string {
  return path.join(projectRoot(), "inbox", channel);
}
function assetsDir(): string {
  return path.join(projectRoot(), "assets");
}
function outLongDir(): string {
  return path.join(projectRoot(), "out", "youtube_long");
}
function outShortsDir(): string {
  return path.join(projectRoot(), "out", "youtube_shorts");
}
function coverPath(channel: ChannelId): string {
  return path.join(assetsDir(), COVER_MAP[channel]);
}

// ── Job Store (globalThis singleton) ───────────────────
const KEY = "__ytPipelineJobs";

export function getJobStore(): Map<string, YtPipelineJobState> {
  const g = globalThis as Record<string, unknown>;
  if (!g[KEY]) g[KEY] = new Map<string, YtPipelineJobState>();
  return g[KEY] as Map<string, YtPipelineJobState>;
}

// ── Title Extraction ───────────────────────────────────
export function titleFromFilename(filename: string): string {
  const base = path.basename(filename, path.extname(filename));
  return base.replace(/\s*-\s*/g, " \u2013 ").trim();
}

function slugFromTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[#\u2013]/g, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

// ── Audio Duration via ffprobe ─────────────────────────
function getAudioDuration(filePath: string): number {
  const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
  const raw = execSync(
    `"${ffprobe}" -v quiet -print_format json -show_format "${filePath}"`,
    { encoding: "utf-8", timeout: 30_000 },
  );
  const parsed = JSON.parse(raw);
  return parseFloat(parsed.format?.duration ?? "0");
}

// ── Scan Inbox ─────────────────────────────────────────
export async function scanInbox(channel?: ChannelId): Promise<YtPipelineScanResult[]> {
  const targets = channel ? [channel] : CHANNELS;
  const results: YtPipelineScanResult[] = [];

  for (const ch of targets) {
    const dir = inboxDir(ch);
    if (!existsSync(dir)) {
      results.push({ channel: ch, files: [] });
      continue;
    }
    const entries = await readdir(dir);
    const files: YtPipelineInboxFile[] = [];
    for (const entry of entries) {
      const ext = path.extname(entry).toLowerCase();
      if (!AUDIO_EXTENSIONS.includes(ext)) continue;
      const fullPath = path.join(dir, entry);
      const stats = await stat(fullPath);
      files.push({
        filename: entry,
        channel: ch,
        fullPath,
        sizeBytes: stats.size,
        lastModified: stats.mtime.toISOString(),
      });
    }
    results.push({ channel: ch, files });
  }
  return results;
}

// ── Metadata Generation ────────────────────────────────
function generateMetadata(
  channel: ChannelId,
  title: string,
  outputFiles: YtPipelineOutputFiles,
): YtPipelineMetadata {
  const fullTitle = `${title} | Official Audio`;

  let description = "";
  if (channel === "FocusRoom") {
    description += `🎵 Spotify Playlist: ${FOCUSROOM_SPOTIFY_URL}\n\n`;
  }
  description += `${fullTitle}\n\n`;
  description += `Enjoy this track for studying, working, and relaxation.\n`;
  description += `\nSubscribe for more ${channel} content!`;

  const pinnedComment =
    channel === "FocusRoom"
      ? `🎵 Listen on Spotify: ${FOCUSROOM_SPOTIFY_URL}`
      : `🎵 Enjoy ${title}! Subscribe for more.`;

  return {
    channel,
    title: fullTitle,
    description,
    tags: CHANNEL_TAGS[channel],
    pinnedComment,
    outputFiles,
    createdAt: new Date().toISOString(),
  };
}

// ── FFmpeg Spawn Helper ────────────────────────────────
function spawnFfmpeg(
  args: string[],
  job: YtPipelineJobState,
  onProgress?: (timeSec: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
    const child = spawn(ffmpeg, args, { stdio: ["ignore", "pipe", "pipe"] });

    child.stdout.on("data", (chunk: Buffer) => {
      const line = chunk.toString().trim();
      if (line) job.logs.push(line);
    });

    child.stderr.on("data", (chunk: Buffer) => {
      const line = chunk.toString().trim();
      if (line) {
        job.logs.push(line);
        const timeMatch = line.match(/time=(\d+):(\d+):(\d+)\.(\d+)/);
        if (timeMatch) {
          const h = parseInt(timeMatch[1]);
          const m = parseInt(timeMatch[2]);
          const s = parseInt(timeMatch[3]);
          const timeSec = h * 3600 + m * 60 + s;
          job.progress = `${timeMatch[1]}:${timeMatch[2]}:${timeMatch[3]}.${timeMatch[4]}`;
          onProgress?.(timeSec);
        }
      }
    });

    child.on("close", (code) => resolve(code === 0));
    child.on("error", (err) => {
      job.logs.push(`spawn error: ${err.message}`);
      resolve(false);
    });
  });
}

// ── Main Process Function ──────────────────────────────
export async function processFile(
  channel: ChannelId,
  audioFilePath: string,
): Promise<string> {
  const jobs = getJobStore();
  const jobId = randomUUID();

  const title = titleFromFilename(path.basename(audioFilePath));
  const slug = slugFromTitle(title);
  const cover = coverPath(channel);

  await mkdir(outLongDir(), { recursive: true });
  await mkdir(outShortsDir(), { recursive: true });

  let totalDuration = 0;
  try {
    totalDuration = getAudioDuration(audioFilePath);
  } catch {
    /* will estimate 0 */
  }

  const job: YtPipelineJobState = {
    jobId,
    state: "running",
    channel,
    sourceFile: audioFilePath,
    title,
    progress: "",
    percent: 0,
    currentStep: "long",
    stepsCompleted: 0,
    totalSteps: 5,
    logs: [],
    success: null,
    outputFiles: null,
    error: null,
    startedAt: new Date().toISOString(),
    completedAt: null,
  };
  jobs.set(jobId, job);

  // Fire-and-forget async pipeline
  (async () => {
    try {
      // === Step 1: Long video ===
      job.currentStep = "long";
      const longOutput = path.join(outLongDir(), `${slug}.mp4`);
      const longArgs = [
        "-y",
        "-loop", "1",
        "-i", cover,
        "-i", audioFilePath,
        "-af", "loudnorm=I=-14:TP=-1:LRA=11",
        "-c:v", "libx264",
        "-tune", "stillimage",
        "-c:a", "aac",
        "-b:a", "192k",
        "-pix_fmt", "yuv420p",
        "-shortest",
        longOutput,
      ];
      const longOk = await spawnFfmpeg(longArgs, job, (timeSec) => {
        if (totalDuration > 0) {
          job.percent = Math.min(60, Math.round((timeSec / totalDuration) * 60));
        }
      });
      if (!longOk) throw new Error("Long video encoding failed");
      job.stepsCompleted = 1;
      job.percent = 60;

      // === Step 2-4: Shorts (15s, 20s, 10s) ===
      const shortOutputs: string[] = [];
      for (let i = 0; i < SHORTS_DURATIONS.length; i++) {
        const dur = SHORTS_DURATIONS[i];
        job.currentStep = `short_${dur}` as YtPipelineJobState["currentStep"];

        const shortOutput = path.join(outShortsDir(), `${slug}_short_${dur}s.mp4`);
        const shortArgs = [
          "-y",
          "-loop", "1",
          "-i", cover,
          "-i", audioFilePath,
          "-af", "loudnorm=I=-14:TP=-1:LRA=11",
          "-c:v", "libx264",
          "-tune", "stillimage",
          "-c:a", "aac",
          "-b:a", "192k",
          "-pix_fmt", "yuv420p",
          "-t", String(dur),
          "-vf",
          "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2",
          shortOutput,
        ];
        const shortOk = await spawnFfmpeg(shortArgs, job, (timeSec) => {
          const basePercent = 60 + i * 10;
          job.percent = Math.min(basePercent + 10, basePercent + Math.round((timeSec / dur) * 10));
        });
        if (!shortOk) throw new Error(`Short ${dur}s encoding failed`);
        shortOutputs.push(shortOutput);
        job.stepsCompleted = 2 + i;
      }
      job.percent = 90;

      // === Step 5: Metadata ===
      job.currentStep = "metadata";
      const outputFiles: YtPipelineOutputFiles = {
        long: longOutput,
        shorts: shortOutputs,
        metadata: path.join(outLongDir(), `${slug}_metadata.json`),
      };
      const metadata = generateMetadata(channel, title, outputFiles);
      await writeFile(outputFiles.metadata, JSON.stringify(metadata, null, 2), "utf-8");

      job.stepsCompleted = 5;
      job.percent = 100;
      job.state = "done";
      job.success = true;
      job.outputFiles = outputFiles;
      job.completedAt = new Date().toISOString();
    } catch (err) {
      job.state = "error";
      job.success = false;
      job.error = err instanceof Error ? err.message : "Unknown error";
      job.completedAt = new Date().toISOString();
    }
  })();

  return jobId;
}
