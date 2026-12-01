import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import { deriveCycleView } from '../../src/domain/cycle';
import { deriveReminders, medicationQuestionEligibility } from '../../src/domain/reminders';
import { emptyInteractionState } from '../../src/domain/questions';
import type { DayRecord } from '../../src/domain/types';

// The twenty lifecycle examples of docs/LIFECYCLE-EXAMPLES.md §3, re-verified
// against the production TypeScript implementation. Every expected value is
// independently authored from the accepted specification document; the
// specification checker (scripts/verify-spec-examples.mjs) remains the
// specification-level regression and is not consulted here.

function menstrual(date: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date, bleeding: { classification: 'menstrual' }, ...extra };
}

/** BASE — the shared four-period baseline (LIFECYCLE-EXAMPLES §2). */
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

describe('LC-01 — menstrual observation, no start or end (state A)', () => {
  const records = [
    menstrual('2026-09-20'),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
  ];
  const view = deriveCycleView(records, { today: parseLocalDate('2026-09-23') });

  it('derives one display episode and nothing else', () => {
    expect(view.episodes).toEqual([{ provenance: 'derived', start: '2026-09-20', end: '2026-09-23' }]);
    expect(view.lifecycle.map((o) => o.state)).toEqual(['no-boundaries']);
    expect(view.eligibleStarts).toEqual([]);
    expect(view.intervals).toEqual([]);
    expect(view.completedPeriods).toEqual([]);
    expect(view.cycleDay).toBeNull();
    expect(view.estimate.status).toBe('insufficient-history');
  });

  it('receives one gentle follow-up in the 4–7-day window', () => {
    expect(deriveReminders(records, parseLocalDate('2026-09-27'))).toEqual([
      {
        type: 'incomplete-observation',
        key: 'incomplete:2026-09-20:2026-09-23',
        dueFrom: '2026-09-27',
        windowEnd: '2026-09-30',
        question: 'continued-ended-or-single-day',
      },
    ]);
    expect(medicationQuestionEligibility(records)).toEqual(['medication:2026-09-20:2026-09-23']);
  });
});

describe('LC-02 — end known, start unknown (state B)', () => {
  const records = [
    menstrual('2026-09-20'),
    menstrual('2026-09-21'),
    menstrual('2026-09-22', { menstrualEnd: true }),
  ];
  const view = deriveCycleView(records, { today: parseLocalDate('2026-09-22') });

  it('retains the end, derives nothing, completes nothing', () => {
    expect(view.lifecycle.map((o) => [o.state, o.end])).toEqual([['end-only', '2026-09-22']]);
    expect(view.completedPeriods).toEqual([]);
    expect(view.eligibleStarts).toEqual([]);
    expect(view.cycleDay).toBeNull();
    expect(view.estimate.status).toBe('insufficient-history');
  });

  it('receives the optional when-did-it-begin follow-up 4 days after the end', () => {
    expect(deriveReminders(records, parseLocalDate('2026-09-26'))).toEqual([
      {
        type: 'end-only',
        key: 'end-only:2026-09-20:2026-09-22',
        dueFrom: '2026-09-26',
        question: 'when-did-it-begin',
      },
    ]);
  });
});

describe('LC-03 — start known, end unknown (state C, open period)', () => {
  const records = [
    menstrual('2026-09-20', { menstrualStart: true }),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
  ];

  it('anchors the cycle day but contributes no duration', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-22') });
    expect(view.cycleDay).toBe(3);
    expect(view.openPeriods).toEqual(['2026-09-20']);
    expect(view.intervals).toEqual([]);
    expect(view.completedPeriods).toEqual([]);
    expect(view.estimate.status).toBe('insufficient-history');
  });

  it('receives the open-period check-in from start + 7', () => {
    expect(deriveReminders(records, parseLocalDate('2026-09-27'))).toEqual([
      { type: 'open-period', key: 'open:2026-09-20', dueFrom: '2026-09-27', question: 'has-the-bleeding-ended' },
    ]);
    expect(medicationQuestionEligibility(records)).toEqual([]);
  });
});

describe('LC-04 — completed menstrual period (state D)', () => {
  const records = [
    menstrual('2026-09-20', { menstrualStart: true }),
    menstrual('2026-09-21'),
    menstrual('2026-09-22', { menstrualEnd: true }),
  ];
  const view = deriveCycleView(records, { today: parseLocalDate('2026-09-22') });

  it('derives the completed period with its inclusive duration', () => {
    expect(view.completedPeriods).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-22', durationDays: 3 },
    ]);
    expect(view.cycleDay).toBe(3);
    expect(view.durationStatistics.status).toBe('insufficient-history'); // one period only
  });

  it('generates no reminder', () => {
    expect(deriveReminders(records, parseLocalDate('2026-10-01'))).toEqual([]);
    expect(medicationQuestionEligibility(records)).toEqual([]);
  });
});

describe('LC-05 through LC-08 — pending and conflicted assertions are inert', () => {
  it('LC-05: an unclassified observation with a start assertion stays pending', () => {
    const records: readonly DayRecord[] = [
      { date: '2026-10-05', bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true },
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-05') });
    expect(view.pendingBoundaryAssertions).toEqual(['2026-10-05']);
    expect(view.eligibleStarts).toEqual([]);
    expect(view.episodes).toEqual([]);
    expect(deriveReminders(records, parseLocalDate('2026-10-20'))).toEqual([]);
  });

  it('LC-06: a non-menstrual observation with a start assertion is flagged as a conflict', () => {
    const records: readonly DayRecord[] = [
      { date: '2026-10-06', bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true },
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-06') });
    expect(view.conflictedBoundaryAssertions).toEqual(['2026-10-06']);
    expect(view.eligibleStarts).toEqual([]);
    expect(deriveReminders(records, parseLocalDate('2026-10-20'))).toEqual([]);
  });

  it('LC-07/LC-08: observation-less assertions are pending and complete nothing', () => {
    const records: readonly DayRecord[] = [
      { date: '2026-10-07', journal: { notes: 'a note' }, menstrualStart: true },
      { date: '2026-10-08', journal: { notes: 'another' }, menstrualEnd: true },
    ];
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-08') });
    expect(view.pendingBoundaryAssertions).toEqual(['2026-10-07', '2026-10-08']);
    expect(view.completedPeriods).toEqual([]);
    expect(view.eligibleStarts).toEqual([]);
    expect(view.episodes).toEqual([]);
  });
});

describe('LC-09 — a start-only period followed by a later eligible start', () => {
  const records: readonly DayRecord[] = [
    ...BASE,
    menstrual('2026-09-21', { menstrualStart: true }),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
    menstrual('2026-10-19', { menstrualStart: true }),
    menstrual('2026-10-20'),
  ];

  it('both open periods anchor; the estimate sits at the second open start', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-21') });
    expect(view.eligibleStarts).toEqual([
      '2026-06-01',
      '2026-06-29',
      '2026-07-27',
      '2026-08-24',
      '2026-09-21',
      '2026-10-19',
    ]);
    expect(view.intervals).toEqual([28, 28, 28, 28, 28]);
    expect(view.openPeriods).toEqual(['2026-09-21', '2026-10-19']);
    expect(view.durationStatistics.periodCount).toBe(4);
    expect(view.cycleDay).toBe(3);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.method).toBe('median-and-type7-iqr');
    expect(view.estimate.anchor).toBe('2026-10-19');
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-11-16',
      '2026-11-16',
      '2026-11-16',
    ]);
  });

  it('on 2026-10-21 the September check-in is due; the October one is not yet', () => {
    const reminders = deriveReminders(records, parseLocalDate('2026-10-21'));
    expect(reminders.map((reminder) => reminder.key)).toEqual(['open:2026-09-21']);
    expect(deriveReminders(records, parseLocalDate('2026-10-26')).map((r) => r.key)).toEqual([
      'open:2026-09-21',
      'open:2026-10-19',
    ]);
  });
});

describe('LC-10 — a start-only period followed by a later completed period', () => {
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

  it('the end pairs with the most recent unconsumed start, leaving September open', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-22') });
    expect(view.completedPeriods.slice(-1)).toEqual([
      { provenance: 'derived', start: '2026-10-19', end: '2026-10-22', durationDays: 4 },
    ]);
    expect(view.openPeriods).toEqual(['2026-09-21']);
    expect(view.durationStatistics.periodCount).toBe(5);
    expect(view.intervals).toEqual([28, 28, 28, 28, 28]);
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect([view.estimate.windowStart, view.estimate.centreDate]).toEqual(['2026-11-16', '2026-11-16']);
  });
});

describe('LC-11 — an end-only observation with sufficient prior cycle history', () => {
  const records: readonly DayRecord[] = [
    ...BASE,
    menstrual('2026-10-05'),
    menstrual('2026-10-06', { menstrualEnd: true }),
  ];

  it('changes nothing: the estimate stays anchored at 2026-08-24', () => {
    const baseline = deriveCycleView(BASE, { today: parseLocalDate('2026-10-07') });
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-07') });
    expect(view.estimate).toEqual(baseline.estimate);
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.completedPeriods.map((p) => p.durationDays)).toEqual([4, 4, 3, 4]);
    expect(view.cycleDay).toBe(45);
  });

  it('receives one optional follow-up in the window 2026-10-10 … 2026-10-13', () => {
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

describe('LC-12 — an end-only observation without sufficient prior history', () => {
  const records = [menstrual('2026-10-05', { menstrualEnd: true })];

  it('derives a singleton episode and nothing eligible', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-05') });
    expect(view.episodes).toEqual([{ provenance: 'derived', start: '2026-10-05', end: '2026-10-05' }]);
    expect(view.eligibleStarts).toEqual([]);
    expect(view.estimate.status).toBe('insufficient-history');
  });

  it('receives the optional follow-up 2026-10-09 … 2026-10-12 and the medication question', () => {
    expect(deriveReminders(records, parseLocalDate('2026-10-09'))).toEqual([
      {
        type: 'end-only',
        key: 'end-only:2026-10-05:2026-10-05',
        dueFrom: '2026-10-09',
        question: 'when-did-it-begin',
      },
    ]);
    expect(medicationQuestionEligibility(records)).toEqual(['medication:2026-10-05:2026-10-05']);
  });
});

describe('LC-13 and LC-14 — ignored follow-ups change nothing', () => {
  it('LC-13: the ignored 4–7-day follow-up leaves the records identical', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    const snapshot = JSON.stringify(records);
    expect(deriveReminders(records, parseLocalDate('2026-09-29')).map((r) => r.key)).toEqual([
      'incomplete:2026-09-20:2026-09-23',
    ]);
    expect(JSON.stringify(records)).toBe(snapshot);
    // After a dismissal the follow-up is not re-presented.
    const dismissed = new Set(['incomplete:2026-09-20:2026-09-23']);
    expect(deriveReminders(records, parseLocalDate('2026-10-05'), dismissed)).toEqual([]);
    expect(JSON.stringify(records)).toBe(snapshot);
    expect(records.every((r) => r.menstrualStart === undefined && r.menstrualEnd === undefined)).toBe(true);
  });

  it('LC-14: the ignored seven-day check-in leaves the start a valid anchor', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ];
    const snapshot = JSON.stringify(records);
    expect(deriveReminders(records, parseLocalDate('2026-09-27')).map((r) => r.key)).toEqual(['open:2026-09-20']);
    const dismissed = new Set(['open:2026-09-20']);
    expect(deriveReminders(records, parseLocalDate('2026-10-05'), dismissed)).toEqual([]);
    expect(JSON.stringify(records)).toBe(snapshot);
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-01') });
    expect(view.cycleDay).toBe(12);
    expect(view.completedPeriods).toEqual([]);
    expect(view.openPeriods).toEqual(['2026-09-20']);
  });
});

describe('LC-15 — correcting a previously incomplete observation (A → C → D)', () => {
  const step0 = [
    menstrual('2026-09-20'),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
  ];
  const step1 = step0.map((r) => (r.date === '2026-09-20' ? { ...r, menstrualStart: true as const } : r));
  const step2 = step1.map((r) => (r.date === '2026-09-23' ? { ...r, menstrualEnd: true as const } : r));

  it('state A → C: the start anchors the cycle day; the follow-up is superseded', () => {
    const view1 = deriveCycleView(step1, { today: parseLocalDate('2026-10-01') });
    expect(view1.lifecycle.map((o) => o.state)).toEqual(['start-only']);
    expect(view1.cycleDay).toBe(12);
    expect(view1.completedPeriods).toEqual([]);
    expect(deriveReminders(step1, parseLocalDate('2026-09-28')).map((r) => r.key)).toEqual(['open:2026-09-20']);
  });

  it('state C → D: the completed period re-enters duration statistics', () => {
    const view2 = deriveCycleView(step2, { today: parseLocalDate('2026-10-01') });
    expect(view2.lifecycle.map((o) => o.state)).toEqual(['completed']);
    expect(view2.completedPeriods).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-23', durationDays: 4 },
    ]);
    expect(deriveReminders(step2, parseLocalDate('2026-10-01'))).toEqual([]);
  });
});

describe('LC-16 — a user adding a historical start assertion', () => {
  const records: readonly DayRecord[] = [
    ...BASE,
    menstrual('2026-09-14', { menstrualStart: true }),
    menstrual('2026-09-15'),
    menstrual('2026-09-16'),
  ];

  it('the historical start anchors like any other: intervals and estimate recompute', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-01') });
    expect(view.intervals).toEqual([28, 28, 28, 21]);
    expect(view.cycleDay).toBe(18);
    expect(view.completedPeriods.map((p) => p.durationDays)).toEqual([4, 4, 3, 4]); // the historical period is open
    if (view.estimate.status !== 'estimate') throw new Error('unreachable');
    expect(view.estimate.method).toBe('mean-and-min-max');
    expect(view.estimate.centreDays).toBe(26);
    expect([view.estimate.windowStart, view.estimate.centreDate, view.estimate.windowEnd]).toEqual([
      '2026-10-05',
      '2026-10-10',
      '2026-10-12',
    ]);
  });

  it('the newly added open period receives the standard check-in once due', () => {
    expect(deriveReminders(records, parseLocalDate('2026-10-01')).map((r) => r.key)).toEqual(['open:2026-09-14']);
  });
});

describe('LC-17 — reminder dismissal followed by a later edit', () => {
  const step0 = [
    menstrual('2026-09-20', { menstrualStart: true }),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
  ];
  const dismissed = new Set(['open:2026-09-20']);
  const afterEdit: readonly DayRecord[] = [
    ...step0,
    menstrual('2026-09-23'),
    menstrual('2026-09-24', { menstrualEnd: true }),
  ];

  it('the dismissal alters no record; the completion supersedes the check-in', () => {
    const snapshot = JSON.stringify(step0);
    expect(deriveReminders(step0, parseLocalDate('2026-09-27'), dismissed)).toEqual([]);
    expect(JSON.stringify(step0)).toBe(snapshot);
    const view = deriveCycleView(afterEdit, { today: parseLocalDate('2026-10-02') });
    expect(view.completedPeriods).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-24', durationDays: 5 },
    ]);
    expect(view.cycleDay).toBe(13);
    expect(deriveReminders(afterEdit, parseLocalDate('2026-10-02'))).toEqual([]);
  });
});

describe('LC-18 — a user who never enables browser notifications', () => {
  it('the derivation is channel-independent: identical results with no permission input', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ];
    // The question and reminder derivations take exactly (records, event
    // date / today, interaction state); no notification parameter exists.
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-22') });
    expect(view.cycleDay).toBe(3);
    expect(deriveReminders(records, parseLocalDate('2026-09-27'), new Set(), emptyInteractionState())).toEqual([
      { type: 'open-period', key: 'open:2026-09-20', dueFrom: '2026-09-27', question: 'has-the-bleeding-ended' },
    ]);
  });
});

describe('LC-19 — an application reopened after the reminder date', () => {
  const records = [
    menstrual('2026-09-20', { menstrualStart: true }),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
  ];

  it('the passage of time created nothing; one due check-in remains presentable', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-10-05') });
    expect(view.cycleDay).toBe(16);
    expect(view.completedPeriods).toEqual([]);
    expect(view.openPeriods).toEqual(['2026-09-20']);
    expect(deriveReminders(records, parseLocalDate('2026-10-05'))).toEqual([
      { type: 'open-period', key: 'open:2026-09-20', dueFrom: '2026-09-27', question: 'has-the-bleeding-ended' },
    ]);
  });
});

describe('LC-20 — a missing journal day between observations', () => {
  const records = [
    menstrual('2026-09-20'),
    menstrual('2026-09-21'),
    menstrual('2026-09-23'),
    menstrual('2026-09-24'),
  ];

  it('the gap breaks the episode; no bridging; each episode may receive its own follow-up', () => {
    const view = deriveCycleView(records, { today: parseLocalDate('2026-09-24') });
    expect(view.episodes).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-21' },
      { provenance: 'derived', start: '2026-09-23', end: '2026-09-24' },
    ]);
    expect(view.lifecycle.map((o) => o.state)).toEqual(['no-boundaries', 'no-boundaries']);
    const reminders = deriveReminders(records, parseLocalDate('2026-10-01'));
    expect(reminders.map((r) => r.key)).toEqual([
      'incomplete:2026-09-20:2026-09-21',
      'incomplete:2026-09-23:2026-09-24',
    ]);
  });
});
