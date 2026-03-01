"use client";

import Link from "next/link";
import {
  BarChart3,
  Film,
  PenTool,
  Subtitles,
  Scissors,
  Download,
  ArrowRight,
} from "lucide-react";
import type { ToolDef } from "@/types";
import { cn } from "@/lib/utils";

const iconMap: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  BarChart3,
  Film,
  PenTool,
  Subtitles,
  Scissors,
  Download,
};

const glowBgMap: Record<string, string> = {
  "text-accent":  "bg-accent/10",
  "text-mauve":   "bg-mauve/10",
  "text-cyan":    "bg-cyan/10",
  "text-rose":    "bg-rose/10",
  "text-amber":   "bg-amber/10",
  "text-emerald": "bg-emerald/10",
};

interface ToolCardProps {
  tool: ToolDef;
  index: number;
}

export default function ToolCard({ tool, index }: ToolCardProps) {
  const Icon = iconMap[tool.icon];
  const staggerClass = `stagger-${index + 1}`;
  const glowBg = glowBgMap[tool.accentClass] ?? "bg-accent/10";

  return (
    <Link href={tool.href} className="group block">
      <div
        className={cn(
          "card p-5 h-full",
          "border border-border hover:border-border-glow transition-all duration-300",
          "animate-in",
          staggerClass
        )}
      >
        {/* Icon with colored glow circle */}
        <div className="mb-4">
          <div
            className={cn(
              "w-11 h-11 rounded-xl flex items-center justify-center",
              glowBg,
              "ring-1 ring-white/5"
            )}
          >
            {Icon && (
              <Icon
                size={22}
                className={cn(
                  tool.accentClass,
                  "transition-transform duration-300 group-hover:scale-110"
                )}
              />
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="text-sm font-bold text-text mb-1 tracking-tight">
          {tool.name}
        </h3>

        {/* Subtitle */}
        <p className="text-[11px] text-overlay mb-3 tracking-wide">
          {tool.sub}
        </p>

        {/* Description */}
        <p className="text-xs text-subtext leading-relaxed mb-4">
          {tool.description}
        </p>

        {/* Open button */}
        <div className="flex items-center gap-1.5 text-xs font-medium mt-auto">
          <span
            className={cn(
              tool.accentClass,
              "transition-all duration-200 group-hover:tracking-wider"
            )}
          >
            開く
          </span>
          <ArrowRight
            size={14}
            className={cn(
              tool.accentClass,
              "transition-transform duration-200 group-hover:translate-x-1"
            )}
          />
        </div>
      </div>
    </Link>
  );
}
