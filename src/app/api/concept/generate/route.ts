import { NextRequest, NextResponse } from "next/server";
import { execSync } from "child_process";
import { readFileSync, readdirSync, statSync, openSync, readSync, closeSync } from "fs";
import { join, extname, basename } from "path";

const AUDIO_DIR = "D:/Cursor/音源";
const AUDIO_EXTENSIONS = [".wav", ".mp3", ".m4a", ".flac", ".ogg"];
const SERIES_NAMES = ["FocusRoom", "NeonNight", "QuietRain"] as const;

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

interface AudioInfo {
  duration_sec: number;
  codec: string;
  sample_rate: number;
  bit_rate: number;
  channels: number;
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

function detectSeries(filePath: string, filename: string): string | null {
  const parts = filePath.replace(/\\/g, "/").split("/");
  for (const part of parts) {
    for (const s of SERIES_NAMES) {
      if (part.toLowerCase() === s.toLowerCase()) return s;
    }
  }
  // Check filename — compare with spaces removed for fuzzy match
  // e.g. "Neon Night #01" → "neonnight#01" contains "neonnight"
  const lower = filename.toLowerCase();
  const lowerNoSpace = lower.replace(/\s+/g, "");
  for (const s of SERIES_NAMES) {
    const sLower = s.toLowerCase();
    if (lower.includes(sLower) || lowerNoSpace.includes(sLower)) return s;
  }
  return null;
}

function titleFromFilename(filename: string): string {
  const base = basename(filename, extname(filename));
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

/** Read WAV header to get duration without ffprobe */
function getWavDuration(filePath: string): number | null {
  try {
    const buf = Buffer.alloc(44);
    const fd = openSync(filePath, "r");
    readSync(fd, buf, 0, 44, 0);
    closeSync(fd);

    // Verify RIFF header
    const riff = buf.toString("ascii", 0, 4);
    if (riff !== "RIFF") return null;

    const channels = buf.readUInt16LE(22);
    const sampleRate = buf.readUInt32LE(24);
    const bitsPerSample = buf.readUInt16LE(34);

    if (channels === 0 || sampleRate === 0 || bitsPerSample === 0) return null;

    const fileSize = statSync(filePath).size;
    const dataSize = fileSize - 44;
    return dataSize / (sampleRate * channels * (bitsPerSample / 8));
  } catch {
    return null;
  }
}

function getAudioInfo(filePath: string): AudioInfo | null {
  // Try ffprobe first
  const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
  try {
    const raw = execSync(
      `"${ffprobe}" -v quiet -print_format json -show_format -show_streams "${filePath}"`,
      { encoding: "utf-8", timeout: 30_000 },
    );
    const parsed = JSON.parse(raw);
    const stream = parsed.streams?.[0] ?? {};
    const format = parsed.format ?? {};
    return {
      duration_sec: parseFloat(format.duration ?? "0"),
      codec: stream.codec_name ?? "unknown",
      sample_rate: parseInt(stream.sample_rate ?? "0", 10),
      bit_rate: parseInt(format.bit_rate ?? "0", 10),
      channels: stream.channels ?? 0,
    };
  } catch {
    // Fallback: parse WAV header directly
    if (extname(filePath).toLowerCase() === ".wav") {
      const duration = getWavDuration(filePath);
      if (duration && duration > 0) {
        const buf = Buffer.alloc(44);
        const fd = openSync(filePath, "r");
        readSync(fd, buf, 0, 44, 0);
        closeSync(fd);
        const channels = buf.readUInt16LE(22);
        const sampleRate = buf.readUInt32LE(24);
        const bitsPerSample = buf.readUInt16LE(34);
        const fileSize = statSync(filePath).size;
        return {
          duration_sec: duration,
          codec: "pcm_s" + bitsPerSample + "le",
          sample_rate: sampleRate,
          bit_rate: sampleRate * channels * bitsPerSample,
          channels,
        };
      }
    }
    return null;
  }
}

function calculateClipPlan(durationSec: number, tempo: string): ClipPlan {
  let totalClips: number;
  if (durationSec <= 900) totalClips = 3;
  else if (durationSec <= 2700) totalClips = 5;
  else if (durationSec <= 5400) totalClips = 6;
  else totalClips = 8;

  const compositions: ("wide" | "medium" | "closeup")[] = [];
  const rotation: ("wide" | "medium" | "closeup")[] = ["wide", "medium", "closeup"];
  for (let i = 0; i < totalClips; i++) {
    compositions.push(rotation[i % 3]);
  }

  const clips: ClipDef[] = compositions.map((comp, i) => ({
    id: `scene_${String(i + 1).padStart(2, "0")}`,
    composition: comp,
    order: i + 1,
  }));

  const sceneCycleSec = totalClips * 10;
  const motion = tempo === "fast" ? "normal" : "slow";

  return {
    audio_duration_sec: Math.round(durationSec),
    clip_duration_sec: 10,
    total_clips: totalClips,
    scene_cycle_sec: sceneCycleSec,
    total_cycles: Math.ceil(durationSec / sceneCycleSec),
    crossfade_sec: 2,
    effective_clip_sec: 8,
    clips,
    assembly_order: compositions.map((c) => c[0].toUpperCase()).join("→"),
    domoai_settings: `--duration 10 --motion ${motion} --loop`,
  };
}

/* ── Prompt Templates per Series × Composition ── */
interface PromptTemplate {
  composition: "wide" | "medium" | "closeup";
  label: string;
  imagePrompt: string;  // nanobanana pro prompt
  domoai: string;  // DOMOAI motion description
}

const PROMPTS: Record<string, PromptTemplate[]> = {
  NeonNight: [
    { composition: "wide", label: "街全景 — ネオンの雨",
      imagePrompt: "Aerial night view of a rain-soaked neon city, cyberpunk Tokyo streets, pink and cyan neon signs reflecting in wet asphalt, light fog, cinematic wide shot, 16:9 aspect ratio, photorealistic 8k, atmospheric perspective",
      domoai: "Slow camera drift forward, rain falling, neon signs flickering, puddle reflections rippling" },
    { composition: "medium", label: "ダッシュボード視点",
      imagePrompt: "Dashboard POV driving through neon-lit city at night, rain droplets on windshield, blurred neon signs through wet glass, steering wheel silhouette, moody cyan and magenta lighting, 16:9 aspect ratio, shallow depth of field, photorealistic",
      domoai: "Windshield wipers moving slowly, rain streaking across glass, distant neon lights pulsing" },
    { composition: "closeup", label: "水たまりリフレクション",
      imagePrompt: "Extreme close-up of rain puddle on dark asphalt reflecting neon signs, pink and blue light ripples, shallow depth of field, cinematic macro, night city atmosphere, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Raindrops hitting puddle surface, neon reflections rippling outward, gentle water movement" },
    { composition: "wide", label: "ネオン横丁",
      imagePrompt: "Wide shot of narrow neon alley at night, rain falling through colored light, lone figure with umbrella in distance, Japanese shop signs glowing, wet cobblestone, atmospheric fog, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Slow zoom in, rain particles falling through neon light beams, steam rising from vents" },
    { composition: "medium", label: "車窓からの眺め",
      imagePrompt: "Side window view from inside car at night, rain streaming down glass, neon city lights bokeh outside, warm interior ambient light, melancholic mood, cinematic composition, 16:9 aspect ratio, photorealistic",
      domoai: "Rain streaming down window glass, outside lights slowly drifting past, soft interior glow" },
    { composition: "closeup", label: "ネオンサイン接写",
      imagePrompt: "Close-up of a glowing Japanese neon sign at night, rain droplets on glass tube, pink and blue glow, electrical buzz atmosphere, shallow depth of field, cinematic, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Neon light gently flickering, raindrops rolling down the sign surface, soft glow pulsing" },
    { composition: "wide", label: "高架道路の夜景",
      imagePrompt: "Wide cinematic shot of an elevated highway at night, car tail lights creating red streaks, neon city skyline in background, rain mist, cyberpunk atmosphere, 16:9 aspect ratio, photorealistic 8k, atmospheric perspective",
      domoai: "Slow pan across skyline, car lights streaming below, rain mist drifting across frame" },
    { composition: "medium", label: "雨のバス停",
      imagePrompt: "Bus stop at night in the rain, neon light illuminating falling raindrops, empty bench, wet pavement reflections, lonely urban atmosphere, cinematic medium shot, 16:9 aspect ratio, photorealistic",
      domoai: "Rain falling steadily, neon light casting colored shadows, occasional car headlights passing" },
  ],
  FocusRoom: [
    { composition: "wide", label: "書斎全景",
      imagePrompt: "Cozy study room at night, warm desk lamp glow, bookshelves, wooden desk with open notebook, moonlight through window, Ghibli-style warm atmosphere, 16:9 aspect ratio, photorealistic 8k, soft natural fill light",
      domoai: "Gentle lamp light flickering, curtain swaying slightly, dust particles floating in warm light" },
    { composition: "medium", label: "デスク上のアイテム",
      imagePrompt: "Medium shot of a warm wooden desk at night, steaming coffee cup, open notebook with handwriting, warm desk lamp, pencils, cozy Ghibli atmosphere, 16:9 aspect ratio, photorealistic, shallow depth of field",
      domoai: "Steam rising from coffee cup, page turning gently in breeze, warm lamplight shifting" },
    { composition: "closeup", label: "コーヒーのスチーム",
      imagePrompt: "Close-up of steaming coffee cup on wooden desk, warm amber lamplight, bokeh background with books, cozy night study atmosphere, shallow depth of field, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Steam curling upward from cup, liquid surface gently rippling, warm light dancing" },
    { composition: "wide", label: "窓辺の月明かり",
      imagePrompt: "Wide shot of study room from window side, moonlight streaming in, desk lamp creating warm pool of light, bookshelf shadows, peaceful night atmosphere, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Moonlight slowly shifting across floor, curtain breathing gently, distant cricket ambience" },
    { composition: "medium", label: "本棚とランプ",
      imagePrompt: "Medium shot of wooden bookshelf with warm lamp beside it, leather-bound books, reading glasses, plant on shelf, cozy evening atmosphere, Ghibli warmth, 16:9 aspect ratio, photorealistic",
      domoai: "Warm light casting soft shadows on book spines, plant leaf swaying slightly" },
    { composition: "closeup", label: "ノートと万年筆",
      imagePrompt: "Close-up of open notebook with elegant handwriting, fountain pen resting on page, warm golden lamplight, wooden desk texture, studious atmosphere, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Ink glistening on fresh handwriting, pen rolling slightly, page edge fluttering" },
    { composition: "wide", label: "深夜の部屋",
      imagePrompt: "Wide shot of a dimly lit room at 2am, single desk lamp as only light source, sleeping city outside window, cozy blanket on chair, warm peaceful atmosphere, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Lamp casting gentle shadows, city lights twinkling outside window, peaceful stillness" },
    { composition: "medium", label: "レコードプレーヤー",
      imagePrompt: "Medium shot of a vintage record player on wooden shelf, vinyl spinning, warm amber light, cozy room background with books, nostalgic study atmosphere, 16:9 aspect ratio, photorealistic",
      domoai: "Record spinning slowly, needle arm gently vibrating, warm light reflecting off vinyl surface" },
  ],
  QuietRain: [
    { composition: "wide", label: "森の朝霧",
      imagePrompt: "Wide shot of misty forest at dawn, soft rain falling through canopy, golden light filtering through trees, Miyazaki-style natural atmosphere, lush green moss, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Gentle rain falling through tree canopy, mist drifting slowly, golden light rays shifting" },
    { composition: "medium", label: "窓の雨粒",
      imagePrompt: "Medium shot of rain streaming down a large window, green forest blurred outside, warm interior with wooden frame, single candle, meditative rainy day atmosphere, 16:9 aspect ratio, photorealistic",
      domoai: "Rain streaming down window glass, droplets merging and running, candle flame flickering" },
    { composition: "closeup", label: "葉の上の雨滴",
      imagePrompt: "Macro close-up of raindrops on a green leaf, crystal clear water drops, soft bokeh forest background, fresh morning atmosphere, Miyazaki nature detail, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Raindrop slowly growing on leaf edge, then falling, new drops forming, leaf swaying gently" },
    { composition: "wide", label: "雨の湖畔",
      imagePrompt: "Wide cinematic shot of a serene lake in gentle rain, mist hovering over water surface, forested mountains in background, overcast peaceful atmosphere, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Rain creating circular ripples on lake surface, mist slowly drifting across water" },
    { composition: "medium", label: "縁側と庭",
      imagePrompt: "Medium shot of Japanese engawa veranda overlooking rain garden, wooden floor wet at edges, zen garden with moss-covered stones, peaceful rainy atmosphere, 16:9 aspect ratio, photorealistic",
      domoai: "Rain falling into garden, water dripping from eaves, stone surface gradually darkening" },
    { composition: "closeup", label: "苔と水滴",
      imagePrompt: "Extreme close-up of bright green moss with tiny water droplets, rain forest floor, magical detail, soft diffused light, Miyazaki nature macro, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Tiny droplets trembling on moss surface, occasional new drop landing, micro water world" },
    { composition: "wide", label: "山間の雨雲",
      imagePrompt: "Wide landscape of rain clouds rolling over forested mountains, soft grey light, rain curtain in distance, serene overwhelming nature, atmospheric perspective, 16:9 aspect ratio, photorealistic 8k",
      domoai: "Clouds slowly drifting across mountain peaks, rain curtain shifting, moody atmosphere" },
    { composition: "medium", label: "古い窓枠",
      imagePrompt: "Medium shot of an old wooden window frame, rain running down glass, warm indoor light, vintage curtain, green garden visible outside, nostalgic rainy day, 16:9 aspect ratio, photorealistic",
      domoai: "Rain patterns on glass constantly changing, curtain swaying gently, soft indoor warmth" },
  ],
};

function generatePrompts(series: string, clips: ClipDef[]): { order: number; composition: string; label: string; imagePrompt: string; domoai: string; domoaiDuration: number }[] {
  const templates = PROMPTS[series] ?? PROMPTS.NeonNight;
  // Match clips to templates by composition, avoiding reuse
  const used = new Set<number>();
  return clips.map((clip) => {
    const idx = templates.findIndex((t, i) => !used.has(i) && t.composition === clip.composition);
    const templateIdx = idx >= 0 ? idx : templates.findIndex((t) => t.composition === clip.composition);
    used.add(templateIdx);
    const t = templates[templateIdx] ?? templates[0];
    // DOMOAI: always 10s — BGM videos need long cycle (5s is too short, causes rapid repetition)
    return { order: clip.order, composition: clip.composition, label: t.label, imagePrompt: t.imagePrompt, domoai: t.domoai, domoaiDuration: 10 };
  });
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

// GET: Scan audio directory (with duration from WAV headers)
export async function GET() {
  try {
    const files: AudioFile[] = [];

    function scanDir(dir: string) {
      let entries: string[];
      try {
        entries = readdirSync(dir);
      } catch {
        return;
      }
      for (const entry of entries) {
        const fullPath = join(dir, entry);
        try {
          const st = statSync(fullPath);
          if (st.isDirectory()) {
            scanDir(fullPath);
            continue;
          }
          const ext = extname(entry).toLowerCase();
          if (!AUDIO_EXTENSIONS.includes(ext)) continue;

          const title = titleFromFilename(entry);
          const file: AudioFile = {
            filename: entry,
            fullPath: fullPath.replace(/\\/g, "/"),
            sizeBytes: st.size,
            series: detectSeries(fullPath, entry),
            title,
            slug: slugFromTitle(title),
          };

          // Try to get duration from WAV header
          if (ext === ".wav") {
            const dur = getWavDuration(fullPath);
            if (dur && dur > 0) {
              file.durationSec = Math.round(dur);
              file.durationFormatted = formatDuration(dur);
            }
          }

          files.push(file);
        } catch {
          continue;
        }
      }
    }

    scanDir(AUDIO_DIR);

    // Calculate mix totals
    const totalDurationSec = files.reduce((sum, f) => sum + (f.durationSec || 0), 0);

    return NextResponse.json({
      files,
      mix: {
        totalFiles: files.length,
        totalDurationSec,
        totalDurationFormatted: formatDuration(totalDurationSec),
        series: files[0]?.series || null,
      },
    });
  } catch {
    return NextResponse.json({ files: [], mix: null });
  }
}

// POST: Analyze — single file or mix (all files combined)
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const mode: string = body.mode || "single"; // "single" or "mix"
    const seriesOverride: string | undefined = body.series;

    if (mode === "mix") {
      // Mix mode: combine all audio files into one concept
      const mixTitle: string = body.mixTitle || "Neon Night Mix";
      const files: AudioFile[] = [];

      function scanDir(dir: string) {
        let entries: string[];
        try {
          entries = readdirSync(dir);
        } catch {
          return;
        }
        for (const entry of entries) {
          const fullPath = join(dir, entry);
          try {
            const st = statSync(fullPath);
            if (st.isDirectory()) {
              scanDir(fullPath);
              continue;
            }
            const ext = extname(entry).toLowerCase();
            if (!AUDIO_EXTENSIONS.includes(ext)) continue;

            const title = titleFromFilename(entry);
            const file: AudioFile = {
              filename: entry,
              fullPath: fullPath.replace(/\\/g, "/"),
              sizeBytes: st.size,
              series: detectSeries(fullPath, entry),
              title,
              slug: slugFromTitle(title),
            };

            if (ext === ".wav") {
              const dur = getWavDuration(fullPath);
              if (dur && dur > 0) {
                file.durationSec = Math.round(dur);
                file.durationFormatted = formatDuration(dur);
              }
            }

            files.push(file);
          } catch {
            continue;
          }
        }
      }

      scanDir(AUDIO_DIR);

      if (files.length === 0) {
        return NextResponse.json({ error: "No audio files found" }, { status: 404 });
      }

      // Sort by filename for consistent track order
      files.sort((a, b) => a.filename.localeCompare(b.filename));

      const totalDurationSec = files.reduce((sum, f) => sum + (f.durationSec || 0), 0);
      const series = seriesOverride || files[0]?.series || "NeonNight";
      const slug = slugFromTitle(mixTitle);

      // Guess tempo from all track titles
      let tempo = "slow";
      const allTitles = files.map((f) => f.title.toLowerCase()).join(" ");
      if (/upbeat|energetic|bright|pump|drive|groove|beat/.test(allTitles)) tempo = "medium";
      if (/fast|rush|sprint/.test(allTitles)) tempo = "fast";

      const clipPlan = calculateClipPlan(totalDurationSec, tempo);

      // Generate tracklist with timestamps
      let cumulative = 0;
      const tracklist = files.map((f) => {
        const startTime = formatDuration(cumulative);
        const startSec = cumulative;
        cumulative += f.durationSec || 0;
        return {
          order: files.indexOf(f) + 1,
          title: f.title,
          filename: f.filename,
          startTime,
          startSec,
          durationSec: f.durationSec || 0,
          durationFormatted: f.durationFormatted || "?",
        };
      });

      // FFmpeg concat command
      const concatListLines = files.map((f) => `file '${f.fullPath}'`).join("\\n");
      const ffmpegConcat = [
        `# 1. Create concat list`,
        `echo -e "${concatListLines}" > concat_tracks.txt`,
        ``,
        `# 2. Concatenate all tracks into one audio file`,
        `ffmpeg -f concat -safe 0 -i concat_tracks.txt \\`,
        `  -af "loudnorm=I=-14:TP=-1:LRA=11" \\`,
        `  -c:a aac -b:a 192k \\`,
        `  ${slug}_normalized.m4a`,
      ].join("\n");

      const prompts = generatePrompts(series, clipPlan.clips);

      return NextResponse.json({
        mode: "mix",
        slug,
        series,
        title: mixTitle,
        totalDurationSec,
        totalDurationFormatted: formatDuration(totalDurationSec),
        trackCount: files.length,
        tracklist,
        tempo,
        clipPlan,
        prompts,
        ffmpegConcat,
      });
    }

    // Single file mode
    const audioPath: string = body.audioPath;
    if (!audioPath) {
      return NextResponse.json({ error: "audioPath required" }, { status: 400 });
    }

    const filename = basename(audioPath);
    const title = titleFromFilename(filename);
    const slug = slugFromTitle(title);
    const series = seriesOverride || detectSeries(audioPath, filename);
    const audioInfo = getAudioInfo(audioPath);

    if (!audioInfo || audioInfo.duration_sec === 0) {
      return NextResponse.json({ error: "Could not read audio duration" }, { status: 500 });
    }

    let tempo = "slow";
    const lower = title.toLowerCase();
    if (/upbeat|energetic|bright|pump|drive|groove|beat/.test(lower)) tempo = "medium";
    if (/fast|rush|sprint/.test(lower)) tempo = "fast";

    const clipPlan = calculateClipPlan(audioInfo.duration_sec, tempo);

    return NextResponse.json({
      mode: "single",
      slug,
      series,
      title,
      audioPath,
      audioInfo,
      durationFormatted: formatDuration(audioInfo.duration_sec),
      tempo,
      clipPlan,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "unknown error" },
      { status: 500 },
    );
  }
}
