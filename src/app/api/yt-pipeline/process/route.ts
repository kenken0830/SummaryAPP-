import { NextRequest, NextResponse } from "next/server";
import { processFile } from "@/lib/yt-pipeline";
import type { ChannelId } from "@/types";

const VALID_CHANNELS: ChannelId[] = ["FocusRoom", "NeonNight", "QuietRain"];

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { channel: ChannelId; filePath: string };
    const { channel, filePath } = body;

    if (!channel || !filePath) {
      return NextResponse.json(
        { ok: false, error: "channel and filePath are required" },
        { status: 400 },
      );
    }

    if (!VALID_CHANNELS.includes(channel)) {
      return NextResponse.json(
        { ok: false, error: "Invalid channel" },
        { status: 400 },
      );
    }

    const jobId = await processFile(channel, filePath);
    return NextResponse.json({ ok: true, jobId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to start processing";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
