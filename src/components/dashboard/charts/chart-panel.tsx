import Card from "@/components/ui/card";
import { ReactNode } from "react";

interface ChartPanelProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}

export default function ChartPanel({ title, subtitle, children, className = "" }: ChartPanelProps) {
  return (
    <Card className={className}>
      <div className="mb-3">
        <h3 className="text-sm font-bold text-text">{title}</h3>
        {subtitle && <p className="text-[11px] text-subtext mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </Card>
  );
}
