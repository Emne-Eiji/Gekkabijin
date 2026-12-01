import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import {
  emptyInteractionState,
  endQuestionDue,
  interactionKey,
  markPresented,
  openPeriodResolutionOpportunity,
  questionAtEvent,
  recordAnswer,
  remapStartEdit,
  startQuestionDue,
  withConflicts,
} from '../../src/domain/questions';
import type { DayRecord } from '../../src/domain/types';

// Independently authored expectations, transcribed from
// docs/REMINDER-SPEC.md §3 (questions, answers, pacing P1–P4, §3.4
// priority) and the boundary-confirmation examples BC-01, BC-02, BC-03,
// BC-05, BC-06, BC-07, BC-08, BC-10, BC-11, BC-12, BC-13, BC-14, BC-18,
// BC-19, BC-20, BC-24 of docs/LIFECYCLE-EXAMPLES.md §4.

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

describe('startQuestionDue — the start-confirmation question (D-20)', () => {
  it('BC-01: eligible at the event recording a menstrual-classified observation', () => {
    const records = [menstrual('2026-09-21')];
    const result = startQuestionDue(records, parseLocalDate('2026-09-21'), emptyInteractionState());
    expect(result).toEqual({ due: true, reason: 'start-question-eligible', key: '2026-09-21:start' });
  });

  it('is never presented for a non-menstrual journal event', () => {
    const records: readonly DayRecord[] = [
      { date: '2026-09-21', bleeding: { classification: 'unclassified' } },
      { date: '2026-09-22', journal: { notes: 'a note' } },
    ];
    expect(startQuestionDue(records, parseLocalDate('2026-09-21'), emptyInteractionState()).reason).toBe(
      'not-a-menstrual-journal-event',
    );
    expect(startQuestionDue(records, parseLocalDate('2026-09-22'), emptyInteractionState()).reason).toBe(
      'not-a-menstrual-journal-event',
    );
  });

  it('BC-06: a continuation day of a known-open period is not asked', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    expect(startQuestionDue(records, parseLocalDate('2026-09-23'), emptyInteractionState()).reason).toBe(
      'day-continues-a-known-open-period',
    );
    // Two days after the last recorded day, the day does not continue the
    // episode and the question is eligible again.
    const withGap = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-24'),
    ];
    expect(startQuestionDue(withGap, parseLocalDate('2026-09-24'), emptyInteractionState()).due).toBe(true);
  });

  it('a date already carrying a start assertion (exact or approximate) never re-asks (BC-07)', () => {
    const exact = [menstrual('2026-09-20', { menstrualStart: true }), menstrual('2026-09-21')];
    expect(startQuestionDue(exact, parseLocalDate('2026-09-20'), emptyInteractionState()).reason).toBe(
      'date-already-carries-a-start-assertion',
    );
    const approximate = [menstrual('2026-09-14', { menstrualStartApprox: true })];
    expect(startQuestionDue(approximate, parseLocalDate('2026-09-14'), emptyInteractionState()).reason).toBe(
      'date-already-carries-a-start-assertion',
    );
  });

  it('BC-01: a terminal answer suppresses the question permanently for the period', () => {
    const records = [menstrual('2026-09-21'), menstrual('2026-09-22'), menstrual('2026-09-23')];
    const answered = recordAnswer(
      emptyInteractionState(),
      parseLocalDate('2026-09-21'),
      'start',
      { state: 'answered-terminal' },
    );
    expect(startQuestionDue(records, parseLocalDate('2026-09-22'), answered).reason).toBe(
      'question-suppressed-for-this-period',
    );
  });

  it('BC-05: "I\'m not sure" retains exactly one later retry, then suppresses', () => {
    const records = [menstrual('2026-09-21'), menstrual('2026-09-22'), menstrual('2026-09-23')];
    // Event 1: the question is presented and answered "I'm not sure".
    const presented1 = markPresented(
      emptyInteractionState(),
      parseLocalDate('2026-09-21'),
      'start',
      parseLocalDate('2026-09-21'),
    );
    const notSure = recordAnswer(presented1, parseLocalDate('2026-09-21'), 'start', { state: 'asked-pending' });
    // Not repeated at the same event.
    expect(startQuestionDue(records, parseLocalDate('2026-09-21'), notSure).reason).toBe('not-repeated-at-this-event');
    // Event 2 (the next day): the retry is eligible and presented; ignored.
    const retry = startQuestionDue(records, parseLocalDate('2026-09-22'), notSure);
    expect(retry.due).toBe(true);
    const retryPresented = markPresented(notSure, parseLocalDate('2026-09-21'), 'start', parseLocalDate('2026-09-22'));
    // Event 3: the retry budget is exhausted — the question is suppressed.
    expect(startQuestionDue(records, parseLocalDate('2026-09-23'), retryPresented).reason).toBe(
      'retry-budget-exhausted',
    );
  });
});

describe('endQuestionDue — the pacing rules P1–P4 (D-21)', () => {
  const openFrom0920 = [
    menstrual('2026-09-20', { menstrualStart: true }),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
    menstrual('2026-09-23'),
  ];

  it('BC-08: the first end enquiry is eligible no earlier than start + 3', () => {
    const state = emptyInteractionState();
    expect(endQuestionDue(openFrom0920, parseLocalDate('2026-09-21'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(openFrom0920, parseLocalDate('2026-09-22'), state).reason).toBe('premature-p1');
    const eligible = endQuestionDue(openFrom0920, parseLocalDate('2026-09-23'), state);
    expect(eligible.due).toBe(true);
    expect(eligible.key).toBe('2026-09-20:end');
    expect(endQuestionDue(openFrom0920, parseLocalDate('2026-09-24'), state).due).toBe(true);
  });

  it('BC-13: unknown-start pacing measures from the first recorded day and needs two recorded days', () => {
    const boundaryLess = [menstrual('2026-09-20'), menstrual('2026-09-21'), menstrual('2026-09-22')];
    const state = emptyInteractionState();
    // Days 1–3 (first + 0, + 1, + 2): a boundary-less episode with at least
    // two recorded days becomes the target, but P1 defers every enquiry
    // before first + 3.
    expect(endQuestionDue(boundaryLess, parseLocalDate('2026-09-20'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(boundaryLess, parseLocalDate('2026-09-21'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(boundaryLess, parseLocalDate('2026-09-22'), state).reason).toBe('premature-p1');
    // Day 4 (first + 3 and ≥ 2 recorded days): eligible.
    const fourDays = [...boundaryLess, menstrual('2026-09-23')];
    expect(endQuestionDue(fourDays, parseLocalDate('2026-09-23'), state).due).toBe(true);
    // A single-day observation is never an end-question target (fewer than
    // two recorded menstrual days): its follow-up is the calmer catch-up.
    const single = [menstrual('2026-10-05')];
    expect(endQuestionDue(single, parseLocalDate('2026-10-05'), state).reason).toBe(
      'no-relevant-open-period-or-episode',
    );
  });

  it('BC-10/BC-11: "continuing" and "unsure" defer the next enquiry by two days (P2)', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24'),
      menstrual('2026-09-25'),
    ];
    const continuing = recordAnswer(
      emptyInteractionState(),
      parseLocalDate('2026-09-20'),
      'end',
      { state: 'answered-continuing', date: parseLocalDate('2026-09-24') },
    );
    // The very next bleeding entry (2026-09-25) is not interrupted.
    const nextDay = endQuestionDue(records, parseLocalDate('2026-09-25'), continuing);
    expect(nextDay.reason).toBe('spacing-p2');
    expect(nextDay.nextEligible).toBe('2026-09-26');
    expect(endQuestionDue(records, parseLocalDate('2026-09-26'), continuing).due).toBe(true);
    // "I'm not sure" has the identical pacing (a distinct state otherwise).
    const unsure = recordAnswer(
      emptyInteractionState(),
      parseLocalDate('2026-09-20'),
      'end',
      { state: 'answered-unsure', date: parseLocalDate('2026-09-24') },
    );
    expect(unsure.answers['2026-09-20:end']).not.toEqual(continuing.answers['2026-09-20:end']);
    expect(endQuestionDue(records, parseLocalDate('2026-09-25'), unsure).reason).toBe('spacing-p2');
  });

  it('BC-12: the three-presentation cap retires the question for the period (P3)', () => {
    // Days 2026-09-20 through 2026-10-01 (the period stays open throughout).
    const records: readonly DayRecord[] = [
      menstrual('2026-09-20', { menstrualStart: true }),
      ...['21', '22', '23', '24', '25', '26', '27', '28', '29', '30'].map((day) => menstrual(`2026-09-${day}`)),
      menstrual('2026-10-01'),
    ];
    let state = emptyInteractionState();
    // Presentations on 09-23, 09-25, 09-27 (each satisfying P1 and P2).
    for (const day of ['2026-09-23', '2026-09-25', '2026-09-27']) {
      state = markPresented(state, parseLocalDate('2026-09-20'), 'end', parseLocalDate(day));
    }
    const fourth = endQuestionDue(records, parseLocalDate('2026-09-29'), state);
    expect(fourth.reason).toBe('cap-p3');
    expect(fourth.due).toBe(false);
  });

  it('a terminal answer permanently suppresses the end question for the completed period (BC-09)', () => {
    const records = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24', { menstrualEnd: true }),
    ];
    const terminal = recordAnswer(
      emptyInteractionState(),
      parseLocalDate('2026-09-20'),
      'end',
      { state: 'answered-terminal' },
    );
    expect(endQuestionDue(records, parseLocalDate('2026-09-25'), terminal).reason).toBe(
      'no-relevant-open-period-or-episode',
    );
  });

  it('BC-14: an end-only record never receives the end question (its end is known)', () => {
    const records = [
      menstrual('2026-10-05'),
      menstrual('2026-10-06', { menstrualEnd: true }),
    ];
    expect(endQuestionDue(records, parseLocalDate('2026-10-06'), emptyInteractionState()).reason).toBe(
      'no-relevant-open-period-or-episode',
    );
  });

  it('BC-03: an approximately-started period is paced from the approximate start (interaction timing only)', () => {
    const records = [
      menstrual('2026-09-14', { menstrualStartApprox: true }),
      menstrual('2026-09-15'),
      menstrual('2026-09-16'),
    ];
    const state = emptyInteractionState();
    expect(endQuestionDue(records, parseLocalDate('2026-09-16'), state).reason).toBe('premature-p1');
    expect(endQuestionDue(records, parseLocalDate('2026-09-17'), state).due).toBe(true);
  });

  it('P4: suppressed while a relationship conflict is unresolved (BC-18/BC-19)', () => {
    const bc18: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20', { menstrualEnd: true }),
      menstrual('2026-10-21'),
      menstrual('2026-10-22', { menstrualEnd: true }),
    ];
    const state = withConflicts(emptyInteractionState(), {
      starts: [parseLocalDate('2026-09-21'), parseLocalDate('2026-10-19')],
    });
    expect(endQuestionDue(bc18, parseLocalDate('2026-10-24'), state).reason).toBe(
      'no-relevant-open-period-or-episode',
    );
    expect(questionAtEvent(bc18, parseLocalDate('2026-10-24'), state)).toEqual({
      type: 'conflict-resolution',
      priority: 1,
    });
  });

  it('BC-20/BC-24: the most recent open period is the fallback target', () => {
    const records: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20'),
    ];
    // An event on a date outside both episodes targets the most recent open period.
    const eventRecord = [...records, menstrual('2026-10-24')];
    const result = endQuestionDue(eventRecord, parseLocalDate('2026-10-24'), emptyInteractionState());
    expect(result.due).toBe(true);
    expect(result.key).toBe('2026-10-19:end');
  });
});

describe('openPeriodResolutionOpportunity — never auto-closed (D-24)', () => {
  it("BC-20: presents the earlier-period resolution once, at the new start's event", () => {
    const records: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20'),
    ];
    const opportunity = openPeriodResolutionOpportunity(records, parseLocalDate('2026-10-19'));
    expect(opportunity).toEqual({
      type: 'open-period-resolution',
      openStart: '2026-09-21',
      newStart: '2026-10-19',
    });
  });

  it('is null without an earlier open period or without a new confirmed start', () => {
    expect(openPeriodResolutionOpportunity(BASE, parseLocalDate('2026-08-24'))).toBeNull();
    const openOnly = [menstrual('2026-09-21', { menstrualStart: true }), menstrual('2026-09-22')];
    expect(openPeriodResolutionOpportunity(openOnly, parseLocalDate('2026-09-22'))).toBeNull();
  });
});

describe('questionAtEvent — the D-22 priority order', () => {
  it('conflict resolution > start question > end question; at most one per event', () => {
    // Start question wins over end question (priority 2 vs 3).
    const startCase = [
      menstrual('2026-09-21'), // boundary-less event: start question eligible
      menstrual('2026-09-22'),
    ];
    expect(questionAtEvent(startCase, parseLocalDate('2026-09-21'), emptyInteractionState())).toEqual({
      type: 'start-question',
      priority: 2,
      key: '2026-09-21:start',
    });
    // The open-period resolution opportunity outranks the start question
    // when a new confirmed start is recorded (BC-20).
    const resolutionCase: readonly DayRecord[] = [
      ...BASE,
      menstrual('2026-09-21', { menstrualStart: true }),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
      menstrual('2026-10-19', { menstrualStart: true }),
      menstrual('2026-10-20'),
    ];
    expect(questionAtEvent(resolutionCase, parseLocalDate('2026-10-19'), emptyInteractionState())).toEqual({
      type: 'open-period-resolution',
      priority: 1,
      openStart: '2026-09-21',
      newStart: '2026-10-19',
    });
    // An end question appears alone when no start question is eligible.
    const endCase = [
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    expect(questionAtEvent(endCase, parseLocalDate('2026-09-23'), emptyInteractionState())).toEqual({
      type: 'end-question',
      priority: 3,
      key: '2026-09-20:end',
    });
    // No question when nothing is eligible.
    expect(questionAtEvent(BASE, parseLocalDate('2026-10-05'), emptyInteractionState())).toEqual({
      type: 'none',
      priority: 0,
    });
  });
});

describe('remapStartEdit — a correction begins a new epoch (BC-24)', () => {
  it('re-arms pacing while preserving the lifetime cap and the answers', () => {
    const oldStart = parseLocalDate('2026-09-20');
    const newStart = parseLocalDate('2026-09-19');
    let state = emptyInteractionState();
    state = markPresented(state, oldStart, 'end', parseLocalDate('2026-09-23'));
    state = recordAnswer(state, oldStart, 'start', { state: 'answered-terminal' });
    const remapped = remapStartEdit(state, oldStart, newStart);
    expect(remapped.presentations['2026-09-19:end']).toEqual({
      lifetime: 1,
      perEpoch: 0,
      epoch: 1,
      last: '2026-09-23',
    });
    expect(remapped.presentations['2026-09-20:end']).toBeUndefined();
    expect(remapped.answers['2026-09-19:start']).toEqual({ state: 'answered-terminal' });
    expect(remapped.answers['2026-09-20:start']).toBeUndefined();
    // The lifetime cap counts the preserved presentation.
    const capped = endQuestionDue(
      [
        menstrual('2026-09-19', { menstrualStart: true }),
        menstrual('2026-09-20'),
        menstrual('2026-09-21'),
        menstrual('2026-09-22'),
        menstrual('2026-09-25'),
      ],
      parseLocalDate('2026-09-25'),
      remapped,
    );
    expect(capped.due).toBe(true); // one presentation so far; two remain
  });
});

describe('interaction keys and counters', () => {
  it('keys follow `${period}:${question}` and counters are shared per key', () => {
    expect(interactionKey(parseLocalDate('2026-09-21'), 'end')).toBe('2026-09-21:end');
    let state = emptyInteractionState();
    state = markPresented(state, parseLocalDate('2026-09-21'), 'end', parseLocalDate('2026-09-24'));
    state = markPresented(state, parseLocalDate('2026-09-21'), 'end', parseLocalDate('2026-09-26'));
    expect(state.presentations['2026-09-21:end']).toEqual({
      lifetime: 2,
      perEpoch: 2,
      epoch: 0,
      last: '2026-09-26',
    });
  });
});
