import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import { applyEndConfirmation, applyRecoveredStart, applyStartConfirmation } from '../../src/domain/answers';
import { deriveReminders, medicationQuestionEligibility } from '../../src/domain/reminders';
import {
  emptyInteractionState,
  markPresented,
  recordAnswer,
} from '../../src/domain/questions';
import { deriveCycleView } from '../../src/domain/cycle';
import type { DayRecord } from '../../src/domain/types';

// Independently authored expectations, transcribed from
// docs/REMINDER-SPEC.md §3–§5 (answers and follow-up windows),
// docs/HEALTH-GUIDANCE.md §2 (medication question) and the lifecycle
// examples LC-01..LC-19 and BC-01/BC-02/BC-04/BC-09/BC-14/BC-18 of
// docs/LIFECYCLE-EXAMPLES.md.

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

describe('applyStartConfirmation — "Yes, it started today" (D-20)', () => {
  it('BC-01: creates exactly one exact start assertion on the recorded date', () => {
    const records = [menstrual('2026-09-21'), menstrual('2026-09-22'), menstrual('2026-09-23')];
    const result = applyStartConfirmation(records, parseLocalDate('2026-09-21'));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('unreachable');
    expect(result.value.find((record) => record.date === '2026-09-21')?.menstrualStart).toBe(true);
    // The other records are untouched and the input is not mutated.
    expect(result.value.find((record) => record.date === '2026-09-22')?.menstrualStart).toBeUndefined();
    expect(records.find((record) => record.date === '2026-09-21')?.menstrualStart).toBeUndefined();
  });

  it('refuses where the qualifying precondition does not hold (never overwrites)', () => {
    expect(applyStartConfirmation([menstrual('2026-09-21')], parseLocalDate('2026-09-22')).ok).toBe(false);
    expect(applyStartConfirmation([menstrual('2026-09-21', { menstrualStart: true })], parseLocalDate('2026-09-21')).ok).toBe(false);
    expect(
      applyStartConfirmation([menstrual('2026-09-21', { menstrualStartApprox: true })], parseLocalDate('2026-09-21')).ok,
    ).toBe(false);
    const unclassified: readonly DayRecord[] = [
      { date: '2026-09-21', bleeding: { classification: 'unclassified' } },
    ];
    expect(applyStartConfirmation(unclassified, parseLocalDate('2026-09-21')).ok).toBe(false);
  });

  it('BC-01: the derived state becomes the open period with cycle day 3 on 2026-09-23', () => {
    const records = [menstrual('2026-09-21'), menstrual('2026-09-22'), menstrual('2026-09-23')];
    const answered = applyStartConfirmation(records, parseLocalDate('2026-09-21'));
    if (!answered.ok) throw new Error('unreachable');
    const view = deriveCycleView(answered.value, { today: parseLocalDate('2026-09-23') });
    expect(view.cycleDay).toBe(3);
    expect(view.openPeriods).toEqual(['2026-09-21']);
  });
});

describe('applyRecoveredStart — "No, it started earlier" + a date (D-20)', () => {
  it('BC-02: an earlier exact date anchors exactly like a direct marking (LC-16 derivations)', () => {
    const event: readonly DayRecord[] = [
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    // The recovery answer was given at the 2026-09-21 event.
    const recovered = applyRecoveredStart(event, parseLocalDate('2026-09-14'), 'exact', parseLocalDate('2026-09-21'));
    expect(recovered.ok).toBe(true);
    if (!recovered.ok) throw new Error('unreachable');
    expect(recovered.value.outcome.resolvesTo).toBe('earlier-date');
    // The 2026-09-14 date carries no observation yet: a pending record exists.
    expect(recovered.value.records.find((record) => record.date === '2026-09-14')).toEqual({
      date: '2026-09-14',
      menstrualStart: true,
    });
    // The user then records 09-14..09-16 as menstrual bleeding (BC-02), over
    // the BASE history.
    const completed: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-14', { menstrualStart: true }),
      menstrual('2026-09-15'),
      menstrual('2026-09-16'),
      ...event,
    ];
    const view = deriveCycleView(completed, { today: parseLocalDate('2026-10-01') });
    expect(view.eligibleStarts).toEqual([
      '2026-06-01',
      '2026-06-29',
      '2026-07-27',
      '2026-08-24',
      '2026-09-14',
    ]);
    expect(view.intervals).toEqual([28, 28, 28, 21]);
    expect(view.cycleDay).toBe(18); // from 2026-09-14
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.centreDays).toBe(26);
    expect([view.estimate.windowStart, view.estimate.windowEnd]).toEqual(['2026-10-05', '2026-10-12']);
  });

  it('BC-17: a later date is rejected START_AFTER_OBSERVATION; the same date resolves to started-today', () => {
    const event = [menstrual('2026-09-21')];
    const later = applyRecoveredStart(event, parseLocalDate('2026-09-23'), 'exact', parseLocalDate('2026-09-21'));
    expect(later.ok).toBe(false);
    if (!later.ok) expect(later.error.code).toBe('START_AFTER_OBSERVATION');
    const same = applyRecoveredStart(event, parseLocalDate('2026-09-21'), 'exact', parseLocalDate('2026-09-21'));
    expect(same.ok).toBe(true);
    if (same.ok) expect(same.value.outcome.resolvesTo).toBe('started-today');
    if (same.ok) {
      expect(same.value.records.find((record) => record.date === '2026-09-21')?.menstrualStart).toBe(true);
    }
  });

  it('BC-03: an approximate date creates an approximate assertion that never enters calculations', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-09-14'),
      menstrual('2026-09-15'),
      menstrual('2026-09-16'),
    ];
    const recovered = applyRecoveredStart(records, parseLocalDate('2026-09-14'), 'approximate', parseLocalDate('2026-09-16'));
    expect(recovered.ok).toBe(true);
    if (!recovered.ok) throw new Error('unreachable');
    expect(recovered.value.records.find((record) => record.date === '2026-09-14')?.menstrualStartApprox).toBe(true);
    // No numeric value anywhere uses the approximate date (BC-03 over BASE).
    const view = deriveCycleView([...BASE, ...recovered.value.records], { today: parseLocalDate('2026-10-01') });
    expect(view.eligibleStarts).toEqual(['2026-06-01', '2026-06-29', '2026-07-27', '2026-08-24']);
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.approximateStarts).toEqual(['2026-09-14']);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.anchor).toBe('2026-08-24');
  });

  it('never overwrites an existing assertion on the recovered date', () => {
    const records = [menstrual('2026-09-14', { menstrualStart: true })];
    const result = applyRecoveredStart(records, parseLocalDate('2026-09-14'), 'exact', parseLocalDate('2026-09-16'));
    expect(result.ok).toBe(false);
  });
});

describe('applyEndConfirmation — "Yes, today is the last day" (D-21)', () => {
  it('BC-09: creates the exact end assertion and the period completes with duration 5', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24', { bleeding: { flow: 'light', classification: 'menstrual' } }),
    ];
    const result = applyEndConfirmation(records, parseLocalDate('2026-09-24'));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('unreachable');
    expect(result.value.find((record) => record.date === '2026-09-24')?.menstrualEnd).toBe(true);
    const view = deriveCycleView(result.value, { today: parseLocalDate('2026-09-24') });
    expect(view.completedPeriods).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-24', durationDays: 5 },
    ]);
    expect(view.cycleDay).toBe(5);
    expect(view.openPeriods).toEqual([]);
  });

  it('refuses where no menstrual observation exists or an assertion already stands', () => {
    expect(applyEndConfirmation([menstrual('2026-09-24')], parseLocalDate('2026-09-23')).ok).toBe(false);
    expect(
      applyEndConfirmation([menstrual('2026-09-24', { menstrualEnd: true })], parseLocalDate('2026-09-24')).ok,
    ).toBe(false);
  });
});

describe('interaction answers never alter records (D-22; BC-10/BC-11/BC-04)', () => {
  it('records and classifications stay bit-identical after every answer kind', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    const snapshot = JSON.stringify(records);
    let state = emptyInteractionState();
    state = recordAnswer(state, parseLocalDate('2026-09-20'), 'end', {
      state: 'answered-continuing',
      date: parseLocalDate('2026-09-23'),
    });
    state = recordAnswer(state, parseLocalDate('2026-09-20'), 'end', {
      state: 'answered-unsure',
      date: parseLocalDate('2026-09-23'),
    });
    state = recordAnswer(state, parseLocalDate('2026-09-20'), 'recovery', { state: 'answered-unknown' });
    state = markPresented(state, parseLocalDate('2026-09-20'), 'end', parseLocalDate('2026-09-23'));
    expect(JSON.stringify(records)).toBe(snapshot);
    expect(records.find((record) => record.date === '2026-09-20')?.menstrualStart).toBe(true);
    expect(records.find((record) => record.date === '2026-09-23')?.menstrualEnd).toBeUndefined();
  });
});

describe('deriveReminders — the WO-01B catch-up windows (D-16)', () => {
  it('LC-01: the incomplete-observation follow-up opens 4 days after the last recorded day, closes 7 after', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    expect(deriveReminders(records, parseLocalDate('2026-09-26'))).toEqual([]); // window not open
    const due = deriveReminders(records, parseLocalDate('2026-09-27'));
    expect(due).toEqual([
      {
        type: 'incomplete-observation',
        key: 'incomplete:2026-09-20:2026-09-23',
        dueFrom: '2026-09-27',
        windowEnd: '2026-09-30',
        question: 'continued-ended-or-single-day',
      },
    ]);
    // The window has no closing suppression for eligibility: once due, it
    // stays due (presented once at the next open — LC-19).
    expect(deriveReminders(records, parseLocalDate('2026-10-05'))).toHaveLength(1);
  });

  it('LC-03: the open-period check-in opens 7 days after the start', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ];
    expect(deriveReminders(records, parseLocalDate('2026-09-26'))).toEqual([]);
    expect(deriveReminders(records, parseLocalDate('2026-09-27'))).toEqual([
      {
        type: 'open-period',
        key: 'open:2026-09-20',
        dueFrom: '2026-09-27',
        question: 'has-the-bleeding-ended',
      },
    ]);
  });

  it('LC-02/BC-14: the end-only follow-up asks when the bleeding began, 4 days after the end', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22', { menstrualEnd: true }),
    ];
    expect(deriveReminders(records, parseLocalDate('2026-09-25'))).toEqual([]);
    expect(deriveReminders(records, parseLocalDate('2026-09-26'))).toEqual([
      {
        type: 'end-only',
        key: 'end-only:2026-09-20:2026-09-22',
        dueFrom: '2026-09-26',
        question: 'when-did-it-begin',
      },
    ]);
  });

  it('completed periods and other record kinds generate nothing (§4.4; LC-04, LC-05)', () => {
    expect(deriveReminders(BASE, parseLocalDate('2026-10-01'))).toEqual([]);
    const completed = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22', { menstrualEnd: true }),
    ];
    expect(deriveReminders(completed, parseLocalDate('2026-10-01'))).toEqual([]);
    const unclassified: readonly DayRecord[] = [
      { date: '2026-09-20', bleeding: { classification: 'unclassified' } },
    ];
    expect(deriveReminders(unclassified, parseLocalDate('2026-10-01'))).toEqual([]);
  });

  it('dismissals suppress their reminder and change nothing else (LC-13/LC-14)', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    const dismissed = new Set(['incomplete:2026-09-20:2026-09-23']);
    expect(deriveReminders(records, parseLocalDate('2026-09-27'), dismissed)).toEqual([]);
    const openRecords = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
    ];
    expect(
      deriveReminders(openRecords, parseLocalDate('2026-09-27'), new Set(['open:2026-09-20'])),
    ).toEqual([]);
  });

  it('LC-20: each incomplete episode may receive its own follow-up; missing days generate nothing', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24'),
    ];
    const reminders = deriveReminders(records, parseLocalDate('2026-10-01'));
    expect(reminders.map((reminder) => reminder.key)).toEqual([
      'incomplete:2026-09-20:2026-09-21',
      'incomplete:2026-09-23:2026-09-24',
    ]);
  });

  it('WO-01C hooks: an answered-unknown recovery suppresses the end-only follow-up; a terminal or unknown answer makes the state-A catch-up end-only', () => {
    const endOnly = [
      menstrual('2026-10-05'),
      menstrual('2026-10-06', { menstrualEnd: true }),
    ];
    const recoveryUnknown = recordAnswer(
      emptyInteractionState(),
      parseLocalDate('2026-10-05'),
      'recovery',
      { state: 'answered-unknown' },
    );
    expect(deriveReminders(endOnly, parseLocalDate('2026-10-12'), new Set(), recoveryUnknown)).toEqual([]);

    const stateA = [
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    const recoveryTerminal = recordAnswer(
      emptyInteractionState(),
      parseLocalDate('2026-09-21'),
      'recovery',
      { state: 'answered-terminal' },
    );
    expect(deriveReminders(stateA, parseLocalDate('2026-09-27'), new Set(), recoveryTerminal)).toEqual([
      {
        type: 'incomplete-observation',
        key: 'incomplete:2026-09-21:2026-09-23',
        dueFrom: '2026-09-27',
        windowEnd: '2026-09-30',
        question: 'ended-only',
      },
    ]);
  });

  it('BC-18: an end-question presentation this epoch suppresses the open-period backstop', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    const state = emptyInteractionState();
    const withPresentation = markPresented(state, parseLocalDate('2026-09-20'), 'end', parseLocalDate('2026-09-23'));
    expect(deriveReminders(records, parseLocalDate('2026-09-27'), new Set(), withPresentation)).toEqual([]);
  });
});

describe('medicationQuestionEligibility (HEALTH-GUIDANCE §2, D-18)', () => {
  it('applies to single-day and incomplete observations (states A/B)', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-10-05'), // single day, no boundaries
      menstrual('2026-09-20'),
      menstrual('2026-09-22', { menstrualEnd: true }), // end-only (B)
    ];
    expect(medicationQuestionEligibility(records)).toEqual([
      'medication:2026-09-20:2026-09-20',
      'medication:2026-09-22:2026-09-22',
      'medication:2026-10-05:2026-10-05',
    ]);
  });

  it('does not apply to multi-day open or completed periods (LC-03/LC-04)', () => {
    const open = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ];
    expect(medicationQuestionEligibility(open)).toEqual([]);
    expect(medicationQuestionEligibility(BASE)).toEqual([]);
  });
});
