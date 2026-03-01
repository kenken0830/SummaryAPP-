import { ReactNode } from "react";

type Variant = "default" | "success" | "warning" | "error" | "info";

interface BadgeProps {
  children: ReactNode;
  variant?: Variant;
}

const variantStyles: Record<Variant, string> = {
  default: "bg-surface-1 text-subtext",
  success: "bg-emerald/15 text-emerald",
  warning: "bg-amber/15 text-amber",
  error: "bg-rose/15 text-rose",
  info: "bg-cyan/15 text-cyan",
};

export default function Badge({ children, variant = "default" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${variantStyles[variant]}`}
    >
      {children}
    </span>
  );
}
