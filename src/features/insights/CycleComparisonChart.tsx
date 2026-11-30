import type { CycleRecord } from '../../data/types';
import { formatShortDate } from '../../lib/dateUtils';

interface CycleComparisonChartProps {
  cycles: CycleRecord[];
}

/** Simple recorded-history comparison. Not a prediction or medical chart. */
export function CycleComparisonChart({ cycles }: CycleComparisonChartProps) {
  const completed = cycles.filter((c) => c.lengthDays !== null);
  if (completed.length === 0) return null;

  const max = Math.max(...completed.map((c) => c.lengthDays ?? 0), 30);
  const width = 560;
  const height = 220;
  const padding = { top: 24, right: 16, bottom: 44, left: 36 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;
  const barGap = 18;
  const barWidth = Math.min(64, (chartW - barGap * (completed.length - 1)) / completed.length);

  return (
    <figure className="cycle-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Recorded cycle lengths: ${completed.map((c) => `${c.lengthDays} days starting ${formatShortDate(c.startDate)}`).join('; ')}`}>
        {[20, 25, 30, 35].filter((v) => v <= max + 5).map((tick) => {
          const y = padding.top + chartH - (tick / max) * chartH;
          return (
            <g key={tick}>
              <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="var(--color-border)" strokeDasharray="3 4" />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="var(--color-text-secondary)">{tick}</text>
            </g>
          );
        })}
        {completed.map((cycle, i) => {
          const length = cycle.lengthDays ?? 0;
          const barH = (length / max) * chartH;
          const x = padding.left + i * (barWidth + barGap) + (chartW - completed.length * barWidth - (completed.length - 1) * barGap) / 2;
          const y = padding.top + chartH - barH;
          return (
            <g key={cycle.id}>
              <rect x={x} y={y} width={barWidth} height={barH} rx="8" fill="var(--color-recorded)" opacity="0.82" />
              <text x={x + barWidth / 2} y={y - 8} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-text)">{length}</text>
              <text x={x + barWidth / 2} y={height - 18} textAnchor="middle" fontSize="11" fill="var(--color-text-secondary)">{formatShortDate(cycle.startDate)}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="muted-copy">
        Cycle length in days, from recorded period start dates. Variation between cycles is common.
      </figcaption>
    </figure>
  );
}
