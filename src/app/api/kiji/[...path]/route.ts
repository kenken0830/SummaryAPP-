import { NextRequest } from "next/server";
import { proxyJson, proxySSE } from "@/lib/proxy";

type Ctx = { params: Promise<{ path: string[] }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  return proxyJson("kiji", path, req);
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  if (path.length === 1 && path[0] === "run") {
    return proxySSE("kiji", path, req);
  }
  return proxyJson("kiji", path, req);
}
