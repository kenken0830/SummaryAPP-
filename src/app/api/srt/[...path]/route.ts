import { NextRequest } from "next/server";
import { proxyJson, proxyMultipart } from "@/lib/proxy";

type Ctx = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyJson("srt", path, req);
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyMultipart("srt", path, req);
}
