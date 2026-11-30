import type { ReactNode } from 'react';
import { DemoNotice } from '../ui/DemoNotice';

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  showDemoNotice?: boolean;
}

export function SectionHeader({ eyebrow, title, subtitle, action, showDemoNotice = true }: SectionHeaderProps) {
  return (
    <header className="section-header">
      <div className="section-header__text">
        {eyebrow && <p className="section-header__eyebrow">{eyebrow}</p>}
        <h1 id={`${title.toLowerCase().replace(/\s+/g, '-')}-title`}>{title}</h1>
        {subtitle && <p className="section-header__subtitle">{subtitle}</p>}
        {showDemoNotice && <DemoNotice />}
      </div>
      {action && <div className="section-header__action">{action}</div>}
    </header>
  );
}
