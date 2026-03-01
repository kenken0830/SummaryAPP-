import { NextResponse } from "next/server";
import { readdirSync, statSync } from "fs";
import { join } from "path";

const CONCEPTS_DIR = join(process.cwd(), "out", "concepts");

interface ConceptFile {
  slug: string;
  type: "analysis" | "prompts" | "youtube" | "render" | "combined";
  filename: string;
  path: string;
  modifiedAt: string;
}

interface ConceptGroup {
  slug: string;
  series?: string;
  title?: string;
  files: ConceptFile[];
}

function detectType(filename: string): ConceptFile["type"] | null {
  if (filename.endsWith("_analysis.json")) return "analysis";
  if (filename.endsWith("_prompts.json")) return "prompts";
  if (filename.endsWith("_youtube.json")) return "youtube";
  if (filename.endsWith("_render.md")) return "render";
  if (filename.endsWith("_combined.json")) return "combined";
  return null;
}

function extractSlug(filename: string): string {
  return filename
    .replace(/_analysis\.json$/, "")
    .replace(/_prompts\.json$/, "")
    .replace(/_youtube\.json$/, "")
    .replace(/_render\.md$/, "")
    .replace(/_combined\.json$/, "");
}

export async function GET() {
  try {
    let entries: string[];
    try {
      entries = readdirSync(CONCEPTS_DIR);
    } catch {
      return NextResponse.json({ groups: [] });
    }

    const files: ConceptFile[] = [];
    for (const entry of entries) {
      const type = detectType(entry);
      if (!type) continue;
      const fullPath = join(CONCEPTS_DIR, entry);
      try {
        const st = statSync(fullPath);
        files.push({
          slug: extractSlug(entry),
          type,
          filename: entry,
          path: fullPath,
          modifiedAt: st.mtime.toISOString(),
        });
      } catch {
        continue;
      }
    }

    // Group by slug
    const map = new Map<string, ConceptGroup>();
    for (const file of files) {
      if (!map.has(file.slug)) {
        map.set(file.slug, { slug: file.slug, files: [] });
      }
      map.get(file.slug)!.files.push(file);
    }

    // Try to read series/title from analysis files
    const groups: ConceptGroup[] = [];
    for (const group of map.values()) {
      const analysis = group.files.find((f) => f.type === "analysis");
      if (analysis) {
        try {
          const { readFileSync } = await import("fs");
          const data = JSON.parse(readFileSync(analysis.path, "utf-8"));
          group.series = data.series;
          group.title = data.track_title;
        } catch {
          // ignore
        }
      }
      // Sort files by type order
      const typeOrder = ["analysis", "prompts", "youtube", "render", "combined"];
      group.files.sort((a, b) => typeOrder.indexOf(a.type) - typeOrder.indexOf(b.type));
      groups.push(group);
    }

    // Sort groups by most recent file
    groups.sort((a, b) => {
      const aMax = Math.max(...a.files.map((f) => new Date(f.modifiedAt).getTime()));
      const bMax = Math.max(...b.files.map((f) => new Date(f.modifiedAt).getTime()));
      return bMax - aMax;
    });

    return NextResponse.json({ groups });
  } catch {
    return NextResponse.json({ groups: [] });
  }
}
