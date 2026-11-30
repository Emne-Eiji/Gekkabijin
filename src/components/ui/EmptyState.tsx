import type { ReactNode } from 'react';
import { CereusMark } from '../botanical/CereusMark';

interface EmptyStateProps {
  title: string;
  message: string;
  action?: ReactNode;
}

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <CereusMark size={56} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{message}</p>
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}
