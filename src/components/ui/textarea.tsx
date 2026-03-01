import { TextareaHTMLAttributes } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export default function Textarea({
  label,
  rows = 4,
  className = "",
  ...rest
}: TextareaProps) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-[11px] text-overlay tracking-wide uppercase mb-1.5">
          {label}
        </label>
      )}
      <textarea
        rows={rows}
        className={`bg-deep border border-border rounded-lg px-3 py-2 text-sm text-text font-mono focus:border-accent/50 outline-none w-full transition-colors resize-y ${className}`}
        {...rest}
      />
    </div>
  );
}
