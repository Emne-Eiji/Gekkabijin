export interface CycleBar {
  readonly days: number;
  readonly label: string;
}

interface CycleComparisonChartProps {
  bars: readonly CycleBar[];
}

/** Simple recorded-history comparison. Not a prediction or medical chart. */
export function CycleComparisonChart({ bars }: CycleComparisonChartProps) {
  if (bars.length === 0) return null;

  const max = Math.max(...bars.map((bar) => bar.days), 30);
  const width = 560;
  const height = 220;
  const padding = { top: 24, right: 16, bottom: 44, left: 36 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const barGap = 18;
  const barWidth = Math.min(64, (chartW - barGap * (bars.length - 1)) / bars.length);

  return (
    <figure className="cycle-chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Recorded cycle intervals in days: ${bars
          .map((bar) => `${bar.days} days (${bar.label})`)
          .join('; ')}`}
      >
        {[20, 25, 30, 35].filter((v) => v <= max + 5).map((tick) => {
          const y = padding.top + chartH - (tick / max) * chartH;
          return (
            <g key={tick}>
              <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="var(--color-border)" strokeDasharray="3 4" />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--color-text-secondary)">{tick}</text>
            </g>
          );
        })}
        {bars.map((bar, i) => {
          const barH = (bar.days / max) * chartH;
          const x = padding.left + i * (barWidth + barGap) + (chartW - bars.length * barWidth - (bars.length - 1) * barGap) / 2;
          const y = padding.top + chartH - barH;
          return (
            <g key={`${bar.label}-${i}`}>
              <rect x={x} y={y} width={barWidth} height={barH} rx="8" fill="var(--color-recorded)" opacity="0.82" />
              <text x={x + barWidth / 2} y={y - 8} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-text)">{bar.days}</text>
              <text x={x + barWidth / 2} y={height - 18} textAnchor="middle" fontSize="11" fill="var(--color-text-secondary)">{bar.label}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="muted-copy">
        Interval length in days between consecutive recorded period starts. Variation between intervals is common.
      </figcaption>
    </figure>
  );
}
