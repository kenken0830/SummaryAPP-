import { NextRequest, NextResponse } from "next/server";
import { readFileSync } from "fs";
import { resolve, normalize } from "path";

const CONCEPTS_DIR = resolve(process.cwd(), "out", "concepts");

export async function GET(request: NextRequest) {
  const filePath = request.nextUrl.searchParams.get("path");
  if (!filePath) {
    return NextResponse.json({ error: "path required" }, { status: 400 });
  }

  // Security: ensure path is within concepts directory
  const resolved = normalize(filePath);
  if (!resolved.startsWith(CONCEPTS_DIR)) {
    return NextResponse.json({ error: "invalid path" }, { status: 403 });
  }

  if (!resolved.endsWith(".json")) {
    return NextResponse.json({ error: "only JSON files supported" }, { status: 400 });
  }

  try {
    const content = readFileSync(resolved, "utf-8");
    return NextResponse.json(JSON.parse(content));
  } catch {
    return NextResponse.json({ error: "file not found" }, { status: 404 });
  }
}
