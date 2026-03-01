type Accent =
  | "green"
  | "blue"
  | "amber"
  | "red"
  | "lavender"
  | "cyan"
  | "emerald"
  | "rose";

interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  accent?: Accent;
}

const textColorMap: Record<Accent, string> = {
  green: "text-emerald",
  blue: "text-blue",
  amber: "text-amber",
  red: "text-rose",
  lavender: "text-accent",
  cyan: "text-cyan",
  emerald: "text-emerald",
  rose: "text-rose",
};

const glowMap: Record<Accent, string> = {
  green: "shadow-[0_0_20px_-4px_var(--color-emerald)]",
  blue: "shadow-[0_0_20px_-4px_var(--color-blue)]",
  amber: "shadow-[0_0_20px_-4px_var(--color-amber)]",
  red: "shadow-[0_0_20px_-4px_var(--color-rose)]",
  lavender: "shadow-[0_0_20px_-4px_var(--color-accent)]",
  cyan: "shadow-[0_0_20px_-4px_var(--color-cyan)]",
  emerald: "shadow-[0_0_20px_-4px_var(--color-emerald)]",
  rose: "shadow-[0_0_20px_-4px_var(--color-rose)]",
};

export default function StatCard({ label, value, subtitle, accent }: StatCardProps) {
  const color = accent ? textColorMap[accent] : "text-text";
  const glow = accent ? glowMap[accent] : "";
  const isNumber = typeof value === "number";

  return (
    <div className={`card p-4 ${glow}`}>
      <p className="text-[11px] text-overlay tracking-wide uppercase mb-1">
        {label}
      </p>
      <p className={`text-xl font-bold ${color} ${isNumber ? "font-mono" : ""}`}>
        {value}
      </p>
      {subtitle && (
        <p className="text-[11px] text-subtext mt-1">{subtitle}</p>
      )}
    </div>
  );
}
