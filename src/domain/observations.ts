/**
 * Observed menstrual episodes and the observation lifecycle (D-15).
 *
 * Work order: WO-02 work package 1 (observation lifecycle derivation) and
 * work package 2 (boundary-less observations).
 * Governing rules: `docs/DOMAIN-MODEL.md` §3.6 (lifecycle states), §3.7
 * (boundary precision), §4.1 (episodes), §4.3 (incomplete observations);
 * D-13/D-14 (association states of boundary assertions).
 *
 * Everything here is derived on demand from the records: no lifecycle state
 * is ever stored (DOMAIN-MODEL §5.2), no record is ever mutated, and a
 * missing journal day is never interpreted as anything.
 */

import { type LocalDate, addDays, diffDays, parseLocalDate } from './localDate';
import type { DayRecord } from './types';

/** Is this record's observation explicitly classified menstrual (D-13)? */
export function isMenstrual(record: DayRecord): boolean {
  return record.bleeding?.classification === 'menstrual';
}

/**
 * An observed menstrual episode: a maximal run of consecutive calendar
 * dates that carry menstrual-classified observations
 * (`docs/DOMAIN-MODEL.md` §4.1). A single missing date breaks the run —
 * the application never bridges a gap by assuming bleeding continued.
 * Episodes are display and review facts, derived and labelled as such;
 * they may begin and end without any boundary assertion.
 */
export interface Episode {
  readonly provenance: 'derived';
  /** First calendar date of the run. */
  readonly start: LocalDate;
  /** Last calendar date of the run. */
  readonly end: LocalDate;
}

/** Derive every observed episode, in chronological order. */
export function deriveEpisodes(records: readonly DayRecord[]): readonly Episode[] {
  const dates = records.filter(isMenstrual).map((record) => parseLocalDate(record.date)).sort();
  const episodes: Episode[] = [];
  let runStart: LocalDate | null = null;
  let previous: LocalDate | null = null;
  for (const date of dates) {
    if (previous === null || diffDays(previous, date) !== 1) {
      if (runStart !== null && previous !== null) {
        episodes.push({ provenance: 'derived', start: runStart, end: previous });
      }
      runStart = date;
    }
    previous = date;
  }
  if (runStart !== null && previous !== null) {
    episodes.push({ provenance: 'derived', start: runStart, end: previous });
  }
  return episodes;
}

/** The four lifecycle states of a menstrual-classified observation (D-15). */
export type LifecycleState =
  | 'no-boundaries' // state A: no start and no end known
  | 'end-only' // state B: end known, start unknown
  | 'start-only' // state C: start known, end unknown (open period)
  | 'completed'; // state D: start and end known

/**
 * The lifecycle observation derived per episode, from that episode's own
 * associated boundary assertions (`docs/DOMAIN-MODEL.md` §3.6). The state is
 * never stored; it is the basis for calculation eligibility, reminder
 * eligibility and visual presentation.
 */
export interface LifecycleObservation {
  readonly provenance: 'derived';
  readonly episodeStart: LocalDate;
  readonly episodeEnd: LocalDate;
  /** The episode's own eligible (associated) exact start assertion, if any. */
  readonly start: LocalDate | null;
  /** The episode's own eligible (associated) exact end assertion, if any. */
  readonly end: LocalDate | null;
  readonly state: LifecycleState;
}

/** Derive the lifecycle observation of every menstrual episode. */
export function deriveLifecycleObservations(records: readonly DayRecord[]): readonly LifecycleObservation[] {
  const byDate = new Map<string, DayRecord>(records.map((record) => [record.date, record]));
  return deriveEpisodes(records).map((episode) => {
    let start: LocalDate | null = null;
    let end: LocalDate | null = null;
    for (let date = episode.start; ; date = addDays(date, 1)) {
      const record = byDate.get(date);
      if (record) {
        if (record.menstrualStart === true && isMenstrual(record)) start = date;
        if (record.menstrualEnd === true && isMenstrual(record)) end = date;
      }
      if (date === episode.end) break;
    }
    const state: LifecycleState =
      start !== null && end !== null
        ? 'completed'
        : start !== null
          ? 'start-only'
          : end !== null
            ? 'end-only'
            : 'no-boundaries';
    return { provenance: 'derived', episodeStart: episode.start, episodeEnd: episode.end, start, end, state };
  });
}

/**
 * Boundary assertions retained but not associated with a menstrual
 * classification and not explicitly conflicting: on an unclassified
 * observation or an observation-less date — the *pending* state of D-14.
 * Valid, retained, displayed, inert for calculations.
 */
export function pendingBoundaryAssertions(records: readonly DayRecord[]): readonly LocalDate[] {
  return records
    .filter(
      (record) =>
        (record.menstrualStart === true || record.menstrualEnd === true) &&
        record.bleeding?.classification !== 'menstrual' &&
        record.bleeding?.classification !== 'non-menstrual',
    )
    .map((record) => parseLocalDate(record.date))
    .sort();
}

/**
 * Boundary assertions on observations explicitly classified non-menstrual:
 * the *classification/boundary conflict* state of D-14 and
 * `docs/VALIDATION-SPEC.md` §6 — accepted into the store (never silently
 * deleted), flagged, and excluded from calculations until corrected.
 */
export function conflictedBoundaryAssertions(records: readonly DayRecord[]): readonly LocalDate[] {
  return records
    .filter(
      (record) =>
        (record.menstrualStart === true || record.menstrualEnd === true) &&
        record.bleeding?.classification === 'non-menstrual',
    )
    .map((record) => parseLocalDate(record.date))
    .sort();
}

/**
 * Approximate start assertions associated with a menstrual classification
 * (D-19): retained and displayed with an explicit qualifier, never a
 * calculation input. The calculation functions of the pairing, estimate and
 * cycle modules never read the approximate fields — that is the point.
 */
export function approximateStarts(records: readonly DayRecord[]): readonly LocalDate[] {
  return records
    .filter((record) => record.menstrualStartApprox === true && isMenstrual(record))
    .map((record) => parseLocalDate(record.date))
    .sort();
}

/** Approximate end assertions (D-19), as `approximateStarts` above. */
export function approximateEnds(records: readonly DayRecord[]): readonly LocalDate[] {
  return records
    .filter((record) => record.menstrualEndApprox === true && isMenstrual(record))
    .map((record) => parseLocalDate(record.date))
    .sort();
}

/** The display episode containing a date, or null. */
export function episodeContaining(
  records: readonly DayRecord[],
  date: LocalDate,
): Episode | null {
  for (const episode of deriveEpisodes(records)) {
    if (date >= episode.start && date <= episode.end) return episode;
  }
  return null;
}

/**
 * Recorded menstrual-classified days in an inclusive range — a measure of
 * *recording history* (used by the question pacing rules), never a claim
 * about period length.
 */
export function menstrualDaysInRange(
  records: readonly DayRecord[],
  from: LocalDate,
  to: LocalDate,
): number {
  return records.filter(
    (record) => isMenstrual(record) && record.date >= from && record.date <= to,
  ).length;
}
