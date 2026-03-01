import { NextRequest, NextResponse } from "next/server";

function getServiceUrl(service: string): string {
  const map: Record<string, string | undefined> = {
    dashboard: process.env.DASHBOARD_URL,
    aimovie: process.env.AIMOVIE_URL,
    kiji: process.env.KIJI_URL,
    srt: process.env.SRT_URL,
    ytdl: process.env.YTDL_URL,
  };
  return map[service] || "";
}

function buildUpstreamUrl(service: string, pathSegments: string[], search: string): string {
  const base = getServiceUrl(service);
  const path = "/api/" + pathSegments.join("/");
  return `${base}${path}${search}`;
}

export async function proxyJson(service: string, pathSegments: string[], req: NextRequest): Promise<NextResponse> {
  const url = buildUpstreamUrl(service, pathSegments, req.nextUrl.search);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const init: RequestInit = { method: req.method, headers };
    if (req.method !== "GET" && req.method !== "HEAD") {
      init.body = await req.text();
    }
    const res = await fetch(url, init);
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Service unavailable", url }, { status: 502 });
  }
}

export async function proxySSE(service: string, pathSegments: string[], req: NextRequest): Promise<Response> {
  const url = buildUpstreamUrl(service, pathSegments, req.nextUrl.search);
  try {
    const upstream = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: await req.text(),
    });
    return new Response(upstream.body, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
    });
  } catch {
    return new Response(`data: ${JSON.stringify({ type: "error", error: "Service unavailable" })}\n\n`, {
      headers: { "Content-Type": "text/event-stream" },
    });
  }
}

export async function proxyMultipart(service: string, pathSegments: string[], req: NextRequest): Promise<NextResponse> {
  const url = buildUpstreamUrl(service, pathSegments, req.nextUrl.search);
  try {
    const formData = await req.formData();
    const res = await fetch(url, { method: "POST", body: formData });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
  }
}

export { getServiceUrl, buildUpstreamUrl };
