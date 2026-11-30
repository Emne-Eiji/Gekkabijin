import type { ReactNode } from 'react';

type Tone = 'recorded' | 'predicted' | 'journal' | 'neutral' | 'success' | 'warning';

interface StatusBadgeProps {
  tone?: Tone;
  children: ReactNode;
  icon?: ReactNode;
}

export function StatusBadge({ tone = 'neutral', children, icon }: StatusBadgeProps) {
  return (
    <span className={`status-badge status-badge--${tone}`}>
      {icon && <span className="status-badge__icon" aria-hidden="true">{icon}</span>}
      {children}
    </span>
  );
}
