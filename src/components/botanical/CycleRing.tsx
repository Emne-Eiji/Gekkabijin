interface CycleRingProps {
  cycleDay: number | null;
  cycleLength: number;
  periodLength: number;
  label?: string;
}

/** Simple visual cycle overview. Demo only; not a medical or fertility indicator. */
export function CycleRing({ cycleDay, cycleLength, periodLength, label = 'Cycle overview' }: CycleRingProps) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const progress = cycleDay ? Math.min(cycleDay / cycleLength, 1) : 0;
  const dash = circumference * progress;
  const periodDash = circumference * (periodLength / cycleLength);

  return (
    <div className="cycle-ring" role="img" aria-label={cycleDay ? `${label}: day ${cycleDay} of an approximate ${cycleLength}-day cycle` : `${label}: not enough recorded history yet`}>
      <svg viewBox="0 0 140 140" width="168" height="168" aria-hidden="true">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--color-border)" strokeWidth="8" />
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="var(--color-recorded)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${periodDash} ${circumference}`}
          transform="rotate(-90 70 70)"
          opacity="0.85"
        />
        {cycleDay && (
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
            transform="rotate(-90 70 70)"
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
          <span className="cycle-ring__caption">Not enough<br />history yet</span>
        )}
      </div>
    </div>
  );
}
