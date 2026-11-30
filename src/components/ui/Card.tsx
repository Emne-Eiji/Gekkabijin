import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: 'sm' | 'md' | 'lg';
  tone?: 'default' | 'sunken' | 'accent';
}

export function Card({ children, padding = 'md', tone = 'default', className = '', ...rest }: CardProps) {
  return (
    <div className={`card card--${padding} card--${tone} ${className}`.trim()} {...rest}>
      {children}
    </div>
  );
}
