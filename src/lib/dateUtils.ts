/**
 * Gekkabijin — display and calendar helpers (Stage D, WO-03).
 *
 * `docs/ARCHITECTURE.md` §4 dispositions this module as **Extend**: the
 * existing local-midnight approach is preserved, but the date handling now
 * goes through the domain's validating `LocalDate`. The baseline's
 * `parseISODate` accepted any string, so an unparseable value flowed
 * through and became the literal key `NaN-NaN-NaN` — the weakest point of
 * the original skeleton (`docs/VALIDATION-SPEC.md` §9). That is closed
 * here: a non-date is an invariant violation, never a silent key.
 *
 * Day arithmetic is delegated to the domain, which uses pure
 * proleptic-Gregorian calendar arithmetic and therefore cannot observe DST
 * or a timezone.
 */

import {
  addDays as domainAddDays,
  diffDays as domainDiffDays,
  isRealCalendarDate,
  parseLocalDate,
  type LocalDate,
} from '../domain';

/** Parse a validated `YYYY-MM-DD` into a local-midnight `Date` for display. */
export function parseISODate(iso: string): Date {
  if (!isRealCalendarDate(iso)) {
    throw new Error(`Invariant violation: "${iso}" is not a validated local date.`);
  }
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Format a `Date` as a local calendar date. */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Add whole days to a calendar date. Pure calendar arithmetic. */
export function addDays(iso: string, days: number): string {
  return domainAddDays(parseLocalDate(iso), days);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: string, to: string): number {
  return domainDiffDays(parseLocalDate(from), parseLocalDate(to));
}

/** The first calendar date of a month. */
export function startOfMonthISO(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;
}

/** The number of days in a month (leap-year aware, timezone independent). */
export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/** "Monday, November 29, 2026" */
export function formatLongDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

/** "Nov 29" */
export function formatShortDate(iso: string): string {
  return parseISODate(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/** "November 2026" */
export function formatMonthYear(year: number, monthIndex: number): string {
  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "Nov 29 – Dec 3", collapsed to "Nov 29–3" inside one month. */
export function formatRange(startISO: string, endISO: string): string {
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    return `${start.toLocaleDateString('en-US', { month: 'short' })} ${start.getDate()}–${end.getDate()}`;
  }
  return `${formatShortDate(startISO)} – ${formatShortDate(endISO)}`;
}

/** A validated local date, for call sites that already hold one. */
export function asLocalDate(iso: string): LocalDate {
  return parseLocalDate(iso);
}
