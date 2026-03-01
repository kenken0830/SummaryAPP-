import { SelectHTMLAttributes } from "react";

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
}

export default function Select({
  label,
  options,
  className = "",
  ...rest
}: SelectProps) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-[11px] text-overlay tracking-wide uppercase mb-1.5">
          {label}
        </label>
      )}
      <select
        className={`bg-deep border border-border rounded-lg px-3 py-2 text-sm text-text focus:border-accent/50 outline-none w-full transition-colors ${className}`}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
