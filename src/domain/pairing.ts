/**
 * Boundary association and relationship conflicts.
 *
 * Work order: WO-02 work package 2 (boundary association and conflict
 * handling).
 * Governing rules: `docs/DOMAIN-MODEL.md` §3.3–§3.4 (association, D-14),
 * §4.2 (the completed-period pairing rule, made explicit by D-15), §4.4
 * (cycle intervals), §4.5 (cycle day); `docs/VALIDATION-SPEC.md` §6 and
 * D-24 (relationship conflicts: flagged, never silently repaired).
 *
 * The pairing rule (D-15): an eligible end assertion completes the MOST
 * RECENT UNCONSUMED eligible start on or before it — an end closes the
 * period that is currently open (the latest start), never an earlier one.
 * Pairing an end with an earlier start would manufacture a duration the
 * user never asserted. A start that no end ever closes remains an open
 * period. An end with no unconsumed start at or before it completes
 * nothing: it is the end of an end-only observation (§3.6 B) and is never a
 * cycle-start input (D-15).
 *
 * Conflict semantics (D-24, as corrected by WO-01C-A for BC-19): while a
 * relationship conflict is unresolved, the pairing that existed when the
 * conflict was detected is preserved — detection never re-pairs an
 * existing end to a recovered start, never leaves a previously paired
 * start open, and never forms a second completed period from the recovered
 * assertion. Reassociation happens only through the user's explicit
 * resolution. All functions here are pure and read-only: conflict
 * detection never mutates source records.
 */

import { type LocalDate, addDays, diffDays, parseLocalDate } from './localDate';
import { deriveEpisodes, isMenstrual } from './observations';
import type { DayRecord } from './types';

/** Start assertions associated with a menstrual-classified observation
 *  (D-14) — the only kind of start that may anchor anything. Ordered. */
export function eligibleStarts(records: readonly DayRecord[]): readonly LocalDate[] {
  return records
    .filter((record) => record.menstrualStart === true && isMenstrual(record))
    .map((record) => parseLocalDate(record.date))
    .sort();
}

/** End assertions associated with a menstrual-classified observation
 *  (D-14). Ordered. Approximate ends are never eligible ends (D-19). */
export function eligibleEnds(records: readonly DayRecord[]): readonly LocalDate[] {
  return records
    .filter((record) => record.menstrualEnd === true && isMenstrual(record))
    .map((record) => parseLocalDate(record.date))
    .sort();
}

/**
 * A completed menstrual period (DOMAIN-MODEL §4.2): an associated start
 * assertion paired with a later associated end assertion, end ≥ start.
 * Duration is inclusive: end − start + 1.
 */
export interface CompletedPeriod {
  readonly provenance: 'derived';
  readonly start: LocalDate;
  readonly end: LocalDate;
  readonly durationDays: number;
}

/** The result of the deterministic pairing: completed periods and the
 *  starts that no eligible end has closed (open periods, §3.6 C). */
export interface PeriodPairing {
  readonly provenance: 'derived';
  readonly completed: readonly CompletedPeriod[];
  readonly openStarts: readonly LocalDate[];
}

/** Deterministic pairing per the D-15 rule (see the module comment). */
export function periodPairing(records: readonly DayRecord[]): PeriodPairing {
  const starts = eligibleStarts(records);
  const ends = eligibleEnds(records);
  const unconsumed: LocalDate[] = [];
  const completed: CompletedPeriod[] = [];
  let si = 0;
  for (const end of ends) {
    while (si < starts.length && starts[si] <= end) {
      unconsumed.push(starts[si]);
      si += 1;
    }
    if (unconsumed.length > 0) {
      const start = unconsumed.pop(); // the most recent unconsumed start on or before this end
      if (start !== undefined) {
        completed.push({
          provenance: 'derived',
          start,
          end,
          durationDays: diffDays(start, end) + 1,
        });
      }
    }
  }
  completed.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const closed = new Set<string>(completed.map((period) => period.start));
  const openStarts = starts.filter((start) => !closed.has(start));
  return { provenance: 'derived', completed, openStarts };
}

/** Completed periods of the deterministic pairing. */
export function completedPeriods(records: readonly DayRecord[]): readonly CompletedPeriod[] {
  return periodPairing(records).completed;
}

/** Open periods: eligible starts that no eligible end has closed. */
export function openPeriods(records: readonly DayRecord[]): readonly LocalDate[] {
  return periodPairing(records).openStarts;
}

/**
 * Deterministic pairing target of an end assertion (DOMAIN-MODEL §4.2):
 * the start of the completed period the pairing rule assigns it, or null
 * when the end completes nothing (an end-only observation).
 */
export function endPairingTarget(records: readonly DayRecord[], end: LocalDate): LocalDate | null {
  const period = completedPeriods(records).find((candidate) => candidate.end === end);
  return period ? period.start : null;
}

/**
 * Overlapping completed periods (VALIDATION-SPEC §6, D-24): pairs of
 * completed periods whose inclusive [start, end] ranges intersect. Both
 * periods of each pair are flagged conflicted and excluded from duration
 * statistics, and the intervals anchored at their starts are excluded from
 * the estimate window, until the user corrects one of them.
 */
export function overlappingCompletedPeriods(
  records: readonly DayRecord[],
): readonly [CompletedPeriod, CompletedPeriod][] {
  const periods = completedPeriods(records);
  const pairs: [CompletedPeriod, CompletedPeriod][] = [];
  for (let i = 0; i < periods.length; i += 1) {
    for (let j = i + 1; j < periods.length; j += 1) {
      const a = periods[i];
      const b = periods[j];
      if (a.start <= b.end && b.start <= a.end) pairs.push([a, b]);
    }
  }
  return pairs;
}

/** An unresolved recovered-start conflict (D-24, BC-19). */
export interface RecoveredStartConflict {
  /** The recovered start assertion, retained and flagged conflicted. */
  readonly recoveredStart: LocalDate;
  /** The existing completed period the recovered date falls strictly
   *  inside; its original pairing is preserved while unresolved. */
  readonly affectedPeriod: CompletedPeriod;
}

/**
 * Event-boundary detection of a recovered historical start strictly inside
 * an existing completed period (VALIDATION-SPEC §6, D-24): evaluated
 * against the records BEFORE the recovery, with any start assertion on the
 * recovered date itself excluded. Pure and read-only: nothing is
 * re-paired, moved or discarded here — the caller records the conflict and
 * presents the resolution prompt; only the user's explicit resolution
 * (correct the date, remove the assertion, or reclassify) clears it.
 */
export function detectRecoveredStartConflict(
  recordsBefore: readonly DayRecord[],
  recoveredStart: LocalDate,
): RecoveredStartConflict | null {
  const withoutRecovered = recordsBefore.map((record) =>
    record.date === recoveredStart && record.menstrualStart === true
      ? ({ ...record, menstrualStart: undefined } as DayRecord)
      : record,
  );
  const affected = completedPeriods(withoutRecovered).find(
    (period) => period.start < recoveredStart && recoveredStart < period.end,
  );
  return affected ? { recoveredStart, affectedPeriod: affected } : null;
}

/**
 * The unresolved-conflict derivation view (BC-19, CC-21): the given start
 * assertions are held calculation-inert, so the original completed-period
 * association is preserved — the end keeps closing the original start, the
 * recovered start pairs with nothing, and no start is spuriously left
 * open. Returns copies; the stored records are never mutated, and the view
 * disappears when the user resolves the conflict.
 */
export function pairingWithoutStarts(
  records: readonly DayRecord[],
  excludedStarts: readonly LocalDate[],
): readonly DayRecord[] {
  const excluded = new Set<string>(excludedStarts);
  return records.map((record) => {
    if (record.menstrualStart === true && excluded.has(record.date)) {
      const { menstrualStart: _held, ...rest } = record;
      return rest as DayRecord;
    }
    return record;
  });
}

/**
 * The association-held view for an ambiguous end (ASSOCIATION_AMBIGUOUS,
 * D-24, BC-21): the given end assertions are retained but complete
 * nothing — held calculation-inert until the user clarifies which period
 * an end belongs to. Returns copies; never mutates the store.
 */
export function pairingWithoutEnds(
  records: readonly DayRecord[],
  excludedEnds: readonly LocalDate[],
): readonly DayRecord[] {
  const excluded = new Set<string>(excludedEnds);
  return records.map((record) => {
    if (record.menstrualEnd === true && excluded.has(record.date)) {
      const { menstrualEnd: _held, ...rest } = record;
      return rest as DayRecord;
    }
    return record;
  });
}

/**
 * The derivation view with the flagged (conflicted) starts excluded from
 * the estimate window: intervals between the remaining consecutive
 * eligible starts. The intervals anchored at flagged starts (either
 * endpoint flagged) do not influence the estimate (BC-18/BC-19).
 */
export function intervalsExcludingStarts(
  records: readonly DayRecord[],
  excludedStarts: readonly LocalDate[],
): readonly number[] {
  const excluded = new Set<string>(excludedStarts);
  const starts = eligibleStarts(records).filter((start) => !excluded.has(start));
  const intervals: number[] = [];
  for (let i = 1; i < starts.length; i += 1) {
    intervals.push(diffDays(starts[i - 1], starts[i]));
  }
  return intervals;
}

/**
 * Duration statistics of the completed periods whose start is not flagged
 * (conflicted): flagged pairings are excluded from duration statistics
 * until the user resolves them (BC-18/BC-19).
 */
export function durationsExcludingStarts(
  records: readonly DayRecord[],
  excludedStarts: readonly LocalDate[],
): readonly number[] {
  const excluded = new Set<string>(excludedStarts);
  return completedPeriods(records)
    .filter((period) => !excluded.has(period.start))
    .map((period) => period.durationDays);
}

/** Cycle intervals: the difference in days between consecutive eligible
 *  starts (DOMAIN-MODEL §4.4). The most recent start has no successor yet
 *  and contributes no interval. Both endpoints are eligible starts by
 *  construction; an end assertion is never an interval endpoint. */
export function deriveIntervals(records: readonly DayRecord[]): readonly number[] {
  return intervalsExcludingStarts(records, []);
}

/**
 * Cycle day (DOMAIN-MODEL §4.5): for a given today, the count of days since
 * the most recent eligible start on or before today (day 1 inclusive), or
 * null when no eligible start exists on or before today — in which case the
 * interface shows a calm insufficient-information state (no default is
 * borrowed, D-03).
 */
export function cycleDay(records: readonly DayRecord[], today: LocalDate): number | null {
  const starts = eligibleStarts(records);
  const onOrBefore = starts.filter((start) => start <= today);
  if (onOrBefore.length === 0) return null;
  return diffDays(onOrBefore[onOrBefore.length - 1], today) + 1;
}

/**
 * Does the date continue a known-open period (REMINDER-SPEC §3.1)? An open
 * period exists whose start ≤ the date and whose recorded episode the date
 * continues: the date is within the episode's recorded run, or exactly one
 * day after its last recorded day. Returns the open period's start, or
 * null. Used to suppress repeated start questions (D-20).
 */
export function continuesOpenPeriod(records: readonly DayRecord[], date: LocalDate): LocalDate | null {
  const episodes = deriveEpisodes(records);
  for (const start of openPeriods(records)) {
    if (start > date) continue;
    const episode = episodes.find((candidate) => start >= candidate.start && start <= candidate.end);
    if (episode && ((date >= episode.start && date <= episode.end) || date === addDays(episode.end, 1))) {
      return start;
    }
  }
  return null;
}
