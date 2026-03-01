type Status = "running" | "done" | "error" | "idle";

interface StatusDotProps {
  status: Status;
  label?: string;
}

const dotStyles: Record<Status, string> = {
  running: "bg-amber animate-pulse",
  done: "bg-emerald",
  error: "bg-rose",
  idle: "bg-muted",
};

export default function StatusDot({ status, label }: StatusDotProps) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${dotStyles[status]}`} />
      {label && <span className="text-xs text-subtext">{label}</span>}
    </span>
  );
}
