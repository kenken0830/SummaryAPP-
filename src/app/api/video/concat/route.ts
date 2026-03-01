import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import { randomUUID } from "crypto";

interface Segment {
  label: string;
  start: number;
  end?: number;
}

interface ConcatBody {
  inputFile: string;
  segments: Segment[];
  crf: number;
  preset: string;
  outputPath: string;
}

interface JobState {
  state: "running" | "done" | "error";
  progress: string;
  logs: string[];
  success: boolean | null;
}

const jobs: Map<string, JobState> = (globalThis as Record<string, unknown>).__concatJobs
  ? ((globalThis as Record<string, unknown>).__concatJobs as Map<string, JobState>)
  : new Map<string, JobState>();
(globalThis as Record<string, unknown>).__concatJobs = jobs;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ConcatBody;
    const { inputFile, segments, crf, preset, outputPath } = body;

    if (!inputFile || !segments?.length || !outputPath) {
      return NextResponse.json(
        { error: "inputFile, segments, and outputPath are required" },
        { status: 400 },
      );
    }

    const jobId = randomUUID();

    // Build filter_complex: trim each segment and concat them
    const filterParts: string[] = [];
    const concatInputs: string[] = [];

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      let trimFilter = `[0:v]trim=start=${seg.start}`;
      let atrimFilter = `[0:a]atrim=start=${seg.start}`;
      if (seg.end !== undefined) {
        trimFilter += `:end=${seg.end}`;
        atrimFilter += `:end=${seg.end}`;
      }
      trimFilter += `,setpts=PTS-STARTPTS[v${i}]`;
      atrimFilter += `,asetpts=PTS-STARTPTS[a${i}]`;
      filterParts.push(trimFilter);
      filterParts.push(atrimFilter);
      concatInputs.push(`[v${i}][a${i}]`);
    }

    const concatFilter = `${concatInputs.join("")}concat=n=${segments.length}:v=1:a=1[outv][outa]`;
    filterParts.push(concatFilter);
    const filterComplex = filterParts.join("; ");

    const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
    const args = [
      "-y",
      "-i", inputFile,
      "-filter_complex", filterComplex,
      "-map", "[outv]",
      "-map", "[outa]",
      "-c:v", "libx264",
      "-crf", String(crf),
      "-preset", preset,
      "-c:a", "aac",
      outputPath,
    ];

    const job: JobState = { state: "running", progress: "", logs: [], success: null };
    jobs.set(jobId, job);

    const child = spawn(ffmpeg, args, { stdio: ["ignore", "pipe", "pipe"] });

    child.stdout.on("data", (chunk: Buffer) => {
      const line = chunk.toString().trim();
      if (line) job.logs.push(line);
    });

    child.stderr.on("data", (chunk: Buffer) => {
      const line = chunk.toString().trim();
      if (line) {
        job.logs.push(line);
        // Extract progress info from ffmpeg stderr
        const timeMatch = line.match(/time=(\S+)/);
        if (timeMatch) {
          job.progress = timeMatch[1];
        }
      }
    });

    child.on("close", (code) => {
      job.state = "done";
      job.success = code === 0;
      if (code !== 0) {
        job.state = "error";
      }
    });

    child.on("error", (err) => {
      job.state = "error";
      job.success = false;
      job.logs.push(`spawn error: ${err.message}`);
    });

    return NextResponse.json({ jobId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to start concat job";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
