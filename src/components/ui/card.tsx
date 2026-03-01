import { ReactNode } from "react";

type GlowColor = "accent" | "emerald" | "rose" | "cyan" | "amber";

interface CardProps {
  children: ReactNode;
  glow?: GlowColor;
  className?: string;
}

const glowMap: Record<GlowColor, string> = {
  accent: "shadow-[0_0_20px_-4px_var(--color-accent)]",
  emerald: "shadow-[0_0_20px_-4px_var(--color-emerald)]",
  rose: "shadow-[0_0_20px_-4px_var(--color-rose)]",
  cyan: "shadow-[0_0_20px_-4px_var(--color-cyan)]",
  amber: "shadow-[0_0_20px_-4px_var(--color-amber)]",
};

export default function Card({ children, glow, className = "" }: CardProps) {
  const glowClass = glow ? glowMap[glow] : "";
  return (
    <div className={`card p-5 ${glowClass} ${className}`}>
      {children}
    </div>
  );
}
