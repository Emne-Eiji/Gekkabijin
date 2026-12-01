/**
 * The boundary-assertion creation paths (D-20, D-21).
 *
 * Work order: WO-02 work package 4 (only explicit qualifying user
 * confirmation creates a boundary assertion).
 * Governing rules: `docs/DOMAIN-MODEL.md` §3.3–§3.4 (creation paths,
 * association and duplicate protection), §3.7 (precision);
 * `docs/REMINDER-SPEC.md` §3.1–§3.3 (the answers that create assertions
 * and those that never do); `docs/VALIDATION-SPEC.md` §3
 * (`START_AFTER_OBSERVATION`, precision exclusivity).
 *
 * A start assertion enters the store through exactly three paths, all
 * producing the same stored fact: direct marking; the start-confirmation
 * answer "Yes, it started today"; and the start-recovery answer "No, it
 * started earlier" plus a validated date. An end assertion enters through
 * exactly two: direct marking, and the end-confirmation answer "Yes, today
 * is the last day". The answers "No, my period is continuing" and "I'm not
 * sure" create NO assertion — they are interaction state only
 * (`src/domain/questions.ts`).
 *
 * Every function here is a pure (records in → records out) edit: nothing
 * is mutated, an existing assertion is never silently overwritten, and a
 * recovered start on a date with no bleeding observation is stored as a
 * PENDING assertion (D-14) until the user records and classifies that day.
 */

import { type LocalDate } from './localDate';
import { validateRecoveryDate } from './validation';
import type { DayRecord, Result } from './types';

function inapplicable(message: string): Result<never> {
  return {
    ok: false,
    error: { code: 'ANSWER_INAPPLICABLE', message },
  };
}

/**
 * The start-confirmation answer "Yes, it started today" (and the direct
 * marking path): creates an exact start assertion on the recorded date.
 * The date must carry a menstrual-classified observation (the answer is
 * given at the journal event that just recorded it) and must not already
 * carry a start assertion — a date that has one never receives a second,
 * and changing one is an explicit user correction, never an answer.
 */
export function applyStartConfirmation(
  records: readonly DayRecord[],
  date: LocalDate,
): Result<readonly DayRecord[]> {
  const record = records.find((candidate) => candidate.date === date);
  if (!record || record.bleeding?.classification !== 'menstrual') {
    return inapplicable(
      'The start confirmation applies to a recorded menstrual-classified observation on the event date.',
    );
  }
  if (record.menstrualStart === true || record.menstrualStartApprox === true) {
    return inapplicable('A start assertion already exists for this date; changing it is an explicit correction.');
  }
  return {
    ok: true,
    value: records.map((candidate) => (candidate.date === date ? { ...candidate, menstrualStart: true } : candidate)),
  };
}

/** The precision of a recovered start date. */
export type RecoveryPrecision = 'exact' | 'approximate';

/** The outcome of a recovered-start answer. */
export interface RecoveryOutcome {
  /** Which D-20 path the validated date resolved to. */
  readonly resolvesTo: 'started-today' | 'earlier-date';
}

/**
 * The start-recovery answer "No, it started earlier" + a date (D-20,
 * REMINDER-SPEC §3.2). The entered date must be a real calendar date on or
 * before the recording date that asked the question (`START_AFTER_OBSERVATION`
 * otherwise); the same date resolves, after an explicit confirmation, to
 * the "started today" path. An exact date creates an exact start
 * assertion; an approximate date creates an approximate assertion
 * (`menstrualStartApprox`, D-19 — retained, displayed, never a calculation
 * input). If the entered date carries no bleeding observation, a minimal
 * record is created carrying the pending assertion (D-14) until the user
 * records and classifies that day. An existing assertion of either
 * precision on the target date is never overwritten.
 */
export function applyRecoveredStart(
  records: readonly DayRecord[],
  recoveredDate: LocalDate,
  precision: RecoveryPrecision,
  recordingDate: LocalDate,
): Result<{ readonly records: readonly DayRecord[]; readonly outcome: RecoveryOutcome }> {
  const validation = validateRecoveryDate(recoveredDate, recordingDate);
  if (!validation.ok) {
    return validation;
  }
  const existing = records.find((candidate) => candidate.date === recoveredDate);
  if (existing) {
    if (existing.menstrualStart === true || existing.menstrualStartApprox === true) {
      return inapplicable('A start assertion already exists for the recovered date; changing it is an explicit correction.');
    }
    const edited: DayRecord =
      precision === 'exact' ? { ...existing, menstrualStart: true } : { ...existing, menstrualStartApprox: true };
    return {
      ok: true,
      value: {
        records: records.map((candidate) => (candidate.date === recoveredDate ? edited : candidate)),
        outcome: { resolvesTo: validation.value },
      },
    };
  }
  // The recovered date has no record: create one carrying the pending
  // assertion (D-14) — boundary certainty is never a prerequisite for
  // keeping an assertion, and a missing classification is never a reason
  // to discard a boundary claim.
  const created: DayRecord =
    precision === 'exact'
      ? { date: recoveredDate, menstrualStart: true }
      : { date: recoveredDate, menstrualStartApprox: true };
  return {
    ok: true,
    value: {
      records: [...records, created].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
      outcome: { resolvesTo: validation.value },
    },
  };
}

/**
 * The end-confirmation answer "Yes, today is the last day" (and the direct
 * marking path, D-21): creates an exact end assertion on the recorded
 * date. The period closes through the deterministic pairing when the
 * association is unambiguous; an ambiguous association is flagged
 * `ASSOCIATION_AMBIGUOUS` and held calculation-inert by the derivation
 * (BC-21). The date must carry a menstrual-classified observation and no
 * existing end assertion. An end assertion is never a cycle-start input
 * (D-15).
 */
export function applyEndConfirmation(
  records: readonly DayRecord[],
  date: LocalDate,
): Result<readonly DayRecord[]> {
  const record = records.find((candidate) => candidate.date === date);
  if (!record || record.bleeding?.classification !== 'menstrual') {
    return inapplicable(
      'The end confirmation applies to a recorded menstrual-classified observation on the event date.',
    );
  }
  if (record.menstrualEnd === true || record.menstrualEndApprox === true) {
    return inapplicable('An end assertion already exists for this date; changing it is an explicit correction.');
  }
  return {
    ok: true,
    value: records.map((candidate) => (candidate.date === date ? { ...candidate, menstrualEnd: true } : candidate)),
  };
}
