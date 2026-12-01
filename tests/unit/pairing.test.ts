import { describe, expect, it } from 'vitest';
import { type LocalDate, parseLocalDate } from '../../src/domain/localDate';
import type { CompletedPeriod } from '../../src/domain/pairing';
import type { DayRecord } from '../../src/domain/types';
import {
  completedPeriods,
  continuesOpenPeriod,
  cycleDay,
  detectRecoveredStartConflict,
  durationsExcludingStarts,
  eligibleEnds,
  eligibleStarts,
  endPairingTarget,
  intervalsExcludingStarts,
  openPeriods,
  overlappingCompletedPeriods,
  pairingWithoutEnds,
  pairingWithoutStarts,
} from '../../src/domain/pairing';

// Independently authored expectations, transcribed from
// docs/DOMAIN-MODEL.md §4.2–§4.5, docs/VALIDATION-SPEC.md §6 and the
// lifecycle examples LC-03, LC-04, LC-05..LC-11, LC-20 and the
// boundary-confirmation examples BC-18, BC-19, BC-21 of
// docs/LIFECYCLE-EXAMPLES.md, plus the shared baselines BASE and BASE6.

function menstrual(date: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date, bleeding: { classification: 'menstrual' }, ...extra };
}

function dates(...iso: string[]): LocalDate[] {
  return iso.map(parseLocalDate);
}

/** BASE — the shared four-period baseline of LIFECYCLE-EXAMPLES §2. */
const BASE: readonly DayRecord[] = [
  { date: '2026-06-01', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-06-02', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-06-03', bleeding: { flow: 'light', classification: 'menstrual' } },
  { date: '2026-06-04', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  { date: '2026-06-29', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-06-30', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-07-01', bleeding: { flow: 'light', classification: 'menstrual' } },
  { date: '2026-07-02', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  { date: '2026-07-27', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-07-28', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-07-29', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
  { date: '2026-08-24', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  { date: '2026-08-25', bleeding: { flow: 'medium', classification: 'menstrual' } },
  { date: '2026-08-26', bleeding: { flow: 'light', classification: 'menstrual' } },
  { date: '2026-08-27', bleeding: { flow: 'light', classification: 'menstrual' }, menstrualEnd: true },
];

function period(start: string, end: string, durationDays: number): CompletedPeriod {
  return { provenance: 'derived', start: parseLocalDate(start), end: parseLocalDate(end), durationDays };
}

const baseCompleted: readonly CompletedPeriod[] = [
  period('2026-06-01', '2026-06-04', 4),
  period('2026-06-29', '2026-07-02', 4),
  period('2026-07-27', '2026-07-29', 3),
  period('2026-08-24', '2026-08-27', 4),
];

describe('eligible starts and ends — the D-14 association gate', () => {
  it('collects only exact start assertions on menstrual-classified days', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-07-15', { menstrualStart: true }),
      menstrual('2026-08-12', { menstrualStart: true }),
      menstrual('2026-09-09', { menstrualStart: true }),
      { date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true },
      { date: '2026-10-07', bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true },
      menstrual('2026-10-08', { menstrualStartApprox: true }), // approximate — never eligible
      { date: '2026-10-09', journal: { notes: 'no observation here' }, menstrualStart: true },
    ];
    expect(eligibleStarts(records)).toEqual(['2026-07-15', '2026-08-12', '2026-09-09']);
  });

  it('collects only exact end assertions on menstrual-classified days', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-09-22', { menstrualEnd: true }),
      menstrual('2026-09-23', { menstrualEndApprox: true }),
      { date: '2026-10-08', journal: { notes: 'x' }, menstrualEnd: true },
    ];
    expect(eligibleEnds(records)).toEqual(['2026-09-22']);
  });

  it('is order-independent', () => {
    const shuffled = [...BASE].reverse();
    expect(eligibleStarts(shuffled)).toEqual(eligibleStarts(BASE));
    expect(completedPeriods(shuffled)).toEqual(completedPeriods(BASE));
  });
});

describe('periodPairing — the most-recent-unconsumed-start rule (D-15)', () => {
  it('pairs each end with the start it closes in the BASE baseline', () => {
    expect(completedPeriods(BASE)).toEqual(baseCompleted);
    expect(openPeriods(BASE)).toEqual([]);
  });

  it('an end with no unconsumed start completes nothing (LC-02 end-only)', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22', { menstrualEnd: true }),
    ];
    expect(completedPeriods(records)).toEqual([]);
    expect(openPeriods(records)).toEqual([]);
  });

  it('an end closes the most recent open start, never an earlier one (LC-10)', () => {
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
    expect(openPeriods(records)).toEqual(['2026-09-21']); // left open by the most-recent-start rule
    expect(completedPeriods(records)).toEqual([
      ...baseCompleted,
      { provenance: 'derived', start: '2026-10-19', end: '2026-10-22', durationDays: 4 },
    ]);
  });

  it('a single start-and-end pair forms a completed period (LC-04)', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22', { menstrualEnd: true }),
    ];
    expect(completedPeriods(records)).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-22', durationDays: 3 },
    ]);
  });

  it('pairing follows assertions across a missing middle day, not episodes (DOMAIN-MODEL §4.2)', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      // 2026-09-21 unrecorded: the episode breaks, the pairing does not
      menstrual('2026-09-22', { menstrualEnd: true }),
    ];
    expect(completedPeriods(records)).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-22', durationDays: 3 },
    ]);
  });

  it('two open periods coexist and are never auto-closed (LC-09)', () => {
    const records: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20'),
    ];
    expect(openPeriods(records)).toEqual(['2026-09-21', '2026-10-19']);
  });

  it('an end may close a start from an earlier episode when the assertions say so (DOMAIN-MODEL §4.2)', () => {
    const records: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20'),
      menstrual('2026-10-21'),
      menstrual('2026-10-22', { menstrualEnd: true }),
      // A second, later end now pairs with the remaining (earlier) start.
      menstrual('2026-10-23', { menstrualEnd: true }),
    ];
    expect(completedPeriods(records).slice(-2)).toEqual([
      { provenance: 'derived', start: '2026-09-21', end: '2026-10-23', durationDays: 33 },
      { provenance: 'derived', start: '2026-10-19', end: '2026-10-22', durationDays: 4 },
    ]);
    expect(openPeriods(records)).toEqual([]);
  });

  it('endPairingTarget identifies the start an end closes, or null (BC-18 pairing)', () => {
    const step2: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20', { menstrualEnd: true }),
      menstrual('2026-10-21'),
      menstrual('2026-10-22', { menstrualEnd: true }),
    ];
    expect(endPairingTarget(step2, parseLocalDate('2026-10-20'))).toBe('2026-10-19');
    expect(endPairingTarget(step2, parseLocalDate('2026-10-22'))).toBe('2026-09-21');
    expect(endPairingTarget(step2, parseLocalDate('2026-10-24'))).toBeNull();
  });
});

describe('conflict handling — flagged, never silently repaired (D-24)', () => {
  describe('BC-19 — a recovered start strictly inside a completed period', () => {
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

    it('detects the recovered start inside the existing completed period', () => {
      const conflict = detectRecoveredStartConflict(before, parseLocalDate('2026-09-23'));
      expect(conflict).toEqual({
        recoveredStart: '2026-09-23',
        affectedPeriod: { provenance: 'derived', start: '2026-09-21', end: '2026-09-24', durationDays: 4 },
      });
    });

    it('the unresolved view preserves the original pairing — no re-pairing, no spurious open start', () => {
      const held = pairingWithoutStarts(after, dates('2026-09-23'));
      // The end keeps closing the original start…
      expect(endPairingTarget(held, parseLocalDate('2026-09-24'))).toBe('2026-09-21');
      expect(completedPeriods(held).slice(-1)).toEqual([
        { provenance: 'derived', start: '2026-09-21', end: '2026-09-24', durationDays: 4 },
      ]);
      // …never the recovered start, and no start is left open.
      expect(completedPeriods(held).some((period) => period.start === '2026-09-23')).toBe(false);
      expect(openPeriods(held)).toEqual([]);
      // Cycle day 5 on 2026-09-25 from the original start — not day 3.
      expect(cycleDay(held, parseLocalDate('2026-09-25'))).toBe(5);
    });

    it('the stored records are never mutated by the derivation (read-only)', () => {
      const snapshot = JSON.stringify(after);
      pairingWithoutStarts(after, dates('2026-09-23'));
      expect(after.find((record) => record.date === '2026-09-23')?.menstrualStart).toBe(true);
      expect(JSON.stringify(after)).toBe(snapshot);
    });

    it('the flagged pairings are excluded from statistics while unresolved', () => {
      const held = pairingWithoutStarts(after, dates('2026-09-23'));
      const flagged = dates('2026-09-21', '2026-09-23');
      expect(durationsExcludingStarts(held, flagged)).toEqual([4, 4, 3, 4]);
      expect(intervalsExcludingStarts(after, flagged)).toEqual([28, 28, 28]);
    });

    it('the user resolves explicitly: removing the recovered start re-enters the period into statistics', () => {
      const resolved = after.map((record) => {
        if (record.date !== '2026-09-23') return record;
        const { menstrualStart: _resolved, ...rest } = record;
        return rest as DayRecord;
      });
      expect(resolved.find((record) => record.date === '2026-09-23')?.bleeding).toEqual({
        classification: 'menstrual',
      });
      expect(completedPeriods(resolved).map((period) => period.durationDays)).toEqual([4, 4, 3, 4, 4]);
      expect(intervalsExcludingStarts(resolved, [])).toEqual([28, 28, 28, 28]);
    });
  });

  describe('BC-18 — a recovered end that overlaps a later period', () => {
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

    it('deterministic pairing: the recovered end closes the most recent unconsumed start', () => {
      expect(completedPeriods(step2).slice(-2)).toEqual([
        { provenance: 'derived', start: '2026-09-21', end: '2026-10-22', durationDays: 32 },
        { provenance: 'derived', start: '2026-10-19', end: '2026-10-20', durationDays: 2 },
      ]);
    });

    it('the two completed periods overlap and are both flagged', () => {
      expect(overlappingCompletedPeriods(step2)).toEqual([
        [
          { provenance: 'derived', start: '2026-09-21', end: '2026-10-22', durationDays: 32 },
          { provenance: 'derived', start: '2026-10-19', end: '2026-10-20', durationDays: 2 },
        ],
      ]);
    });

    it('both flagged periods are excluded from durations and their intervals from the estimate window', () => {
      const flagged = dates('2026-09-21', '2026-10-19');
      expect(durationsExcludingStarts(step2, flagged)).toEqual([4, 4, 3, 4]);
      expect(intervalsExcludingStarts(step2, flagged)).toEqual([28, 28, 28]);
    });

    it('nothing was silently re-paired or discarded: every record is retained', () => {
      expect(step2).toHaveLength(step1.length);
    });
  });

  describe('BC-21 — an ambiguous end association is held, calculation-inert', () => {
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

    it('the held end completes nothing; both periods stay open; both starts still anchor', () => {
      const held = pairingWithoutEnds(records, dates('2026-10-22'));
      expect(completedPeriods(held)).toEqual(baseCompleted);
      expect(openPeriods(held)).toEqual(['2026-09-21', '2026-10-19']);
      // Intervals are unaffected: the held assertion is an END, and ends
      // never anchor (D-15).
      expect(intervalsExcludingStarts(held, [])).toEqual([28, 28, 28, 28, 28]);
    });

    it('the derivation view never mutates the stored end assertion', () => {
      const held = pairingWithoutEnds(records, dates('2026-10-22'));
      expect(records.find((record) => record.date === '2026-10-22')?.menstrualEnd).toBe(true);
      expect(held.find((record) => record.date === '2026-10-22')?.menstrualEnd).toBeUndefined();
    });
  });
});

describe('cycleDay and continuesOpenPeriod', () => {
  it('counts day 1 inclusive from the most recent eligible start on or before today', () => {
    expect(cycleDay(BASE, parseLocalDate('2026-08-24'))).toBe(1);
    expect(cycleDay(BASE, parseLocalDate('2026-08-31'))).toBe(8);
    expect(cycleDay(BASE, parseLocalDate('2026-09-07'))).toBe(15);
    expect(cycleDay(BASE, parseLocalDate('2026-06-01'))).toBe(1);
  });

  it('is null before any eligible start — no default borrowed (D-03)', () => {
    expect(cycleDay(BASE, parseLocalDate('2026-05-31'))).toBeNull();
    expect(cycleDay([], parseLocalDate('2026-05-31'))).toBeNull();
    const unclassifiedOnly: readonly DayRecord[] = [
      { date: '2026-09-20', bleeding: { classification: 'unclassified' } },
    ];
    expect(cycleDay(unclassifiedOnly, parseLocalDate('2026-09-25'))).toBeNull();
  });

  it('an open period start sets the cycle day exactly like a completed one (LC-03)', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ];
    expect(cycleDay(records, parseLocalDate('2026-09-22'))).toBe(3);
  });

  it('an end-only observation moves no anchor (LC-11: cycle day 45 from 2026-08-24)', () => {
    const records: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-10-05'),
      menstrual('2026-10-06', { menstrualEnd: true }),
    ];
    expect(cycleDay(records, parseLocalDate('2026-10-07'))).toBe(45);
  });

  it('continuesOpenPeriod: within the episode or exactly one day after its last recorded day (BC-06)', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    expect(continuesOpenPeriod(records, parseLocalDate('2026-09-23'))).toBe('2026-09-20');
    expect(continuesOpenPeriod(records, parseLocalDate('2026-09-24'))).toBe('2026-09-20');
    expect(continuesOpenPeriod(records, parseLocalDate('2026-09-25'))).toBeNull(); // two days after
    expect(continuesOpenPeriod(records, parseLocalDate('2026-09-19'))).toBeNull(); // before the start
  });
});
