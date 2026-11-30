import type { ButtonHTMLAttributes } from 'react';

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  label: string;
}

export function Chip({ selected = false, label, className = '', ...rest }: ChipProps) {
  return (
    <button
      type="button"
      className={`chip ${selected ? 'chip--selected' : ''} ${className}`.trim()}
      aria-pressed={selected}
      {...rest}
    >
      {label}
    </button>
  );
}
