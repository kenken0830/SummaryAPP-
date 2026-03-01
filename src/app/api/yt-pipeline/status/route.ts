import { NextRequest, NextResponse } from "next/server";
import { getJobStore } from "@/lib/yt-pipeline";

export async function GET(req: NextRequest) {
  const jobId = req.nextUrl.searchParams.get("jobId");
  const jobs = getJobStore();

  if (jobId) {
    const job = jobs.get(jobId);
    if (!job) {
      return NextResponse.json({ ok: false, error: "Job not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, job });
  }

  // List all jobs (most recent first)
  const allJobs = Array.from(jobs.values()).sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  );

  return NextResponse.json({ ok: true, jobs: allJobs });
}
