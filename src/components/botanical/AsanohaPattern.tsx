/** Subtle asanoha-inspired geometric texture. Decorative, low-contrast. */
export function AsanohaPattern({ id = 'asanoha', opacity = 0.05 }: { id?: string; opacity?: number }) {
  return (
    <svg className="asanoha-pattern" aria-hidden="true" width="100%" height="100%">
      <defs>
        <pattern id={id} width="48" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="var(--color-primary)" strokeWidth="0.8" opacity={opacity}>
            <path d="M24 0 48 14v28L24 56 0 42V14Z" />
            <path d="M24 0v56M0 14l48 28M48 14 0 42" />
            <path d="M24 14 36 21v14L24 42 12 35V21Z" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
