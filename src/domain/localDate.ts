/**
 * LocalDate — the local calendar date type, its single validating
 * constructor, and pure calendar arithmetic.
 *
 * Work order: WO-02 work package 1 (date and domain primitives).
 * Governing rules: `docs/VALIDATION-SPEC.md` §2 (date validation),
 * `docs/CALCULATION-SPEC.md` §2 (time semantics).
 *
 * Design:
 * - `LocalDate` is a branded string (`YYYY-MM-DD`). The brand is only
 *   applied inside this module, after validation, so a value of type
 *   `LocalDate` is guaranteed to be a real calendar date within the
 *   supported year range. No unvalidated string can masquerade as one.
 * - `fromInput` is the only path by which an external date enters the
 *   domain. It returns a typed result and never produces a `NaN` or a
 *   repaired value.
 * - All day arithmetic is explicit proleptic-Gregorian calendar arithmetic
 *   (Howard Hinnant's civil-date algorithms) on (y, m, d) integers. It does
 *   not construct a `Date`, consult a timezone, observe DST, or touch the
 *   wall clock — the classic off-by-one-day defects of period trackers are
 *   structurally impossible here.
 * - `localTodayOf` converts a caller-supplied instant (the device clock) to
 *   the device's local calendar date. It is the single seam where the clock
 *   enters the domain; every deterministic calculation receives `today`
 *   explicitly as a value (no implicit current-date reads).
 * - ISO strings sort chronologically, so ordinary string comparison orders
 *   `LocalDate` values correctly.
 */

import type { Result, ValidationError } from './types';

declare const localDateBrand: unique symbol;

/** A validated local calendar date, `YYYY-MM-DD`, proleptic Gregorian. */
export type LocalDate = string & { readonly [localDateBrand]: true };

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The earliest supported year (`docs/VALIDATION-SPEC.md` §2). */
export const MIN_SUPPORTED_YEAR = 1900;

interface CivilDate {
  y: number;
  m: number;
  d: number;
}

/** Days since 1970-01-01 for a proleptic Gregorian date (Hinnant). */
function daysFromCivil(y: number, m: number, d: number): number {
  const yy = y - (m <= 2 ? 1 : 0);
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** The proleptic Gregorian date for a count of days since 1970-01-01 (Hinnant). */
function civilFromDays(z: number): CivilDate {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  return { y: y + (m <= 2 ? 1 : 0), m, d };
}

function formatCivil({ y, m, d }: CivilDate): LocalDate {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` as LocalDate;
}

function failure(code: ValidationError['code'], message: string): Result<LocalDate> {
  return { ok: false, error: { code, message, field: 'date' } };
}

/**
 * Is the string a real calendar date in the supported range? A real date
 * round-trips through the serial-day representation; the round trip rejects
 * impossible days such as 2026-02-30, 2027-02-29 and 2100-02-29 while
 * accepting 2000-02-29 (century leap rules included). This is a structural
 * check only: it is deliberately future-agnostic and clock-free, so the
 * same function serves static schema validation.
 */
export function isRealCalendarDate(input: string): input is LocalDate {
  const match = ISO_DATE_PATTERN.exec(input);
  if (!match) return false;
  const { y, m, d } = { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
  if (y < MIN_SUPPORTED_YEAR) return false;
  return formatCivil(civilFromDays(daysFromCivil(y, m, d))) === input;
}

/**
 * The single validating constructor (`docs/VALIDATION-SPEC.md` §2):
 * `LocalDate.fromInput`. Validates, in order: exact `YYYY-MM-DD` format;
 * a real calendar date (month 01–12, the day exists in that month and year,
 * Gregorian leap rules); the year is within 1900 through the current year;
 * the date is not in the future. `today` is supplied by the caller (the
 * device-local date) so the function itself stays deterministic.
 */
export function fromInput(input: unknown, today: LocalDate): Result<LocalDate> {
  if (typeof input !== 'string') {
    return failure('DATE_FORMAT', 'Enter the date as YYYY-MM-DD.');
  }
  const match = ISO_DATE_PATTERN.exec(input);
  if (!match) {
    return failure('DATE_FORMAT', `Enter the date as YYYY-MM-DD (got "${input}").`);
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const roundTrip = formatCivil(civilFromDays(daysFromCivil(y, m, d)));
  if (roundTrip !== input) {
    return failure('DATE_CALENDAR', `"${input}" is not a real calendar date.`);
  }
  if (y < MIN_SUPPORTED_YEAR) {
    return failure('DATE_YEAR_RANGE', 'Dates before 1900 are not supported.');
  }
  if (input > today) {
    return failure('DATE_FUTURE', `Records can't be in the future — today is ${today}.`);
  }
  return { ok: true, value: input as LocalDate };
}

/**
 * Trusted parse for dates that have already passed validation (record dates
 * inside the store). Throws on an invalid date: a date that failed
 * validation can never legitimately reach a derivation, and a loud
 * invariant failure is the honest outcome — never a `NaN` key, never a
 * silent repair (`docs/VALIDATION-SPEC.md` §9).
 */
export function parseLocalDate(date: string): LocalDate {
  if (!isRealCalendarDate(date)) {
    throw new Error(`Invariant violation: "${date}" is not a validated local date.`);
  }
  return date;
}

/** Add whole days to a date using pure calendar arithmetic. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const match = ISO_DATE_PATTERN.exec(date);
  if (!match) {
    throw new Error(`Invariant violation: "${date}" is not a validated local date.`);
  }
  const { y, m, d } = { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
  return formatCivil(civilFromDays(daysFromCivil(y, m, d) + days));
}

/** Whole days from `from` to `to` (positive when `to` is later). Pure
 *  calendar arithmetic — immune to DST, timezone and clock skew. */
export function diffDays(from: LocalDate, to: LocalDate): number {
  const a = ISO_DATE_PATTERN.exec(from);
  const b = ISO_DATE_PATTERN.exec(to);
  if (!a || !b) {
    throw new Error('Invariant violation: diffDays requires validated local dates.');
  }
  return (
    daysFromCivil(Number(b[1]), Number(b[2]), Number(b[3])) -
    daysFromCivil(Number(a[1]), Number(a[2]), Number(a[3]))
  );
}

/**
 * The device-local calendar date of a caller-supplied instant (the device
 * clock — a `Date` or epoch milliseconds). This is the only place the domain
 * observes a clock, and it observes the value it is handed: deterministic
 * calculation functions never call it and always receive `today` explicitly.
 * Record dates never move when the user travels; only "today" does
 * (`docs/CALCULATION-SPEC.md` §2.2).
 */
export function localTodayOf(clock: Date | number): LocalDate {
  const instant = typeof clock === 'number' ? new Date(clock) : clock;
  return formatCivil({
    y: instant.getFullYear(),
    m: instant.getMonth() + 1,
    d: instant.getDate(),
  });
}

/** The year component of a validated date. */
export function yearOf(date: LocalDate): number {
  return Number(date.slice(0, 4));
}
