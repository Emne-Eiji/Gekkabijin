/**
 * The cycle view — one derivation that produces every value a screen needs
 * from one record snapshot.
 *
 * Work order: WO-02 work package 3 (calculation engine facade).
 * Governing rules: `docs/CALCULATION-SPEC.md` §3–§5 (derivation steps,
 * statistics, the estimate), §5.8 (the end-only historical estimate, D-23);
 * `docs/DOMAIN-MODEL.md` §5.1 (the eligibility matrix), §5.2 (state
 * families); `docs/VALIDATION-SPEC.md` §6 (conflict exclusions, D-24).
 *
 * The derivation follows CALCULATION-SPEC §4:
 *  1. collect eligible starts (exact, associated, and not participating in
 *     an unresolved conflict as the recovered assertion — the anchor that
 *     preceded the conflict is preserved until the user resolves it);
 *  2. derive intervals between consecutive eligible starts;
 *  3. derive completed periods (an eligible start paired with a later
 *     eligible end; periods flagged as conflicting are excluded);
 *  4. group display episodes (missing dates break runs; no bridging).
 *
 * Conflict integration (D-24, BC-18/BC-19/BC-21): unresolved recovered
 * starts are held calculation-inert so the original pairing is preserved;
 * ambiguous (`ASSOCIATION_AMBIGUOUS`) ends are held and complete nothing;
 * overlapping completed periods and the periods affected by recovered
 * starts are flagged, their durations excluded and the intervals anchored
 * at their starts excluded from the estimate window. The cycle-day anchor
 * is preserved (BC-19: the cycle day stays counted from the original
 * start, not the recovered date).
 *
 * Purity: a deterministic function of (records, today, conflict state).
 * Input array order never matters; no clock, storage, React or network.
 */

import { type LocalDate } from './localDate';
import {
  approximateEnds,
  approximateStarts,
  conflictedBoundaryAssertions,
  deriveEpisodes,
  deriveLifecycleObservations,
  pendingBoundaryAssertions,
} from './observations';
import {
  completedPeriods,
  cycleDay as cycleDayOf,
  eligibleStarts,
  intervalsExcludingStarts,
  openPeriods,
  overlappingCompletedPeriods,
  pairingWithoutEnds,
  pairingWithoutStarts,
} from './pairing';
import { type DurationStatistics, type EstimateResult, type WindowStatus, durationStatistics, estimate, windowStatus } from './estimate';
import type { CompletedPeriod } from './pairing';
import type { DayRecord } from './types';
import type { Episode, LifecycleObservation } from './observations';

/**
 * Unresolved relationship conflicts known to the caller (D-24). These are
 * detected at the event that created them (`detectRecoveredStartConflict`)
 * or supplied by the association context (`ASSOCIATION_AMBIGUOUS`), and are
 * cleared only by the user's explicit resolution — never by a derivation.
 * `recoveredStarts` and `heldEnds` are empty in the absence of open
 * conflicts; overlap conflicts are derived from the records themselves.
 */
export interface ConflictInputs {
  /** Recovered start assertions strictly inside existing completed periods. */
  readonly recoveredStarts?: readonly LocalDate[];
  /** End assertions held as ASSOCIATION_AMBIGUOUS pending clarification. */
  readonly heldEnds?: readonly LocalDate[];
}

/** Everything derived from one record snapshot, in one reproducible value. */
export interface CycleView {
  readonly provenance: 'derived';
  /** Display episodes of menstrual-classified days (gap breaks the run). */
  readonly episodes: readonly Episode[];
  /** The D-15 lifecycle observation of every episode (never stored). */
  readonly lifecycle: readonly LifecycleObservation[];
  /** Pending boundary assertions (D-14): retained, displayed, inert. */
  readonly pendingBoundaryAssertions: readonly LocalDate[];
  /** Classification/boundary conflicts (D-14): flagged until corrected. */
  readonly conflictedBoundaryAssertions: readonly LocalDate[];
  /** Approximate start assertions (D-19): displayed with a qualifier. */
  readonly approximateStarts: readonly LocalDate[];
  /** Approximate end assertions (D-19): displayed with a qualifier. */
  readonly approximateEnds: readonly LocalDate[];
  /** Eligible starts that participate in calculations (conflicts excluded). */
  readonly eligibleStarts: readonly LocalDate[];
  /** Cycle intervals between consecutive calculation-eligible starts. */
  readonly intervals: readonly number[];
  /** Completed periods under the preserved pairing (conflicted ones retained). */
  readonly completedPeriods: readonly CompletedPeriod[];
  /** Open periods: eligible starts that no eligible end has closed. */
  readonly openPeriods: readonly LocalDate[];
  /** Period-duration statistics of the unflagged completed periods. */
  readonly durationStatistics: DurationStatistics;
  /** Cycle day (day 1 inclusive) or null before any eligible start. */
  readonly cycleDay: number | null;
  /** The derived relationship-conflict state (D-24). */
  readonly conflicts: {
    readonly provenance: 'derived';
    readonly recoveredStarts: readonly LocalDate[];
    readonly heldEnds: readonly LocalDate[];
    readonly conflictedStarts: readonly LocalDate[];
  };
  /** The modelled next-period estimate (D-02) or the insufficient state. */
  readonly estimate: EstimateResult;
  /** The window status against today, when an estimate exists. */
  readonly windowStatus: WindowStatus | null;
}

/**
 * Derive the complete cycle view. `today` is passed explicitly (the
 * device-local date); conflict inputs carry the unresolved recovered-start
 * and ambiguous-end states detected by the caller. Derivation never
 * mutates records and never resolves a conflict as a side effect.
 */
export function deriveCycleView(
  records: readonly DayRecord[],
  context: { readonly today: LocalDate } & ConflictInputs,
): CycleView {
  const today = context.today;
  const recoveredStarts = context.recoveredStarts ?? [];
  const heldEnds = context.heldEnds ?? [];

  // The unresolved-conflict derivation view (BC-19/BC-21): recovered starts
  // held inert (the original pairing is preserved); ambiguous ends held.
  const viewRecords = pairingWithoutEnds(pairingWithoutStarts(records, recoveredStarts), heldEnds);

  // Deterministic pairing on the preserved view.
  const completed = completedPeriods(viewRecords);
  const open = openPeriods(viewRecords);

  // Derived overlap flags: both periods of each overlapping pair.
  const overlapStarts = overlappingCompletedPeriods(viewRecords).flatMap(([a, b]) => [a.start, b.start]);

  // The associations affected by a recovered start inside a period of the
  // preserved view: the containing period's original start.
  const affectedStarts = recoveredStarts.flatMap((recovered) =>
    completed.filter((period) => period.start < recovered && recovered < period.end).map((period) => period.start),
  );

  const conflictedStarts = [...new Set<string>([...recoveredStarts, ...overlapStarts, ...affectedStarts])].sort() as LocalDate[];

  // Statistics: durations exclude flagged periods (BC-18/BC-19).
  const durations = completed
    .filter((period) => !conflictedStarts.includes(period.start))
    .map((period) => period.durationDays);

  // Cycle-start calculations: flagged starts are excluded from the
  // estimate window (the intervals anchored at them) — BC-18/BC-19.
  const startsForCalculation = eligibleStarts(viewRecords).filter(
    (start) => !conflictedStarts.includes(start),
  );
  const intervals = intervalsExcludingStarts(viewRecords, conflictedStarts);

  // The estimate is anchored to the most recent calculation-eligible start
  // (never an end, never a pending or conflicted assertion — D-23).
  const anchor = startsForCalculation.length > 0 ? startsForCalculation[startsForCalculation.length - 1] : null;
  const estimateResult: EstimateResult =
    anchor !== null ? estimate(intervals, anchor) : { provenance: 'estimate', status: 'insufficient-history', basedOn: 0 };

  // The cycle-day anchor is preserved across conflicts (BC-19: day 5 from
  // the original start, not day 3 from the recovered date).
  const day = cycleDayOf(viewRecords, today);

  const status: WindowStatus | null =
    estimateResult.status === 'estimate'
      ? windowStatus(estimateResult.windowStart, estimateResult.windowEnd, today)
      : null;

  return {
    provenance: 'derived',
    episodes: deriveEpisodes(records),
    lifecycle: deriveLifecycleObservations(records),
    pendingBoundaryAssertions: pendingBoundaryAssertions(records),
    conflictedBoundaryAssertions: conflictedBoundaryAssertions(records),
    approximateStarts: approximateStarts(records),
    approximateEnds: approximateEnds(records),
    eligibleStarts: startsForCalculation,
    intervals,
    completedPeriods: completed,
    openPeriods: open,
    durationStatistics: durationStatistics(durations),
    cycleDay: day,
    conflicts: {
      provenance: 'derived',
      recoveredStarts,
      heldEnds,
      conflictedStarts,
    },
    estimate: estimateResult,
    windowStatus: status,
  };
}
