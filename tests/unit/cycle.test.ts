import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import { deriveCycleView } from '../../src/domain/cycle';
import type { DayRecord } from '../../src/domain/types';

// Independently authored expectations, transcribed from the worked examples
// of docs/CALCULATION-SPEC.md §7 (Examples F, G, I, K, L, M, N, O, P), the
// shared baselines BASE/BASE6 of docs/LIFECYCLE-EXAMPLES.md §2/§2b, and the
// conflict-integration requirements of D-24 (BC-18/BC-19/BC-21). All
// estimates are computed through the production facade from record sets.

function menstrual(date: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date, bleeding: { classification: 'menstrual' }, ...extra };
}

const BASE: readonly DayRecord[] = [
  menstrual('2026-06-01', { menstrualStart: true }),
  menstrual('2026-06-02'),
  menstrual('2026-06-03'),
  menstrual('2026-06-04', { menstrualEnd: true }),
  menstrual('2026-06-29', { menstrualStart: true }),
  menstrual('2026-06-30'),
  menstrual('2026-07-01'),
  menstrual('2026-07-02', { menstrualEnd: true }),
  menstrual('2026-07-27', { menstrualStart: true }),
  menstrual('2026-07-28'),
  menstrual('2026-07-29', { menstrualEnd: true }),
  menstrual('2026-08-24', { menstrualStart: true }),
  menstrual('2026-08-25'),
  menstrual('2026-08-26'),
  menstrual('2026-08-27', { menstrualEnd: true }),
];

/** BASE6 — six completed cycles (LIFECYCLE-EXAMPLES §2b). */
const BASE6: readonly DayRecord[] = [
  menstrual('2026-04-06', { menstrualStart: true }),
  menstrual('2026-04-07'),
  menstrual('2026-04-08'),
  menstrual('2026-04-09', { menstrualEnd: true }),
  menstrual('2026-05-04', { menstrualStart: true }),
  menstrual('2026-05-05'),
  menstrual('2026-05-06'),
  menstrual('2026-05-07', { menstrualEnd: true }),
  ...BASE,
];

describe('deriveCycleView — the BASE baseline', () => {
  it('derives the documented intervals, durations, estimate and cycle day', () => {
    const view = deriveCycleView(BASE, { today: parseLocalDate('2026-09-21') });
    expect(view.eligibleStarts).toEqual(['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24']);
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.completedPeriods.map((period) => period.durationDays)).toEqual([4, 4, 3, 4]);
    expect(view.openPeriods).toEqual([]);
    expect(view.durationStatistics).toEqual({
      provenance: 'derived',
      status: 'available',
      periodCount: 4,
      rawMean: 3.75,
      meanDays: 4,
      minDays: 3,
      maxDays: 4,
    });
    expect(view.estimate.status).toBe('estimate');
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.method).toBe('mean-and-min-max');
    expect(view.estimate.anchor).toBe('2026-08-24');
    expect([view.estimate.windowStart, view.estimate.windowEnd, view.estimate.centreDate]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
    expect(view.windowStatus).toBe('current');
    expect(view.conflicts.conflictedStarts).toEqual([]);
  });

  it('window status becomes expired only after the final date passes (D-08)', () => {
    expect(deriveCycleView(BASE, { today: parseLocalDate('2026-09-20') }).windowStatus).toBe('upcoming');
    expect(deriveCycleView(BASE, { today: parseLocalDate('2026-09-21') }).windowStatus).toBe('current');
    expect(deriveCycleView(BASE, { today: parseLocalDate('2026-09-22') }).windowStatus).toBe('expired');
  });
});

describe('deriveCycleView — Example F through records', () => {
  const records: readonly DayRecord[] = [
    menstrual('2026-07-15', { menstrualStart: true }),
    menstrual('2026-08-12', { menstrualStart: true }),
    menstrual('2026-09-09', { menstrualStart: true }),
    menstrual('2026-10-06', { menstrualStart: true }),
    { date: '2026-09-20', bleeding: { flow: 'spotting', classification: 'unclassified' } },
    { date: '2026-10-28', bleeding: { flow: 'spotting', classification: 'non-menstrual' } },
  ];

  it('unclassified and non-menstrual bleeding never enter the calculation', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-11-03') });
    expect(view.eligibleStarts).toEqual(['2026-07-15', '2026-08-12', '2026-09-09', '2026-10-06']);
    expect(view.intervals).toEqual([28, 28, 27]);
    expect(view.pendingBoundaryAssertions).toEqual([]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.centreDays).toBe(28); // mean 27.67 rounds to 28
    expect([view.estimate.windowStart, view.estimate.windowEnd]).toEqual(['2026-11-02', '2026-11-03']);
    expect(view.estimate.centreDate).toBe('2026-11-03');
  });

  it('the same inputs in any array order produce the same result', () => {
    const shuffled = [...records].reverse();
    expect(deriveCycleView(shuffled, { today: parseLocalDate('2026-11-03') })).toEqual(
      deriveCycleView(records, { today: parseLocalDate('2026-11-03') }),
    );
  });
});

describe('deriveCycleView — Example G: bleeding without known boundaries', () => {
  it('anchors nothing and shows the insufficient-history state', () => {
    const records = [
      menstrual('2026-11-20'),
      menstrual('2026-11-21'),
      menstrual('2026-11-22'),
      menstrual('2026-11-23'),
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-11-29') });
    expect(view.episodes).toEqual([{ provenance: 'derived', start: '2026-11-20', end: '2026-11-23' }]);
    expect(view.eligibleStarts).toEqual([]);
    expect(view.intervals).toEqual([]);
    expect(view.completedPeriods).toEqual([]);
    expect(view.cycleDay).toBeNull();
    expect(view.estimate).toEqual({ provenance: 'estimate', status: 'insufficient-history', basedOn: 0 });
    expect(view.windowStatus).toBeNull();
  });
});

describe('deriveCycleView — Example L: an open period anchors but adds no duration', () => {
  const records: readonly DayRecord[] = [
    ...BASE,
    menstrual('2026-09-21', { menstrualStart: true }),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
  ];

  it('the open start contributes an interval and the estimate anchor; durations exclude it', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-23') });
    expect(view.intervals).toEqual([28, 28, 28, 28]);
    expect(view.openPeriods).toEqual(['2026-09-21']);
    expect(view.completedPeriods.map((period) => period.durationDays)).toEqual([4, 4, 3, 4]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.anchor).toBe('2026-09-21');
    expect(view.estimate.method).toBe('mean-and-min-max');
    expect([view.estimate.windowStart, view.estimate.windowEnd, view.estimate.centreDate]).toEqual([
      '2026-10-19',
      '2026-10-19',
      '2026-10-19',
    ]);
    expect(view.cycleDay).toBe(3); // from the open period's start
  });
});

describe('deriveCycleView — Example M and D-23: end-only observations never anchor', () => {
  const endOnly: readonly DayRecord[] = [
    ...BASE,
    menstrual('2026-09-18'),
    menstrual('2026-09-19'),
    menstrual('2026-09-20', { menstrualEnd: true }),
  ];

  it('Example M: intervals, estimate and cycle day unchanged by the end-only observation', () => {
    const view = deriveCycleView(endOnly, { today: parseLocalDate('2026-09-22') });
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.completedPeriods.map((period) => period.durationDays)).toEqual([4, 4, 3, 4]);
    expect(view.cycleDay).toBe(30); // from 2026-08-24, not from the end
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.anchor).toBe('2026-08-24');
    expect([view.estimate.windowStart, view.estimate.windowEnd, view.estimate.centreDate]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
  });

  it('Example O over BASE6: the estimate is bit-identical before and after the end-only observation', () => {
    const before = deriveCycleView(BASE6, { today: parseLocalDate('2026-09-20') });
    const after = deriveCycleView(
      [
        ...BASE6,
        menstrual('2026-09-18'),
        menstrual('2026-09-19'),
        menstrual('2026-09-20', { menstrualEnd: true }),
      ],
      { today: parseLocalDate('2026-09-20') },
    );
    expect(after.estimate).toEqual(before.estimate);
    expect(after.intervals).toEqual([28, 28, 28, 28, 28]);
    expect(after.completedPeriods.map((period) => period.durationDays)).toEqual([4, 4, 4, 4, 3, 4]);
    expect(after.cycleDay).toBe(28); // from 2026-08-24
    if (after.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([after.estimate.windowStart, after.estimate.windowEnd, after.estimate.centreDate]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
    expect(after.estimate.basedOn).toBe(5);
    expect(after.estimate.method).toBe('median-and-type7-iqr');
  });
});

describe('deriveCycleView — Example N and P: completion and precision', () => {
  it('Example N: completing an open period recomputes durations only', () => {
    const open: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    const completed: readonly DayRecord[] = [
      ...open,
      menstrual('2026-09-24', { menstrualEnd: true }),
    ];
    const before = deriveCycleView(open, { today: parseLocalDate('2026-09-24') });
    const after = deriveCycleView(completed, { today: parseLocalDate('2026-09-24') });
    expect(after.intervals).toEqual(before.intervals);
    expect(after.estimate).toEqual(before.estimate);
    expect(after.durationStatistics.meanDays).toBe(4); // mean 3.8 rounds to 4
    expect(after.durationStatistics.minDays).toBe(3);
    expect(after.durationStatistics.maxDays).toBe(4);
    expect(after.openPeriods).toEqual([]);
  });

  it('Example P: an approximate start never anchors; promotion recomputes as LC-16', () => {
    const approximate: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-14', { menstrualStartApprox: true }),
      menstrual('2026-09-15'),
      menstrual('2026-09-16'),
    ];
    const withApprox = deriveCycleView(approximate, { today: parseLocalDate('2026-10-01') });
    expect(withApprox.eligibleStarts).toEqual(['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24']);
    expect(withApprox.intervals).toEqual([28, 28, 28]);
    expect(withApprox.approximateStarts).toEqual(['2026-09-14']);
    expect(withApprox.completedPeriods.map((period) => period.durationDays)).toEqual([4, 4, 3, 4]);
    if (withApprox.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([withApprox.estimate.windowStart, withApprox.estimate.centreDate, withApprox.estimate.windowEnd]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);

    // The explicit correction promotes the boundary to exact eligibility.
    const exact = approximate.map((record) =>
      record.date === '2026-09-14'
        ? { ...record, menstrualStart: true as const, menstrualStartApprox: undefined }
        : record,
    );
    const promoted = deriveCycleView(exact, { today: parseLocalDate('2026-10-01') });
    expect(promoted.intervals).toEqual([28, 28, 28, 21]);
    if (promoted.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(promoted.estimate.centreDays).toBe(26); // mean 26.25 rounds to 26
    expect(promoted.estimate.lowerDays).toBe(21);
    expect(promoted.estimate.upperDays).toBe(28);
    expect(promoted.estimate.anchor).toBe('2026-09-14');
    expect([promoted.estimate.windowStart, promoted.estimate.windowEnd, promoted.estimate.centreDate]).toEqual([
      '2026-10-05',
      '2026-10-12',
      '2026-10-10',
    ]);
  });
});

describe('deriveCycleView — conflict integration (D-24)', () => {
  it('BC-19: the recovered start is held inert; the original pairing, durations and estimate window are preserved', () => {
    const before: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24', { menstrualEnd: true }),
    ];
    const after = before.map((record) =>
      record.date === '2026-09-23' ? { ...record, menstrualStart: true as const } : record,
    );
    const view = deriveCycleView(after, {
      today: parseLocalDate('2026-09-25'),
      recoveredStarts: [parseLocalDate('2026-09-23')],
    });
    // The original pairing is preserved…
    expect(view.completedPeriods.slice(-1)).toEqual([
      { provenance: 'derived', start: '2026-09-21', end: '2026-09-24', durationDays: 4 },
    ]);
    expect(view.openPeriods).toEqual([]);
    // …the cycle day stays anchored at the original start (day 5, not 3)…
    expect(view.cycleDay).toBe(5);
    // …the recovered start is conflicted and excluded from calculations…
    expect(view.conflicts.recoveredStarts).toEqual(['2026-09-23']);
    expect(view.conflicts.conflictedStarts).toEqual(['2026-09-21', '2026-09-23']);
    expect(view.eligibleStarts).toEqual(['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24']);
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.completedPeriods.map((period) => period.durationDays)).toEqual([4, 4, 3, 4, 4]);
    expect(view.durationStatistics.periodCount).toBe(4); // the affected pairing excluded
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
    expect(view.estimate.anchor).toBe('2026-08-24');

    // After the user's explicit resolution (removal), everything recomputes.
    const resolved = after.map((record) => {
      if (record.date !== '2026-09-23') return record;
      const { menstrualStart: _resolved, ...rest } = record;
      return rest as DayRecord;
    });
    const resolvedView = deriveCycleView(resolved, { today: parseLocalDate('2026-10-05') });
    expect(resolvedView.conflicts.conflictedStarts).toEqual([]);
    expect(resolvedView.intervals).toEqual([28, 28, 28, 28]);
    expect(resolvedView.durationStatistics.periodCount).toBe(5);
    if (resolvedView.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(resolvedView.estimate.anchor).toBe('2026-09-21');
    expect([resolvedView.estimate.windowStart, resolvedView.estimate.centreDate, resolvedView.estimate.windowEnd]).toEqual([
      '2026-10-19',
      '2026-10-19',
      '2026-10-19',
    ]);
  });

  it('BC-18: overlapping completed periods are both flagged and both excluded', () => {
    const step1: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20'),
      menstrual('2026-10-21'),
      menstrual('2026-10-22', { menstrualEnd: true }),
    ];
    const step2 = step1.map((record) =>
      record.date === '2026-10-20' ? { ...record, menstrualEnd: true as const } : record,
    );
    const view = deriveCycleView(step2, { today: parseLocalDate('2026-10-24') });
    expect(view.completedPeriods.slice(-2)).toEqual([
      { provenance: 'derived', start: '2026-09-21', end: '2026-10-22', durationDays: 32 },
      { provenance: 'derived', start: '2026-10-19', end: '2026-10-20', durationDays: 2 },
    ]);
    expect(view.conflicts.conflictedStarts).toEqual(['2026-09-21', '2026-10-19']);
    expect(view.durationStatistics.periodCount).toBe(4); // BASE only
    expect(view.intervals).toEqual([28, 28, 28]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.anchor).toBe('2026-08-24');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
  });

  it('BC-21: an ambiguous end is held and completes nothing; both starts still anchor (LC-09 estimate)', () => {
    const records: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20'),
      menstrual('2026-10-21'),
      menstrual('2026-10-22', { menstrualEnd: true }),
    ];
    const view = deriveCycleView(records, {
      today: parseLocalDate('2026-11-16'),
      heldEnds: [parseLocalDate('2026-10-22')],
    });
    expect(view.conflicts.heldEnds).toEqual(['2026-10-22']);
    expect(view.completedPeriods.map((period) => period.durationDays)).toEqual([4, 4, 3, 4]);
    expect(view.openPeriods).toEqual(['2026-09-21', '2026-10-19']);
    expect(view.intervals).toEqual([28, 28, 28, 28, 28]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.method).toBe('median-and-type7-iqr');
    expect(view.estimate.anchor).toBe('2026-10-19');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-11-16',
      '2026-11-16',
      '2026-11-16',
    ]);
  });

  it('the derivation never mutates the source records (read-only derivation)', () => {
    const after: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23', { menstrualStart: true }),
      menstrual('2026-09-24', { menstrualEnd: true }),
    ];
    const snapshot = JSON.stringify(after);
    deriveCycleView(after, { today: parseLocalDate('2026-09-25'), recoveredStarts: [parseLocalDate('2026-09-23')] });
    expect(JSON.stringify(after)).toBe(snapshot);
    expect(after.find((record) => record.date === '2026-09-23')?.menstrualStart).toBe(true);
  });
});

describe('deriveCycleView — provenance discipline', () => {
  it('carries the derived provenance on the view and the estimate provenance on the estimate', () => {
    const view = deriveCycleView(BASE, { today: parseLocalDate('2026-09-21') });
    expect(view.provenance).toBe('derived');
    expect(view.estimate.provenance).toBe('estimate');
    expect(view.episodes[0].provenance).toBe('derived');
    expect(view.completedPeriods[0].provenance).toBe('derived');
  });
});
