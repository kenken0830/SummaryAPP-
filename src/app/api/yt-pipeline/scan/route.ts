import { NextRequest, NextResponse } from "next/server";
import { scanInbox } from "@/lib/yt-pipeline";
import type { ChannelId } from "@/types";

export async function GET(req: NextRequest) {
  try {
    const channel = req.nextUrl.searchParams.get("channel") as ChannelId | null;
    const results = await scanInbox(channel ?? undefined);
    return NextResponse.json({ ok: true, results });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Scan failed";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
