type AccentColor = "accent" | "emerald" | "amber" | "rose" | "cyan";

interface ProgressBarProps {
  value: number;
  accent?: AccentColor;
  className?: string;
}

const fillColorMap: Record<AccentColor, string> = {
  accent: "bg-accent",
  emerald: "bg-emerald",
  amber: "bg-amber",
  rose: "bg-rose",
  cyan: "bg-cyan",
};

export default function ProgressBar({
  value,
  accent = "accent",
  className = "",
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div className={`h-2 bg-surface-1 rounded-full overflow-hidden ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${fillColorMap[accent]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
