import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import { deriveCycleView } from '../../src/domain/cycle';
import { deriveReminders } from '../../src/domain/reminders';
import {
  emptyInteractionState,
  endQuestionDue,
  markPresented,
  questionAtEvent,
  startQuestionDue,
  withConflicts,
} from '../../src/domain/questions';
import { applyEndConfirmation, applyRecoveredStart, applyStartConfirmation } from '../../src/domain/answers';
import { detectRecoveredStartConflict } from '../../src/domain/pairing';
import { createRecord } from '../../src/domain/validation';
import type { DayRecord } from '../../src/domain/types';

// Non-mutation of source records during derivation — the read-only
// requirement of docs/VALIDATION-SPEC.md §6 (D-24: "conflict detection must
// not mutate source records"; "no routine may silently resolve an
// unresolved conflict") and CALCULATION-SPEC §9 (purity and determinism).
// Every production derivation function is driven over a frozen fixture and
// the serialized snapshot is compared afterwards.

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

const conflictRecords: readonly DayRecord[] = [
  ...BASE,
  menstrual('2026-09-21', { menstrualStart: true }),
  menstrual('2026-09-22'),
  menstrual('2026-09-23', { menstrualStart: true }), // the recovered start
  menstrual('2026-09-24', { menstrualEnd: true }),
];

function expectUntouched(records: readonly DayRecord[], snapshot: string, label: string) {
  expect(JSON.stringify(records), label).toBe(snapshot);
}

describe('every derivation leaves the source records bit-identical', () => {
  it('the full cycle view (with conflicts held) mutates nothing', () => {
    const snapshot = JSON.stringify(conflictRecords);
    deriveCycleView(conflictRecords, {
      today: parseLocalDate('2026-09-25'),
      recoveredStarts: [parseLocalDate('2026-09-23')],
      heldEnds: [parseLocalDate('2026-09-24')],
    });
    expectUntouched(conflictRecords, snapshot, 'cycle view');
  });

  it('the question derivations mutate nothing', () => {
    const snapshot = JSON.stringify(conflictRecords);
    const state = withConflicts(
      markPresented(emptyInteractionState(), parseLocalDate('2026-09-21'), 'end', parseLocalDate('2026-09-24')),
      { starts: [parseLocalDate('2026-09-21')] },
    );
    startQuestionDue(conflictRecords, parseLocalDate('2026-09-23'), state);
    endQuestionDue(conflictRecords, parseLocalDate('2026-09-24'), state);
    questionAtEvent(conflictRecords, parseLocalDate('2026-09-24'), state);
    expectUntouched(conflictRecords, snapshot, 'question derivations');
  });

  it('conflict detection mutates nothing and resolves nothing', () => {
    const before = conflictRecords;
    const snapshot = JSON.stringify(before);
    const conflict = detectRecoveredStartConflict(
      before.map((r) => (r.date === '2026-09-23' ? { ...r, menstrualStart: undefined } : r)),
      parseLocalDate('2026-09-23'),
    );
    expect(conflict).not.toBeNull();
    if (conflict) {
      expect(conflict.recoveredStart).toBe('2026-09-23');
      expect([conflict.affectedPeriod.start, conflict.affectedPeriod.end]).toEqual(['2026-09-21', '2026-09-24']);
    }
    expectUntouched(before, snapshot, 'conflict detection');
    // The recovered assertion is still stored afterwards.
    expect(before.find((r) => r.date === '2026-09-23')?.menstrualStart).toBe(true);
  });

  it('the reminder derivation and dismissals mutate nothing', () => {
    const records = [menstrual('2026-09-20'), menstrual('2026-09-21')];
    const snapshot = JSON.stringify(records);
    deriveReminders(records, parseLocalDate('2026-10-01'), new Set(['incomplete:2026-09-20:2026-09-21']));
    deriveReminders(records, parseLocalDate('2026-10-01'));
    expectUntouched(records, snapshot, 'reminder derivation');
  });

  it('the answer creation paths return new arrays and never edit in place', () => {
    const records = [menstrual('2026-09-21'), menstrual('2026-09-22')];
    const snapshot = JSON.stringify(records);
    const start = applyStartConfirmation(records, parseLocalDate('2026-09-21'));
    if (!start.ok) throw new Error('unreachable');
    expect(start.value).not.toBe(records);
    expectUntouched(records, snapshot, 'start answer');

    const recovered = applyRecoveredStart(records, parseLocalDate('2026-09-14'), 'exact', parseLocalDate('2026-09-21'));
    if (!recovered.ok) throw new Error('unreachable');
    expect(recovered.value.records).not.toBe(records);
    expectUntouched(records, snapshot, 'recovered answer');

    const withEnd = [...records, menstrual('2026-09-23', { menstrualStart: true })];
    const endSnapshot = JSON.stringify(withEnd);
    const ended = applyEndConfirmation(withEnd, parseLocalDate('2026-09-23'));
    if (!ended.ok) throw new Error('unreachable');
    expect(ended.value).not.toBe(withEnd);
    expectUntouched(withEnd, endSnapshot, 'end answer');
  });

  it('the store create returns a new store and leaves the existing one intact', () => {
    const existing = [menstrual('2026-09-20')];
    const snapshot = JSON.stringify(existing);
    const created = createRecord(existing, menstrual('2026-09-21'), { today: parseLocalDate('2026-12-01') });
    if (!created.ok) throw new Error('unreachable');
    expect(created.value.records).not.toBe(existing);
    expect(created.value.records).toHaveLength(2);
    expectUntouched(existing, snapshot, 'store create');
  });

  it('frozen record objects are never written through', () => {
    const frozen: readonly DayRecord[] = Object.freeze(
      [Object.freeze(menstrual('2026-09-21')), Object.freeze(menstrual('2026-09-22'))],
    );
    expect(() => {
      deriveCycleView(frozen, { today: parseLocalDate('2026-09-22') });
      startQuestionDue(frozen, parseLocalDate('2026-09-21'), emptyInteractionState());
      const answered = applyStartConfirmation(frozen, parseLocalDate('2026-09-21'));
      expect(answered.ok).toBe(true);
    }).not.toThrow();
    expect(frozen[0].menstrualStart).toBeUndefined();
  });
});
