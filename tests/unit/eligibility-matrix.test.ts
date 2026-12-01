import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import { deriveCycleView } from '../../src/domain/cycle';
import { createRecord, validateDayRecord } from '../../src/domain/validation';
import type { DayRecord } from '../../src/domain/types';

// The eligibility matrix of docs/DOMAIN-MODEL.md §5.1 (the WO-01B required
// baseline) and the eight WO-01A eligibility checks, re-verified against the
// production engine. For each record state the test derives the five
// capability columns — cycle-start anchor, cycle interval, cycle-day
// display, next-period estimate, period-duration statistics — from the
// cycle view and compares them with the matrix as written in the accepted
// specification. Expectations are independently authored from the matrix
// rows, not computed by the production functions.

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

interface MatrixRow {
  readonly label: string;
  readonly records: readonly DayRecord[];
  readonly focusStart: string | null;
  readonly expected: {
    anchor: boolean;
    interval: boolean;
    cycleDay: boolean;
    estimate: boolean;
    duration: boolean;
  };
}

const matrix: readonly MatrixRow[] = [
  {
    label: 'A — menstrual observation, no start or end',
    records: [menstrual('2026-09-20'), menstrual('2026-09-21'), menstrual('2026-09-22')],
    focusStart: null,
    expected: { anchor: false, interval: false, cycleDay: false, estimate: false, duration: false },
  },
  {
    label: 'B — menstrual observation, end only',
    records: [menstrual('2026-09-20'), menstrual('2026-09-21'), menstrual('2026-09-22', { menstrualEnd: true })],
    focusStart: null,
    expected: { anchor: false, interval: false, cycleDay: false, estimate: false, duration: false },
  },
  {
    label: 'C — open period (start only): anchor, cycle day, estimate anchor; no interval yet, no duration',
    records: [...BASE, menstrual('2026-09-21', { menstrualStart: true }), menstrual('2026-09-22')],
    focusStart: '2026-09-21',
    expected: { anchor: true, interval: false, cycleDay: true, estimate: true, duration: false },
  },
  {
    label: 'D — completed period: anchor, cycle day, estimate anchor and duration; no interval yet',
    records: [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23', { menstrualEnd: true }),
    ],
    focusStart: '2026-09-21',
    expected: { anchor: true, interval: false, cycleDay: true, estimate: true, duration: true },
  },
  {
    label: 'unclassified bleeding (with a start assertion — pending, D-14 extension row)',
    records: [
      ...BASE,
      { date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true },
    ],
    focusStart: null,
    expected: { anchor: false, interval: false, cycleDay: false, estimate: false, duration: false },
  },
  {
    label: 'explicitly non-menstrual bleeding (with a start assertion — conflicted, extension row)',
    records: [
      ...BASE,
      { date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true },
    ],
    focusStart: null,
    expected: { anchor: false, interval: false, cycleDay: false, estimate: false, duration: false },
  },
  {
    label: 'missing journal day (never interpreted)',
    records: [menstrual('2026-09-20'), menstrual('2026-09-22')],
    focusStart: null,
    expected: { anchor: false, interval: false, cycleDay: false, estimate: false, duration: false },
  },
  {
    label: 'approximate start (D-19 extension row: retained, displayed, never an anchor)',
    records: [...BASE, menstrual('2026-09-14', { menstrualStartApprox: true }), menstrual('2026-09-15')],
    focusStart: null,
    expected: { anchor: false, interval: false, cycleDay: false, estimate: false, duration: false },
  },
  {
    label: 'approximate end (completes nothing)',
    records: [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22', { menstrualEndApprox: true }),
    ],
    focusStart: '2026-09-20',
    expected: { anchor: true, interval: false, cycleDay: true, estimate: false, duration: false },
  },
];

describe('the DOMAIN-MODEL §5.1 eligibility matrix', () => {
  const today = parseLocalDate('2026-09-25');

  for (const row of matrix) {
    it(`row: ${row.label}`, () => {
      const view = deriveCycleView(row.records, { today });
      const focus = row.focusStart ? parseLocalDate(row.focusStart) : null;

      // anchor — the focus start is a calculation-eligible start.
      const anchor = focus !== null && view.eligibleStarts.includes(focus);
      expect(anchor).toBe(row.expected.anchor);

      // interval — the focus start is an endpoint of a derived interval
      // (it has a successor calculation-eligible start).
      const starts = view.eligibleStarts;
      const interval = focus !== null && starts.indexOf(focus) < starts.length - 1;
      expect(interval).toBe(row.expected.interval);

      // cycleDay — the cycle day is currently counted from the focus start.
      const cycleDayAnchor =
        view.cycleDay !== null &&
        focus !== null &&
        [...view.eligibleStarts].reverse().find((s) => s <= today) === focus;
      expect(cycleDayAnchor).toBe(row.expected.cycleDay);

      // estimate — with the focus start as the most recent start, ≥ 3
      // intervals exist (the D-02 threshold).
      const isMostRecent = focus !== null && starts.length > 0 && starts[starts.length - 1] === focus;
      const estimateReady = view.estimate.status === 'estimate' && isMostRecent;
      expect(estimateReady).toBe(row.expected.estimate);

      // duration — a completed period begins at the focus start.
      const duration =
        focus !== null && view.completedPeriods.some((p) => p.start === focus && view.durationStatistics.status === 'available');
      expect(duration).toBe(row.expected.duration);
    });
  }

  it('matrix row C, interval column: a start-only period forms an interval WITH the next eligible start (LC-09)', () => {
    const records: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20'),
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-25') });
    // The September open period's start has a successor: the interval forms.
    expect(view.intervals).toEqual([28, 28, 28, 28, 28]);
    // And the open-period start can anchor the estimate: the anchor here is
    // itself a start-only open period's start.
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.anchor).toBe('2026-10-19');
    expect(view.openPeriods).toContain('2026-10-19');
  });

  it('matrix row D, interval column: a completed-period start forms an interval with its successor (LC-10)', () => {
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
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-22') });
    // The completed October period's start succeeds the open September
    // start: the interval forms, and the estimate anchors at the completed
    // period's start.
    expect(view.intervals).toEqual([28, 28, 28, 28, 28]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.anchor).toBe('2026-10-19');
    expect(view.completedPeriods.some((p) => p.start === '2026-10-19')).toBe(true);
  });

  it('qualification 1: the cycle interval needs a successor start (applies equally to open and completed)', () => {
    // With the five-start history of LC-16, every start but the last
    // contributes an interval; the most recent contributes none yet.
    const records: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-14', { menstrualStart: true }),
      menstrual('2026-09-15'),
      menstrual('2026-09-16'),
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-01') });
    expect(view.intervals).toHaveLength(4);
    expect(view.eligibleStarts).toHaveLength(5);
  });

  it('qualification 2: the estimate additionally requires three intervals and anchors at the most recent start', () => {
    const twoIntervals: readonly DayRecord[] = [
      menstrual('2026-07-15', { menstrualStart: true }),
      menstrual('2026-08-12', { menstrualStart: true }),
      menstrual('2026-09-09', { menstrualStart: true }),
    ];
    expect(deriveCycleView(twoIntervals, { today: parseLocalDate('2026-09-09') }).estimate.status).toBe(
      'insufficient-history',
    );
    const threeIntervals: readonly DayRecord[] = [
      menstrual('2026-06-15', { menstrualStart: true }),
      ...twoIntervals,
    ];
    const view = deriveCycleView(threeIntervals, { today: parseLocalDate('2026-09-09') });
    expect(view.estimate.status).toBe('estimate');
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.anchor).toBe('2026-09-09');
  });

  it('qualification 3: duration statistics need two completed periods', () => {
    const one: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-22', { menstrualEnd: true }),
    ];
    expect(deriveCycleView(one, { today: parseLocalDate('2026-09-25') }).durationStatistics.status).toBe(
      'insufficient-history',
    );
    const two: readonly DayRecord[] = [
      menstrual('2026-08-24', { menstrualStart: true }),
      menstrual('2026-08-27', { menstrualEnd: true }),
      ...one,
    ];
    expect(deriveCycleView(two, { today: parseLocalDate('2026-09-25') }).durationStatistics.status).toBe('available');
  });

  it('qualification 4: an end-only observation completes a previously started period; the end-only day never anchors', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23', { menstrualEnd: true }),
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-24') });
    expect(view.completedPeriods).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-23', durationDays: 4 },
    ]);
    expect(view.cycleDay).toBe(5); // from 2026-09-20
  });
});

describe('the eight WO-01A eligibility checks (specification-mirrored)', () => {
  it('check 1 — an unclassified bleeding observation cannot create a cycle start (with or without a start assertion)', () => {
    const withoutAssertion: readonly DayRecord[] = [
      menstrual('2026-07-15', { menstrualStart: true }),
      menstrual('2026-08-12', { menstrualStart: true }),
      menstrual('2026-09-09', { menstrualStart: true }),
      { date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'unclassified' } },
    ];
    const withAssertion: readonly DayRecord[] = [
      ...withoutAssertion,
      { date: '2026-10-05', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true },
    ];
    expect(deriveCycleView(withoutAssertion, { today: parseLocalDate('2026-10-08') }).eligibleStarts).toHaveLength(3);
    expect(deriveCycleView(withAssertion, { today: parseLocalDate('2026-10-08') }).eligibleStarts).toHaveLength(3);
  });

  it('check 2 — an explicitly non-menstrual observation cannot create a cycle start; its assertion is flagged', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-07-15', { menstrualStart: true }),
      menstrual('2026-08-12', { menstrualStart: true }),
      menstrual('2026-09-09', { menstrualStart: true }),
      { date: '2026-10-07', bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true },
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-08') });
    expect(view.eligibleStarts).toHaveLength(3);
    expect(view.conflictedBoundaryAssertions).toEqual(['2026-10-07']);
  });

  it('check 3 — a start assertion without a menstrual classification never anchors (pending stays inert)', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-07-15', { menstrualStart: true }),
      menstrual('2026-08-12', { menstrualStart: true }),
      menstrual('2026-09-09', { menstrualStart: true }),
      { date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true },
      { date: '2026-10-07', journal: { notes: 'no observation' }, menstrualStart: true },
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-08') });
    expect(view.pendingBoundaryAssertions).toEqual(['2026-10-06', '2026-10-07']);
    expect(view.cycleDay).toBe(30); // day 30 from 2026-09-09
    // Correcting the classification promotes the pending assertion.
    const corrected = records.map((r): DayRecord =>
      r.date === '2026-10-06' ? { ...r, bleeding: { flow: 'spotting', classification: 'menstrual' } } : r,
    );
    const correctedView = deriveCycleView(corrected, { today: parseLocalDate('2026-10-08') });
    expect(correctedView.eligibleStarts).toHaveLength(4);
    expect(correctedView.cycleDay).toBe(3); // from 2026-10-06
  });

  it('check 4 — an explicitly classified menstrual start establishes an eligible anchor', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-21') });
    expect(view.eligibleStarts).toEqual(['2026-09-20']);
    expect(view.cycleDay).toBe(2);
  });

  it('check 5 — a partial menstrual observation is retained but is not a complete period', () => {
    const records = [menstrual('2026-09-20'), menstrual('2026-09-21')];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-21') });
    expect(view.episodes).toHaveLength(1);
    expect(view.completedPeriods).toEqual([]);
    expect(view.eligibleStarts).toEqual([]);
  });

  it('check 6 — missing dates never create synthetic observations or cycle starts', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-23'), // the gap day 2026-09-22 does not exist
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-23') });
    expect(view.episodes).toHaveLength(2);
    expect(view.eligibleStarts).toEqual([]);
    expect(view.cycleDay).toBeNull();
  });

  it('check 7 — invalid classification values and malformed records are rejected without coercion', () => {
    for (const bad of [
      { date: '2026-10-05', bleeding: { classification: 'sp' } },
      { date: '2026-10-05', bleeding: { classification: true } },
      { date: '2026-10-05', bleeding: { flow: 'moderate', classification: 'unclassified' } },
      { date: '2026-10-05', menstrual: true },
    ]) {
      const result = validateDayRecord(bad, { today: parseLocalDate('2026-12-01') });
      expect(result.ok).toBe(false);
    }
  });

  it('check 8 — correcting or removing an eligible observation changes derived calculations', () => {
    const base: readonly DayRecord[] = [
      menstrual('2026-07-15', { menstrualStart: true }),
      menstrual('2026-08-12', { menstrualStart: true }),
      menstrual('2026-09-09', { menstrualStart: true }),
      menstrual('2026-10-06', { menstrualStart: true }),
    ];
    const original = deriveCycleView(base, { today: parseLocalDate('2026-11-03') });
    expect(original.intervals).toEqual([28, 28, 27]);
    if (original.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([original.estimate.windowStart, original.estimate.windowEnd]).toEqual(['2026-11-02', '2026-11-03']);
    // Reclassifying the most recent start removes it from the calculation.
    const demoted = base.map((r): DayRecord =>
      r.date === '2026-10-06' ? { ...r, bleeding: { flow: 'medium', classification: 'non-menstrual' } } : r,
    );
    const demotedView = deriveCycleView(demoted, { today: parseLocalDate('2026-11-03') });
    expect(demotedView.eligibleStarts).toHaveLength(3);
    expect(demotedView.estimate.status).toBe('insufficient-history');
    expect(demotedView.conflictedBoundaryAssertions).toEqual(['2026-10-06']);
    // Deleting the day (a user edit) likewise recomputes.
    const deleted = base.filter((r) => r.date !== '2026-10-06');
    const deletedView = deriveCycleView(deleted, { today: parseLocalDate('2026-11-03') });
    expect(deletedView.eligibleStarts).toHaveLength(3);
    expect(deletedView.estimate.status).toBe('insufficient-history');
  });
});

describe('the twelve DOMAIN-MODEL §7 scenarios (scenario 10: duplicate rejection)', () => {
  it('scenario 10 — a duplicate create is rejected with the date named; nothing is written', () => {
    const existing: readonly DayRecord[] = [menstrual('2026-11-02')];
    const result = createRecord(existing, menstrual('2026-11-02'), { today: parseLocalDate('2026-11-02') });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('DUPLICATE_DATE');
      expect(result.error.message).toContain('2026-11-02');
    }
    expect(existing).toHaveLength(1);
  });

  it('scenario 11/12 — invalid calendar dates and future dates are rejected before storage', () => {
    for (const [date, code] of [
      ['2026-02-30', 'DATE_CALENDAR'],
      ['2027-02-29', 'DATE_CALENDAR'],
      ['2026-12-02', 'DATE_FUTURE'],
    ] as const) {
      const result = validateDayRecord({ date, bleeding: { classification: 'unclassified' } }, { today: parseLocalDate('2026-12-01') });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(code);
    }
  });
});
