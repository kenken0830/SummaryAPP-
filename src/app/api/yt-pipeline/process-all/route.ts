import { NextRequest, NextResponse } from "next/server";
import { scanInbox, processFile } from "@/lib/yt-pipeline";
import type { ChannelId } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { channel?: ChannelId };
    const results = await scanInbox(body.channel ?? undefined);

    const jobIds: { channel: ChannelId; filename: string; jobId: string }[] = [];

    for (const result of results) {
      for (const file of result.files) {
        const jobId = await processFile(result.channel, file.fullPath);
        jobIds.push({ channel: result.channel, filename: file.filename, jobId });
      }
    }

    return NextResponse.json({ ok: true, jobIds, totalFiles: jobIds.length });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to start batch";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
