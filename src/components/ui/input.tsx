import { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export default function Input({
  label,
  error,
  className = "",
  ...rest
}: InputProps) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-[11px] text-overlay tracking-wide uppercase mb-1.5">
          {label}
        </label>
      )}
      <input
        className={`bg-deep border border-border rounded-lg px-3 py-2 text-sm text-text focus:border-accent/50 outline-none w-full transition-colors ${className}`}
        {...rest}
      />
      {error && (
        <p className="text-[11px] text-rose mt-1">{error}</p>
      )}
    </div>
  );
}
