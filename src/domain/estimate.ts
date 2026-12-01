/**
 * Statistics and the next-period estimate (D-02, D-08).
 *
 * Work order: WO-02 work package 3 (calculation engine).
 * Governing rules: `docs/CALCULATION-SPEC.md` §5 (statistics and the
 * estimate) and §7 (worked Examples A–P); D-02 (exact estimate method),
 * D-08 (window status).
 *
 * D-02, implemented exactly:
 * - Window: the most recent six eligible intervals.
 * - Three or four intervals: arithmetic MEAN as the centre and a
 *   MINIMUM-TO-MAXIMUM range.
 * - Five or six intervals: MEDIAN as the centre and an interquartile range
 *   from TYPE-7 linear-interpolation percentiles.
 * - At least three eligible intervals are required; below the threshold the
 *   only result is the calm insufficient-history state.
 * - The centre is rounded to the nearest whole day with exact half-day ties
 *   toward the later date (round half up); the lower and upper bounds are
 *   rounded outward (floor and ceiling), so the range is never narrower
 *   than the data.
 * - Estimates are anchored to the most recent eligible explicit start.
 * - A prediction window is not shown after expiry (D-08: a window is
 *   current while today falls within it, including its final day, and
 *   expired only after its final date has passed).
 *
 * Purity: the functions here are pure functions of their arguments. No
 * preference can enter (there is no parameter for one — D-03), no clock is
 * read, and there is no code path from estimate to record.
 */

import { type LocalDate, addDays } from './localDate';

/** The minimum number of eligible intervals before any estimate exists (D-02). */
export const MIN_INTERVALS_FOR_ESTIMATE = 3;

/** The estimate window size: the most recent six eligible intervals (D-02). */
export const ESTIMATE_WINDOW = 6;

/**
 * Type-7 (linear interpolation) percentile — the exclusive-domain default
 * used by R, Excel PERCENTILE.INC and NumPy's default: position
 * `p = (n − 1) · q`; if `p` is an integer, the value at index `p`;
 * otherwise `x[floor(p)] + (p − floor(p)) · (x[ceil(p)] − x[floor(p)])`.
 */
export function percentileType7(sortedAsc: readonly number[], p: number): number {
  const n = sortedAsc.length;
  if (n === 0) throw new Error('Invariant violation: percentile of an empty sample.');
  const pos = (n - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sortedAsc[lo];
  return sortedAsc[lo] + (pos - lo) * (sortedAsc[hi] - sortedAsc[lo]);
}

/** Round a half day exactly toward the LATER date (round half up). */
export function roundCentreToWholeDays(x: number): number {
  return Math.floor(x + 0.5);
}

/** The statistical method applied to the window (CALCULATION-SPEC §5.2). */
export type EstimateMethod = 'mean-and-min-max' | 'median-and-type7-iqr';

/**
 * The modelled next-period estimate — a forward-looking output, labelled
 * with the `estimate` provenance kind so it can never be rendered through
 * a record-rendering path. Carries its full basis: the method, the number
 * of contributing intervals, and the raw and rounded statistics.
 */
export interface Estimate {
  readonly provenance: 'estimate';
  readonly status: 'estimate';
  readonly method: EstimateMethod;
  /** How many intervals the estimate is based on (≤ ESTIMATE_WINDOW). */
  readonly basedOn: number;
  readonly anchor: LocalDate;
  /** Unrounded centre (mean or median). */
  readonly centreRaw: number;
  /** Unrounded lower bound (min or Q1). */
  readonly lowerRaw: number;
  /** Unrounded upper bound (max or Q3). */
  readonly upperRaw: number;
  readonly centreDays: number;
  readonly lowerDays: number;
  readonly upperDays: number;
  readonly centreDate: LocalDate;
  readonly windowStart: LocalDate;
  readonly windowEnd: LocalDate;
}

/** The insufficient-history state (D-02 threshold): no estimate exists. */
export interface InsufficientHistory {
  readonly provenance: 'estimate';
  readonly status: 'insufficient-history';
  /** How many eligible intervals exist so far. */
  readonly basedOn: number;
}

export type EstimateResult = Estimate | InsufficientHistory;

/**
 * The D-02 estimate from the eligible start-to-start intervals
 * (chronological order) and the anchor date (the most recent eligible
 * start — never an end, never a pending or conflicted assertion).
 * With fewer than three intervals the result is the insufficient-history
 * state and nothing else.
 */
export function estimate(intervals: readonly number[], anchor: LocalDate): EstimateResult {
  if (intervals.length < MIN_INTERVALS_FOR_ESTIMATE) {
    return { provenance: 'estimate', status: 'insufficient-history', basedOn: intervals.length };
  }
  const windowIntervals = intervals.slice(-ESTIMATE_WINDOW); // the most recent six
  const sorted = [...windowIntervals].sort((a, b) => a - b);
  let centre: number;
  let lower: number;
  let upper: number;
  let method: EstimateMethod;
  if (windowIntervals.length <= 4) {
    method = 'mean-and-min-max';
    centre = windowIntervals.reduce((a, b) => a + b, 0) / windowIntervals.length;
    lower = sorted[0];
    upper = sorted[sorted.length - 1];
  } else {
    method = 'median-and-type7-iqr';
    centre = percentileType7(sorted, 0.5);
    lower = percentileType7(sorted, 0.25);
    upper = percentileType7(sorted, 0.75);
  }
  const centreDays = roundCentreToWholeDays(centre);
  const lowerDays = Math.floor(lower); // outward rounding
  const upperDays = Math.ceil(upper); // outward rounding
  return {
    provenance: 'estimate',
    status: 'estimate',
    method,
    basedOn: windowIntervals.length,
    anchor,
    centreRaw: centre,
    lowerRaw: lower,
    upperRaw: upper,
    centreDays,
    lowerDays,
    upperDays,
    centreDate: addDays(anchor, centreDays),
    windowStart: addDays(anchor, lowerDays),
    windowEnd: addDays(anchor, upperDays),
  };
}

/** The display status of a window relative to today (D-08). */
export type WindowStatus = 'upcoming' | 'current' | 'expired';

/**
 * A window may be displayed while today falls within it (including its
 * final day); it is expired only after its final date has passed; a window
 * whose first date has passed but whose final date has not is current and
 * is still displayed — never hidden merely because its start passed.
 */
export function windowStatus(windowStart: LocalDate, windowEnd: LocalDate, today: LocalDate): WindowStatus {
  if (today < windowStart) return 'upcoming';
  if (today <= windowEnd) return 'current';
  return 'expired';
}

/**
 * Descriptive statistics of completed-period durations (CALCULATION-SPEC
 * §5.7): completed periods only — an open period is excluded because its
 * end is not known. Centre: arithmetic mean rounded as in §5.3 (half-day
 * ties round up); range: min–max. No outlier discarding, no medical
 * thresholds, no "normal" labelling. The insufficient-data state is shown
 * when fewer than two completed periods exist.
 */
export interface DurationStatistics {
  readonly provenance: 'derived';
  readonly status: 'available' | 'insufficient-history';
  readonly periodCount: number;
  readonly rawMean: number | null;
  readonly meanDays: number | null;
  readonly minDays: number | null;
  readonly maxDays: number | null;
}

/** The minimum number of completed periods for duration statistics (§5.7). */
export const MIN_COMPLETED_PERIODS_FOR_DURATIONS = 2;

export function durationStatistics(durations: readonly number[]): DurationStatistics {
  if (durations.length < MIN_COMPLETED_PERIODS_FOR_DURATIONS) {
    return {
      provenance: 'derived',
      status: 'insufficient-history',
      periodCount: durations.length,
      rawMean: null,
      meanDays: null,
      minDays: null,
      maxDays: null,
    };
  }
  const rawMean = durations.reduce((a, b) => a + b, 0) / durations.length;
  return {
    provenance: 'derived',
    status: 'available',
    periodCount: durations.length,
    rawMean,
    meanDays: roundCentreToWholeDays(rawMean),
    minDays: Math.min(...durations),
    maxDays: Math.max(...durations),
  };
}
