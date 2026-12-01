import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import { deriveCycleView } from '../../src/domain/cycle';
import {
  emptyInteractionState,
  endQuestionDue,
  markPresented,
  questionAtEvent,
  recordAnswer,
  remapStartEdit,
  startQuestionDue,
  withConflicts,
} from '../../src/domain/questions';
import { deriveReminders } from '../../src/domain/reminders';
import { applyEndConfirmation, applyRecoveredStart, applyStartConfirmation } from '../../src/domain/answers';
import { createRecord, validateDayRecord } from '../../src/domain/validation';
import type { DayRecord } from '../../src/domain/types';

// The twenty-four boundary-confirmation examples of
// docs/LIFECYCLE-EXAMPLES.md §4 and the eight interaction situations of
// docs/REMINDER-SPEC.md §5, re-verified against the production TypeScript
// implementation. Every expected value is independently authored from the
// accepted specification document.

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

const TODAY = parseLocalDate('2026-12-01');

describe('BC-01 — the start question answered "Yes, it started today"', () => {
  const stored = [menstrual('2026-09-21'), menstrual('2026-09-22'), menstrual('2026-09-23')];

  it('creates exactly one exact start assertion; the derived state is the LC-03 open period', () => {
    const answered = applyStartConfirmation(stored, parseLocalDate('2026-09-21'));
    expect(answered.ok).toBe(true);
    if (!answered.ok) throw new Error('unreachable');
    const view = deriveCycleView(answered.value, { today: parseLocalDate('2026-09-23') });
    expect(view.cycleDay).toBe(3);
    expect(view.openPeriods).toEqual(['2026-09-21']);
    // The question is suppressed at the 09-22 and 09-23 entries.
    const state = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-21'), 'start', {
      state: 'answered-terminal',
    });
    expect(startQuestionDue(answered.value, parseLocalDate('2026-09-22'), state).due).toBe(false);
    expect(startQuestionDue(answered.value, parseLocalDate('2026-09-23'), state).due).toBe(false);
  });

  it('the end question is not yet eligible on 09-22 or 09-23 (P1: start + 3)', () => {
    const answered = applyStartConfirmation(stored, parseLocalDate('2026-09-21'));
    if (!answered.ok) throw new Error('unreachable');
    expect(endQuestionDue(answered.value, parseLocalDate('2026-09-22'), emptyInteractionState()).reason).toBe(
      'premature-p1',
    );
    expect(endQuestionDue(answered.value, parseLocalDate('2026-09-23'), emptyInteractionState()).reason).toBe(
      'premature-p1',
    );
    // The calendar backstop check-in would open 2026-09-28.
    expect(deriveReminders(answered.value, parseLocalDate('2026-09-28')).map((r) => r.key)).toEqual([
      'open:2026-09-21',
    ]);
  });
});

describe('BC-02 — "No, it started earlier" with an exact recovered date', () => {
  const event: readonly DayRecord[] = [
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
  ];

  it('creates the pending assertion first, then LC-16 derivations once the days are recorded', () => {
    const recovered = applyRecoveredStart(event, parseLocalDate('2026-09-14'), 'exact', parseLocalDate('2026-09-21'));
    expect(recovered.ok).toBe(true);
    if (!recovered.ok) throw new Error('unreachable');
    expect(recovered.value.outcome.resolvesTo).toBe('earlier-date');
    // The final record set is exactly LC-16's.
    const final: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-14', { menstrualStart: true }),
      menstrual('2026-09-15'),
      menstrual('2026-09-16'),
      ...event,
    ];
    const view = deriveCycleView(final, { today: parseLocalDate('2026-10-01') });
    expect(view.intervals).toEqual([28, 28, 28, 21]);
    expect(view.cycleDay).toBe(18);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-10-05',
      '2026-10-10',
      '2026-10-12',
    ]);
  });

  it('the end-question pacing is measured from the recovered start', () => {
    const final: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-14', { menstrualStart: true }),
      menstrual('2026-09-15'),
      menstrual('2026-09-16'),
    ];
    const state = emptyInteractionState();
    expect(endQuestionDue(final, parseLocalDate('2026-09-16'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(final, parseLocalDate('2026-09-17'), state).due).toBe(true);
  });
});

describe('BC-03 — "No, it started earlier" with an approximate date', () => {
  const records: readonly DayRecord[] = [
    ...BASE,
    menstrual('2026-09-14', { menstrualStartApprox: true }),
    menstrual('2026-09-15'),
    menstrual('2026-09-16'),
  ];

  it('the approximate start is never collected; no numeric value uses it', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-01') });
    expect(view.eligibleStarts).toEqual(['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24']);
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.approximateStarts).toEqual(['2026-09-14']);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
  });

  it('end-question pacing follows the approximate start as the stated boundary; the catch-up is end-only', () => {
    const state = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-14'), 'recovery', {
      state: 'answered-terminal',
    });
    expect(endQuestionDue(records, parseLocalDate('2026-09-16'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(records, parseLocalDate('2026-09-17'), state).due).toBe(true);
    // The state-A catch-up (window 2026-09-20 … 09-23) concerns the end only.
    expect(deriveReminders(records, parseLocalDate('2026-09-20'), new Set(), state)).toEqual([
      {
        type: 'incomplete-observation',
        key: 'incomplete:2026-09-14:2026-09-16',
        dueFrom: '2026-09-20',
        windowEnd: '2026-09-23',
        question: 'ended-only',
      },
    ]);
  });
});

describe('BC-04 — "No, it started earlier" then "I don\'t remember"', () => {
  const records = [menstrual('2026-09-21'), menstrual('2026-09-22'), menstrual('2026-09-23')];

  it('nothing is created; the recovery question is permanently suppressed', () => {
    const state = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-21'), 'recovery', {
      state: 'answered-unknown',
    });
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-23') });
    expect(view.eligibleStarts).toEqual([]);
    expect(view.lifecycle.map((o) => o.state)).toEqual(['no-boundaries']);
    expect(records.every((r) => r.menstrualStart === undefined)).toBe(true);
    // The catch-up asks only about the end.
    expect(deriveReminders(records, parseLocalDate('2026-09-27'), new Set(), state)).toEqual([
      {
        type: 'incomplete-observation',
        key: 'incomplete:2026-09-21:2026-09-23',
        dueFrom: '2026-09-27',
        windowEnd: '2026-09-30',
        question: 'ended-only',
      },
    ]);
  });
});

describe('BC-05 — "I\'m not sure" at the event; exactly one later retry', () => {
  it('the retry appears at the next eligible event, then the question is suppressed', () => {
    const records = [menstrual('2026-09-21'), menstrual('2026-09-22'), menstrual('2026-09-23')];
    let state = markPresented(emptyInteractionState(), parseLocalDate('2026-09-21'), 'start', parseLocalDate('2026-09-21'));
    state = recordAnswer(state, parseLocalDate('2026-09-21'), 'start', { state: 'asked-pending' });
    expect(startQuestionDue(records, parseLocalDate('2026-09-22'), state).due).toBe(true);
    state = markPresented(state, parseLocalDate('2026-09-21'), 'start', parseLocalDate('2026-09-22'));
    expect(startQuestionDue(records, parseLocalDate('2026-09-23'), state).due).toBe(false);
    // The records were never touched and the state-A catch-up is unaffected.
    expect(records.every((r) => r.menstrualStart === undefined)).toBe(true);
    expect(deriveReminders(records, parseLocalDate('2026-09-27'))).toHaveLength(1);
  });
});

describe('BC-06 — a continuation day of a known-open period is not asked', () => {
  it('the 09-23 event presents no start question; a two-day gap re-arms it', () => {
    const continuing = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    expect(startQuestionDue(continuing, parseLocalDate('2026-09-23'), emptyInteractionState()).reason).toBe(
      'day-continues-a-known-open-period',
    );
    const gapped = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-24'),
    ];
    expect(startQuestionDue(gapped, parseLocalDate('2026-09-24'), emptyInteractionState()).due).toBe(true);
  });
});

describe('BC-07 — a date already carrying a start assertion never re-asks', () => {
  it('an edit of the same record changes no derivation; a second create is rejected DUPLICATE_DATE', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true, journal: { notes: 'adding a symptom is an edit' } }),
      menstrual('2026-09-21'),
    ];
    expect(startQuestionDue(records, parseLocalDate('2026-09-20'), emptyInteractionState()).reason).toBe(
      'date-already-carries-a-start-assertion',
    );
    const duplicate = createRecord(
      records,
      { date: '2026-09-20', bleeding: { classification: 'menstrual' } },
      { today: TODAY },
    );
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.error.code).toBe('DUPLICATE_DATE');
  });
});

describe('BC-08 — the three-day initial threshold (P1)', () => {
  const records: readonly DayRecord[] = [
    menstrual('2026-09-20', { menstrualStart: true }),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
    menstrual('2026-09-24'),
  ];

  it('a single date comparison decides eligibility per event', () => {
    const state = emptyInteractionState();
    expect(endQuestionDue(records, parseLocalDate('2026-09-21'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(records, parseLocalDate('2026-09-22'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(records, parseLocalDate('2026-09-23'), state).due).toBe(true);
    expect(endQuestionDue(records, parseLocalDate('2026-09-24'), state).due).toBe(true);
  });
});

describe('BC-09 — the end question answered "Yes, today is the last day"', () => {
  it('creates the exact end assertion; the completed period is never asked again', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24'),
    ];
    const answered = applyEndConfirmation(records, parseLocalDate('2026-09-24'));
    expect(answered.ok).toBe(true);
    if (!answered.ok) throw new Error('unreachable');
    const view = deriveCycleView(answered.value, { today: parseLocalDate('2026-09-24') });
    expect(view.completedPeriods).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-24', durationDays: 5 },
    ]);
    expect(view.cycleDay).toBe(5);
    expect(view.openPeriods).toEqual([]);
    const state = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-20'), 'end', {
      state: 'answered-terminal',
    });
    expect(endQuestionDue(answered.value, parseLocalDate('2026-09-25'), state).reason).toBe(
      'no-relevant-open-period-or-episode',
    );
    expect(deriveReminders(answered.value, parseLocalDate('2026-10-01'))).toEqual([]);
  });
});

describe('BC-10 and BC-11 — non-terminal end answers', () => {
  const records: readonly DayRecord[] = [
    menstrual('2026-09-20', { menstrualStart: true }),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
    menstrual('2026-09-24'),
    menstrual('2026-09-25'),
  ];

  it('BC-10: "No, my period is continuing" creates no assertion and defers by two days', () => {
    const continuing = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-20'), 'end', {
      state: 'answered-continuing',
      date: parseLocalDate('2026-09-24'),
    });
    expect(records.every((r) => r.menstrualEnd === undefined)).toBe(true);
    expect(endQuestionDue(records, parseLocalDate('2026-09-25'), continuing).reason).toBe('spacing-p2');
    expect(endQuestionDue(records, parseLocalDate('2026-09-26'), continuing).due).toBe(true);
  });

  it('BC-11: "I\'m not sure" is a distinct state with the same pacing', () => {
    const unsure = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-20'), 'end', {
      state: 'answered-unsure',
      date: parseLocalDate('2026-09-24'),
    });
    expect(unsure.answers['2026-09-20:end']?.state).toBe('answered-unsure');
    expect(endQuestionDue(records, parseLocalDate('2026-09-25'), unsure).reason).toBe('spacing-p2');
    expect(endQuestionDue(records, parseLocalDate('2026-09-26'), unsure).due).toBe(true);
  });
});

describe('BC-12 — the three-presentation cap (P3)', () => {
  it('the record stays open and the start remains a valid anchor', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      ...['21', '22', '23', '24', '25', '26', '27', '28', '29', '30'].map((day) => menstrual(`2026-09-${day}`)),
      menstrual('2026-10-01'),
    ];
    let state = emptyInteractionState();
    for (const day of ['2026-09-23', '2026-09-25', '2026-09-27']) {
      state = markPresented(state, parseLocalDate('2026-09-20'), 'end', parseLocalDate(day));
    }
    expect(endQuestionDue(records, parseLocalDate('2026-09-29'), state).reason).toBe('cap-p3');
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-29') });
    expect(view.openPeriods).toEqual(['2026-09-20']);
    expect(view.cycleDay).toBe(10);
    // The backstop is likewise suppressed once the cap is reached.
    expect(deriveReminders(records, parseLocalDate('2026-10-01'), new Set(), state)).toEqual([]);
  });
});

describe('BC-13 — unknown-start pacing', () => {
  it("measured from the episode's first recorded day; a single-day observation is excluded", () => {
    const state = emptyInteractionState();
    const case1 = [menstrual('2026-09-20'), menstrual('2026-09-21'), menstrual('2026-09-22')];
    expect(endQuestionDue(case1, parseLocalDate('2026-09-20'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(case1, parseLocalDate('2026-09-21'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(case1, parseLocalDate('2026-09-22'), state).reason).toBe('premature-p1');
    const case1Extended = [...case1, menstrual('2026-09-23')];
    expect(endQuestionDue(case1Extended, parseLocalDate('2026-09-23'), state).due).toBe(true);
    const case2 = [menstrual('2026-10-05')];
    expect(endQuestionDue(case2, parseLocalDate('2026-10-05'), state).reason).toBe(
      'no-relevant-open-period-or-episode',
    );
    expect(deriveReminders(case2, parseLocalDate('2026-10-09')).map((r) => r.type)).toEqual(['incomplete-observation']);
  });
});

describe('BC-14 — an end-only record receives the recovery question, never the end question', () => {
  const records = [
    menstrual('2026-10-05'),
    menstrual('2026-10-06', { menstrualEnd: true }),
  ];

  it('the end question is ineligible by construction; the recovery window is 2026-10-10 … 10-13', () => {
    expect(endQuestionDue(records, parseLocalDate('2026-10-06'), emptyInteractionState()).reason).toBe(
      'no-relevant-open-period-or-episode',
    );
    expect(deriveReminders(records, parseLocalDate('2026-10-10'))).toEqual([
      {
        type: 'end-only',
        key: 'end-only:2026-10-05:2026-10-06',
        dueFrom: '2026-10-10',
        question: 'when-did-it-begin',
      },
    ]);
  });
});

describe('BC-15 — an approximate boundary promoted to exact (Example P)', () => {
  it('step 1: approximate — retained, displayed, never numeric; step 2: promotion recomputes', () => {
    const approximate: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-14', { menstrualStartApprox: true }),
      menstrual('2026-09-15'),
      menstrual('2026-09-16'),
    ];
    const view1 = deriveCycleView(approximate, { today: parseLocalDate('2026-10-01') });
    expect(view1.intervals).toEqual([28, 28, 28]);
    if (view1.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view1.estimate.windowStart, view1.estimate.centreDate, view1.estimate.windowEnd]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
    // The downgrade direction is refused at the input boundary.
    const downgraded = validateDayRecord(
      { date: '2026-09-14', menstrualStart: true, menstrualStartApprox: true },
      { today: TODAY },
    );
    expect(downgraded.ok).toBe(false);
    // The explicit promotion.
    const exact = approximate.map((r) =>
      r.date === '2026-09-14'
        ? { ...r, menstrualStart: true as const, menstrualStartApprox: undefined }
        : r,
    );
    const view2 = deriveCycleView(exact, { today: parseLocalDate('2026-10-01') });
    expect(view2.intervals).toEqual([28, 28, 28, 21]);
    if (view2.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view2.estimate.centreDays).toBe(26);
    expect([view2.estimate.windowStart, view2.estimate.centreDate, view2.estimate.windowEnd]).toEqual([
      '2026-10-05',
      '2026-10-10',
      '2026-10-12',
    ]);
  });
});

describe('BC-16 — exact and approximate assertions never coexist for one boundary', () => {
  it('BOUNDARY_PRECISION_CONFLICT for both boundaries; different boundaries coexist; the flag must be true', () => {
    expect(
      validateDayRecord({ date: '2026-11-02', menstrualStart: true, menstrualStartApprox: true }, { today: TODAY }).ok,
    ).toBe(false);
    expect(
      validateDayRecord({ date: '2026-11-02', menstrualEnd: true, menstrualEndApprox: true }, { today: TODAY }).ok,
    ).toBe(false);
    expect(
      validateDayRecord({ date: '2026-11-02', menstrualStartApprox: true, menstrualEnd: true }, { today: TODAY }).ok,
    ).toBe(true);
    expect(validateDayRecord({ date: '2026-11-02', menstrualStartApprox: 'yes' }, { today: TODAY }).ok).toBe(false);
  });
});

describe('BC-17 — recovery-date validation', () => {
  const event = [menstrual('2026-09-21')];

  it('a later date is rejected; the same date resolves to started-today; an earlier date is accepted', () => {
    const later = applyRecoveredStart(event, parseLocalDate('2026-09-23'), 'exact', parseLocalDate('2026-09-21'));
    expect(later.ok).toBe(false);
    if (!later.ok) expect(later.error.code).toBe('START_AFTER_OBSERVATION');
    const same = applyRecoveredStart(event, parseLocalDate('2026-09-21'), 'exact', parseLocalDate('2026-09-21'));
    expect(same.ok).toBe(true);
    if (same.ok) {
      expect(same.value.outcome.resolvesTo).toBe('started-today');
      expect(same.value.records.find((r) => r.date === '2026-09-21')?.menstrualStart).toBe(true);
    }
    const earlier = applyRecoveredStart(event, parseLocalDate('2026-09-14'), 'exact', parseLocalDate('2026-09-21'));
    expect(earlier.ok).toBe(true);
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

  it('step 1 is LC-10 with the September period left open', () => {
    const view = deriveCycleView(step1, { today: parseLocalDate('2026-10-22') });
    expect(view.openPeriods).toEqual(['2026-09-21']);
    expect(view.completedPeriods.map((p) => p.durationDays)).toEqual([4, 4, 3, 4, 4]);
  });

  it('step 2: both periods are flagged and excluded; the conflict prompt takes precedence (P4)', () => {
    const step2 = step1.map((r) => (r.date === '2026-10-20' ? { ...r, menstrualEnd: true as const } : r));
    const view = deriveCycleView(step2, { today: parseLocalDate('2026-10-24') });
    expect(view.completedPeriods.slice(-2)).toEqual([
      { provenance: 'derived', start: '2026-09-21', end: '2026-10-22', durationDays: 32 },
      { provenance: 'derived', start: '2026-10-19', end: '2026-10-20', durationDays: 2 },
    ]);
    expect(view.conflicts.conflictedStarts).toEqual(['2026-09-21', '2026-10-19']);
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.durationStatistics.periodCount).toBe(4);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
    const state = withConflicts(emptyInteractionState(), {
      starts: [parseLocalDate('2026-09-21'), parseLocalDate('2026-10-19')],
    });
    expect(endQuestionDue(step2, parseLocalDate('2026-10-24'), state).reason).toBe(
      'no-relevant-open-period-or-episode',
    );
    expect(questionAtEvent(step2, parseLocalDate('2026-10-24'), state).type).toBe('conflict-resolution');
  });
});

describe('BC-19 — a recovered historical start strictly inside a completed period', () => {
  const before: readonly DayRecord[] = [
    ...BASE,
    menstrual('2026-09-21', { menstrualStart: true }),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
    menstrual('2026-09-24', { menstrualEnd: true }),
  ];
  const after = before.map((r) => (r.date === '2026-09-23' ? { ...r, menstrualStart: true as const } : r));

  it('the unresolved derivation preserves the original pairing and the cycle-day anchor', () => {
    const view = deriveCycleView(after, {
      today: parseLocalDate('2026-09-25'),
      recoveredStarts: [parseLocalDate('2026-09-23')],
    });
    expect(view.completedPeriods.slice(-1)).toEqual([
      { provenance: 'derived', start: '2026-09-21', end: '2026-09-24', durationDays: 4 },
    ]);
    expect(view.openPeriods).toEqual([]);
    expect(view.cycleDay).toBe(5); // anchored at 2026-09-21, not day 3 from 09-23
    expect(view.conflicts.conflictedStarts).toEqual(['2026-09-21', '2026-09-23']);
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.durationStatistics.periodCount).toBe(4);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.anchor).toBe('2026-08-24');
  });

  it('both assertions are retained; no routine resolves the conflict as a side effect', () => {
    expect(after.find((r) => r.date === '2026-09-23')?.menstrualStart).toBe(true);
    expect(after.find((r) => r.date === '2026-09-21')?.menstrualStart).toBe(true);
    deriveCycleView(after, { today: parseLocalDate('2026-09-25'), recoveredStarts: [parseLocalDate('2026-09-23')] });
    expect(after.find((r) => r.date === '2026-09-23')?.menstrualStart).toBe(true);
  });

  it('the explicit resolution (remove the assertion) recomputes everything from the resolved records', () => {
    const resolved = after.map((r) => {
      if (r.date !== '2026-09-23') return r;
      const { menstrualStart: _resolved, ...rest } = r;
      return rest as DayRecord;
    });
    const view = deriveCycleView(resolved, { today: parseLocalDate('2026-10-05') });
    expect(view.conflicts.conflictedStarts).toEqual([]);
    expect(view.completedPeriods.map((p) => p.durationDays)).toEqual([4, 4, 3, 4, 4]);
    expect(view.intervals).toEqual([28, 28, 28, 28]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view.estimate.method, view.estimate.anchor]).toEqual(['mean-and-min-max', '2026-09-21']);
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-10-19',
      '2026-10-19',
      '2026-10-19',
    ]);
    expect(questionAtEvent(resolved, parseLocalDate('2026-10-05'), emptyInteractionState()).type).toBe('none');
  });
});

describe('BC-20 — a new confirmed start while a previous period remains open', () => {
  const records: readonly DayRecord[] = [
    ...BASE,
    menstrual('2026-09-21', { menstrualStart: true }),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
    menstrual('2026-10-19', { menstrualStart: true }),
    menstrual('2026-10-20'),
  ];

  it('the earlier period is never auto-closed; LC-09 derivations hold', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-21') });
    expect(view.openPeriods).toEqual(['2026-09-21', '2026-10-19']);
    expect(view.intervals).toEqual([28, 28, 28, 28, 28]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-11-16',
      '2026-11-16',
      '2026-11-16',
    ]);
    // The resolution prompt is presented exactly once at the new start's event.
    const event = questionAtEvent(records, parseLocalDate('2026-10-19'), emptyInteractionState());
    expect(event).toEqual({
      type: 'open-period-resolution',
      priority: 1,
      openStart: '2026-09-21',
      newStart: '2026-10-19',
    });
  });
});

describe('BC-21 — an ambiguous end association is retained, flagged and held', () => {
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

  it("the held end completes nothing; both starts still anchor; the estimate is LC-09's", () => {
    const view = deriveCycleView(records, {
      today: parseLocalDate('2026-11-16'),
      heldEnds: [parseLocalDate('2026-10-22')],
    });
    expect(view.conflicts.heldEnds).toEqual(['2026-10-22']);
    expect(view.completedPeriods.map((p) => p.durationDays)).toEqual([4, 4, 3, 4]);
    expect(view.openPeriods).toEqual(['2026-09-21', '2026-10-19']);
    expect(view.intervals).toEqual([28, 28, 28, 28, 28]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-11-16',
      '2026-11-16',
      '2026-11-16',
    ]);
  });
});

describe('BC-22 — an end-only observation over six historical full cycles (Example O)', () => {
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
  const records: readonly DayRecord[] = [
    ...BASE6,
    menstrual('2026-09-18'),
    menstrual('2026-09-19'),
    menstrual('2026-09-20', { menstrualEnd: true }),
  ];

  it('the estimate is bit-identical to the one before the end-only observation', () => {
    const before = deriveCycleView(BASE6, { today: parseLocalDate('2026-09-20') });
    const after = deriveCycleView(records, { today: parseLocalDate('2026-09-20') });
    expect(after.estimate).toEqual(before.estimate);
    expect(after.intervals).toEqual([28, 28, 28, 28, 28]);
    expect(after.completedPeriods.map((p) => p.durationDays)).toEqual([4, 4, 4, 4, 3, 4]);
    expect(after.cycleDay).toBe(28);
    if (after.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(after.estimate.basedOn).toBe(5);
    expect([after.estimate.windowStart, after.estimate.centreDate, after.estimate.windowEnd]).toEqual([
      '2026-09-21',
      '2026-09-21',
      '2026-09-21',
    ]);
    // The recovery question window is 2026-09-24 … 09-27.
    expect(deriveReminders(records, parseLocalDate('2026-09-24'))).toEqual([
      {
        type: 'end-only',
        key: 'end-only:2026-09-18:2026-09-20',
        dueFrom: '2026-09-24',
        question: 'when-did-it-begin',
      },
    ]);
  });
});

describe('BC-23 — notification independence', () => {
  it('identical derivations with no permission input anywhere (BC-09 record set)', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24', { menstrualEnd: true }),
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-24') });
    expect(view.completedPeriods).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-24', durationDays: 5 },
    ]);
    // The derivation functions accept no permission parameter; the answer
    // recording is identical in-app.
    const state = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-20'), 'end', {
      state: 'answered-terminal',
      date: parseLocalDate('2026-09-24'),
    });
    expect(state.answers['2026-09-20:end']?.state).toBe('answered-terminal');
  });
});

describe('BC-24 — reopening after missed events; an edit re-arms pacing and preserves the cap', () => {
  it('the due check-in is presented once; the corrected start begins a new epoch', () => {
    const step1: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ];
    const view1 = deriveCycleView(step1, { today: parseLocalDate('2026-10-05') });
    expect(view1.cycleDay).toBe(16);
    expect(deriveReminders(step1, parseLocalDate('2026-10-05'))).toEqual([
      { type: 'open-period', key: 'open:2026-09-20', dueFrom: '2026-09-27', question: 'has-the-bleeding-ended' },
    ]);
    // The correction 2026-09-20 → 2026-09-19 re-arms pacing, preserves the cap.
    let state = markPresented(emptyInteractionState(), parseLocalDate('2026-09-20'), 'end', parseLocalDate('2026-09-23'));
    state = remapStartEdit(state, parseLocalDate('2026-09-20'), parseLocalDate('2026-09-19'));
    const step3: readonly DayRecord[] = [
      menstrual('2026-09-19', { menstrualStart: true }),
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ];
    const view3 = deriveCycleView(step3, { today: parseLocalDate('2026-10-05') });
    expect(view3.cycleDay).toBe(17);
    expect(view3.openPeriods).toEqual(['2026-09-19']);
    expect(view3.estimate.status).toBe('insufficient-history');
    // One presentation was made; at most two remain (lifetime cap preserved).
    const renewed = endQuestionDue(
      [...step3, menstrual('2026-09-25')],
      parseLocalDate('2026-09-25'),
      state,
    );
    expect(renewed.due).toBe(true);
  });
});

describe('The eight interaction situations (REMINDER-SPEC §5)', () => {
  it('1 — no boundary information: the start question is eligible once, plus one retry', () => {
    const s1 = [menstrual('2026-09-21'), menstrual('2026-09-22')];
    const i1a = emptyInteractionState();
    expect(startQuestionDue(s1, parseLocalDate('2026-09-21'), i1a).due).toBe(true);
    expect(startQuestionDue(s1, parseLocalDate('2026-09-22'), i1a).due).toBe(true);
    const i1b = {
      ...emptyInteractionState(),
      presentations: {
        '2026-09-21:start': { lifetime: 2, perEpoch: 2, epoch: 1, last: parseLocalDate('2026-09-22') },
      },
    };
    expect(startQuestionDue(s1, parseLocalDate('2026-09-22'), i1b).due).toBe(false);
  });

  it('2 — start confirmed, end unknown: the end question runs its full lifecycle', () => {
    const s2 = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ];
    const i2 = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-20'), 'start', {
      state: 'answered-terminal',
    });
    expect(startQuestionDue(s2, parseLocalDate('2026-09-22'), i2).due).toBe(false);
    expect(endQuestionDue(s2, parseLocalDate('2026-09-22'), i2).due).toBe(false);
    expect(endQuestionDue(s2, parseLocalDate('2026-09-23'), i2).due).toBe(true);
  });

  it('3 — end confirmed, start unknown: the recovery question, suppressed after "I don\'t remember"', () => {
    const s3 = [menstrual('2026-10-05'), menstrual('2026-10-06', { menstrualEnd: true })];
    const i3a = emptyInteractionState();
    const i3b = recordAnswer(emptyInteractionState(), parseLocalDate('2026-10-05'), 'recovery', {
      state: 'answered-unknown',
    });
    expect(endQuestionDue(s3, parseLocalDate('2026-10-06'), i3a).due).toBe(false);
    expect(deriveReminders(s3, parseLocalDate('2026-10-10'), new Set(), i3a).map((m) => m.type)).toEqual(['end-only']);
    expect(deriveReminders(s3, parseLocalDate('2026-10-10'), new Set(), i3b)).toEqual([]);
  });

  it('4 — the user explicitly said the period is continuing: deferred to ≥ answer + 2', () => {
    const s4 = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-24'),
    ];
    const i4 = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-20'), 'end', {
      state: 'answered-continuing',
      date: parseLocalDate('2026-09-24'),
    });
    expect(endQuestionDue(s4, parseLocalDate('2026-09-25'), i4).due).toBe(false);
    expect(endQuestionDue(s4, parseLocalDate('2026-09-26'), i4).due).toBe(true);
  });

  it('5 — the user does not remember a missing boundary: that question only is suppressed', () => {
    const i5 = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-20'), 'recovery', {
      state: 'answered-unknown',
    });
    const s5 = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    expect(startQuestionDue(s5, parseLocalDate('2026-09-23'), i5).due).toBe(false);
    expect(endQuestionDue(s5, parseLocalDate('2026-09-23'), i5).due).toBe(true);
  });

  it('6 — an approximate historical boundary: the question is closed and the value never numeric', () => {
    const s6: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-14', { menstrualStartApprox: true }),
    ];
    const view = deriveCycleView(s6, { today: parseLocalDate('2026-10-01') });
    expect(view.approximateStarts).toEqual(['2026-09-14']);
    expect(view.eligibleStarts).toHaveLength(4);
  });

  it('7 — period completed: no questions for that period', () => {
    const s7 = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22', { menstrualEnd: true }),
    ];
    let i7 = recordAnswer(emptyInteractionState(), parseLocalDate('2026-09-20'), 'start', {
      state: 'answered-terminal',
    });
    i7 = recordAnswer(i7, parseLocalDate('2026-09-20'), 'end', { state: 'answered-terminal' });
    expect(startQuestionDue(s7, parseLocalDate('2026-09-21'), i7).due).toBe(false);
    expect(endQuestionDue(s7, parseLocalDate('2026-09-24'), i7).due).toBe(false);
    expect(deriveReminders(s7, parseLocalDate('2026-10-01'), new Set(), i7)).toEqual([]);
  });

  it('8 — conflicting boundary information: the conflict-resolution prompt takes precedence', () => {
    const s8: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-10-19', { menstrualStart: true }),
    ];
    const i8 = withConflicts(emptyInteractionState(), {
      starts: [parseLocalDate('2026-09-21'), parseLocalDate('2026-10-19')],
    });
    expect(endQuestionDue(s8, parseLocalDate('2026-10-20'), i8).reason).toBe('conflict-open');
    expect(questionAtEvent(s8, parseLocalDate('2026-10-20'), i8).type).toBe('conflict-resolution');
  });
});
