import { NextRequest, NextResponse } from "next/server";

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

export async function GET(req: NextRequest) {
  const jobId = req.nextUrl.searchParams.get("jobId");

  if (!jobId) {
    return NextResponse.json(
      { state: "idle", progress: "", logs: [], success: null },
    );
  }

  const job = jobs.get(jobId);

  if (!job) {
    return NextResponse.json(
      { state: "idle", progress: "", logs: [], success: null },
    );
  }

  return NextResponse.json({
    state: job.state,
    progress: job.progress,
    logs: job.logs,
    success: job.success,
  });
}
