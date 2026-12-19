interface CycleRingProps {
  cycleDay: number | null;
  label?: string;
}

/**
 * Cycle overview ring. Shows the recorded cycle day only — there is no
 * typical cycle length (D-03) and no denominator is borrowed from a default.
 * Decorative; not a medical or fertility indicator.
 */
export function CycleRing({ cycleDay, label = 'Cycle overview' }: CycleRingProps) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      className="cycle-ring"
      role="img"
      aria-label={
        cycleDay
          ? `${label}: cycle day ${cycleDay}, counted from your most recent recorded period start`
          : `${label}: no recorded period start yet`
      }
    >
      <svg viewBox="0 0 140 140" width="168" height="168" aria-hidden="true">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--color-border)" strokeWidth="8" />
        {cycleDay && (
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="var(--color-recorded)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${circumference * 0.25} ${circumference}`}
            transform="rotate(-90 70 70)"
            opacity="0.85"
          />
        )}
        <circle cx="70" cy="70" r="42" fill="var(--color-surface)" />
      </svg>
      <div className="cycle-ring__center">
        {cycleDay ? (
          <>
            <span className="cycle-ring__day numeric">{cycleDay}</span>
            <span className="cycle-ring__caption">cycle day</span>
          </>
        ) : (
          <span className="cycle-ring__caption">No cycle<br />day yet</span>
        )}
      </div>
    </div>
  );
}
