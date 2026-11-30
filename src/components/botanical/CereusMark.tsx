interface CereusMarkProps {
  size?: number;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}

/** Original stylized night-blooming cereus mark. Decorative only. */
export function CereusMark({ size = 48, className = '', ...rest }: CereusMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`cereus-mark ${className}`.trim()}
      role="img"
      {...rest}
    >
      <circle cx="32" cy="30" r="22" fill="var(--color-gold-soft)" opacity="0.55" />
      <g fill="none" stroke="var(--color-primary)" strokeWidth="1.4" strokeLinecap="round">
        {Array.from({ length: 8 }).map((_, i) => {
          const angle = (i * Math.PI) / 4;
          const x = 32 + Math.cos(angle) * 17;
          const y = 30 + Math.sin(angle) * 17;
          return (
            <path
              key={i}
              d={`M32 30 Q ${32 + Math.cos(angle - 0.35) * 12} ${30 + Math.sin(angle - 0.35) * 12} ${x} ${y} Q ${32 + Math.cos(angle + 0.35) * 12} ${30 + Math.sin(angle + 0.35) * 12} 32 30`}
              fill="var(--color-surface)"
              opacity="0.9"
            />
          );
        })}
        <circle cx="32" cy="30" r="4.5" fill="var(--color-gold)" stroke="none" />
        <path d="M32 35v14M28 44c2 1.5 6 1.5 8 0" stroke="var(--color-sage)" />
      </g>
    </svg>
  );
}
