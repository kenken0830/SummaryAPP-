import { NextRequest, NextResponse } from "next/server";
import { execSync } from "child_process";

interface SideData {
  rotation?: number;
  side_data_type?: string;
}

interface VideoStream {
  codec_type: string;
  codec_name?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  color_space?: string;
  side_data_list?: SideData[];
}

interface ProbeOutput {
  format?: {
    duration?: string;
  };
  streams?: VideoStream[];
}

export async function POST(req: NextRequest) {
  try {
    const { filePath } = (await req.json()) as { filePath: string };
    if (!filePath) {
      return NextResponse.json({ error: "filePath is required" }, { status: 400 });
    }

    const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
    const raw = execSync(
      `"${ffprobe}" -v quiet -print_format json -show_format -show_streams "${filePath}"`,
      { encoding: "utf-8", timeout: 30_000 },
    );

    const parsed: ProbeOutput = JSON.parse(raw);
    const videoStream = parsed.streams?.find((s) => s.codec_type === "video");

    let rotation: number | undefined;
    if (videoStream?.side_data_list) {
      for (const sd of videoStream.side_data_list) {
        if (sd.rotation !== undefined) {
          rotation = sd.rotation;
          break;
        }
      }
    }

    const probe = {
      codec_name: videoStream?.codec_name ?? null,
      width: videoStream?.width ?? null,
      height: videoStream?.height ?? null,
      duration: parsed.format?.duration ? parseFloat(parsed.format.duration) : null,
      r_frame_rate: videoStream?.r_frame_rate ?? null,
      rotation: rotation ?? null,
      color_space: videoStream?.color_space ?? null,
    };

    return NextResponse.json(probe);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "ffprobe failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
