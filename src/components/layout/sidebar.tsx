"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  BarChart3,
  Film,
  PenTool,
  Subtitles,
  Scissors,
  Download,
  Music,
  Palette,
} from "lucide-react";

const iconMap: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Home, BarChart3, Film, PenTool, Subtitles, Scissors, Download, Music, Palette,
};

const navItems = [
  { href: "/", hrefPrefix: "/", label: "ホーム", sub: "Home", icon: "Home", exact: true },
  { href: "/dashboard", hrefPrefix: "/dashboard", label: "ダッシュボード", sub: "Dashboard", icon: "BarChart3" },
  { href: "/aimovie", hrefPrefix: "/aimovie", label: "AI動画制作", sub: "AIMovie", icon: "Film" },
  { href: "/kiji", hrefPrefix: "/kiji", label: "コンテンツ生成", sub: "KijiSakusei", icon: "PenTool" },
  { href: "/srt", hrefPrefix: "/srt", label: "字幕生成", sub: "SRT", icon: "Subtitles" },
  { href: "/video", hrefPrefix: "/video", label: "動画編集", sub: "2mini", icon: "Scissors" },
  { href: "/ytdl", hrefPrefix: "/ytdl", label: "YTダウンロード", sub: "YouTubeDL", icon: "Download" },
  { href: "/yt-pipeline", hrefPrefix: "/yt-pipeline", label: "YouTube生成", sub: "MusicPipeline", icon: "Music" },
  { href: "/concept", hrefPrefix: "/concept", label: "映像コンセプト", sub: "BGM Concept", icon: "Palette" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 h-full w-14 md:w-56 bg-void/80 backdrop-blur-xl border-r border-border/50 flex flex-col py-6 z-50">
      {/* Brand */}
      <div className="px-3 md:px-5 mb-8">
        <div className="hidden md:block">
          <h1 className="text-sm font-bold text-accent tracking-[0.2em]">
            ツールハブ
          </h1>
          <p className="text-[10px] text-overlay mt-0.5 tracking-wider">
            TOOL HUB
          </p>
        </div>
        <span className="md:hidden text-accent text-lg flex justify-center font-bold">⬡</span>
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-0.5 px-2 md:px-3 flex-1">
        {navItems.map((item) => {
          const Icon = iconMap[item.icon];
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.hrefPrefix);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center gap-3 px-2 md:px-3.5 py-2.5 rounded-lg text-sm transition-all duration-200 relative ${
                isActive
                  ? "bg-accent/10 text-accent"
                  : "text-subtext hover:bg-surface-0/60 hover:text-text"
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-accent rounded-r-full" />
              )}
              <span className="flex justify-center w-5">
                {Icon && (
                  <Icon
                    size={18}
                    className={`${isActive ? "text-accent" : "text-overlay group-hover:text-subtext"} transition-colors`}
                  />
                )}
              </span>
              <span className="hidden md:flex flex-col leading-tight">
                <span className="font-medium">{item.label}</span>
                <span className="text-[10px] text-overlay">{item.sub}</span>
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-3 md:px-5 mt-auto">
        <div className="hidden md:block text-[10px] text-muted border-t border-border/30 pt-4">
          <p className="text-overlay">統合ポータル</p>
          <p className="text-accent font-mono text-xs mt-0.5">v1.0</p>
        </div>
      </div>
    </aside>
  );
}
