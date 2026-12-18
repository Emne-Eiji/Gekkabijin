import { afterEach, describe, expect, it } from 'vitest';
import {
  MIN_SUPPORTED_YEAR,
  addDays,
  diffDays,
  fromInput,
  isRealCalendarDate,
  localTodayOf,
  parseLocalDate,
  yearOf,
} from '../../src/domain/localDate';

// Independently authored expectations, transcribed from the approved rules:
// docs/VALIDATION-SPEC.md §2 (date validation) and docs/CALCULATION-SPEC.md
// §2 (time semantics) and §7 (calendar sanity).

const TODAY = parseLocalDate('2026-12-01');

describe('LocalDate.fromInput — the single validating constructor', () => {
  it.each([
    ['2026-11-02', true],
    ['2026-01-01', true],
    ['2026-12-01', true], // today itself is accepted
    ['2026-02-28', true],
    ['2024-02-29', true], // leap year divisible by 4
    ['2000-02-29', true], // century divisible by 400
    ['1900-01-01', true], // the earliest supported date
  ])('accepts %s', (input, expected) => {
    const result = fromInput(input, TODAY);
    expect(result.ok).toBe(expected);
  });

  it.each([
    // Format rules (VALIDATION-SPEC §2 row 1).
    ['2026/11/02', 'DATE_FORMAT'],
    ['2026-11-2', 'DATE_FORMAT'],
    ['26-11-02', 'DATE_FORMAT'],
    ['', 'DATE_FORMAT'],
    ['2026-1102', 'DATE_FORMAT'],
    ['20261102', 'DATE_FORMAT'],
    // Calendar rules (row 2 and 3; century leap row 4).
    ['2026-02-30', 'DATE_CALENDAR'],
    ['2027-02-29', 'DATE_CALENDAR'],
    ['2100-02-29', 'DATE_CALENDAR'],
    ['1900-02-29', 'DATE_CALENDAR'],
    ['2026-04-31', 'DATE_CALENDAR'],
    ['2026-13-01', 'DATE_CALENDAR'],
    ['2026-00-10', 'DATE_CALENDAR'],
    ['2026-11-00', 'DATE_CALENDAR'],
    // Year range (row 5).
    ['1899-12-31', 'DATE_YEAR_RANGE'],
    // Future (row 6).
    ['2026-12-02', 'DATE_FUTURE'],
    ['2026-12-31', 'DATE_FUTURE'],
    ['2027-01-01', 'DATE_FUTURE'],
  ])('rejects %s with %s', (input, code) => {
    const result = fromInput(input, TODAY);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe(code);
    }
  });

  it('rejects non-string input with DATE_FORMAT, never a NaN', () => {
    for (const input of [null, undefined, 20261102, Number.NaN, {}, []]) {
      const result = fromInput(input, TODAY);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('DATE_FORMAT');
    }
  });

  it('never repairs: a rejected value yields no value at all', () => {
    const result = fromInput('2026-2-28', TODAY);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error('unreachable');
  });

  it('accepts a date exactly on today but not one day later', () => {
    expect(fromInput('2026-12-01', TODAY).ok).toBe(true);
    expect(fromInput('2026-12-02', TODAY).ok).toBe(false);
  });
});

describe('calendar arithmetic — pure (y, m, d) integer arithmetic', () => {
  it.each([
    // Independent hand-computed expectations.
    ['2026-11-02', 28, '2026-11-30'],
    ['2026-11-02', 33, '2026-12-05'],
    ['2026-11-30', 1, '2026-12-01'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-01-01', -1, '2025-12-31'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2024-03-01', -1, '2024-02-29'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2027-02-28', 1, '2027-03-01'],
    ['1900-02-28', 1, '1900-03-01'],
    ['2000-02-28', 1, '2000-02-29'],
    ['2026-01-01', 365, '2027-01-01'],
    ['2024-01-01', 366, '2025-01-01'],
  ])('addDays(%s, %i) = %s', (date, days, expected) => {
    expect(addDays(parseLocalDate(date), days)).toBe(expected);
  });

  it.each([
    ['2026-11-30', '2026-12-01', 1],
    ['2026-11-02', '2026-11-02', 0],
    ['2026-12-01', '2026-11-30', -1],
    ['2026-01-01', '2026-12-31', 364],
    ['2024-02-28', '2024-03-01', 2],
    ['2023-02-28', '2023-03-01', 1],
    ['2026-09-21', '2026-10-19', 28],
    ['2026-06-01', '2026-06-29', 28],
  ])('diffDays(%s, %s) = %i', (from, to, expected) => {
    expect(diffDays(parseLocalDate(from), parseLocalDate(to))).toBe(expected);
  });

  it('addDays and diffDays round-trip across month and year boundaries', () => {
    for (const [base, span] of [
      ['2026-11-02', 33],
      ['2026-12-31', 400],
      ['2028-02-28', 2],
    ] as const) {
      const start = parseLocalDate(base);
      const later = addDays(start, span);
      expect(diffDays(start, later)).toBe(span);
      expect(diffDays(later, start)).toBe(-span);
    }
  });
});

describe('isRealCalendarDate — structural validation', () => {
  it.each([
    ['2026-11-02', true],
    ['2000-02-29', true],
    ['2026-02-30', false],
    ['2100-02-29', false],
    ['1900-02-29', false],
    ['2026-13-01', false],
    ['1899-12-31', false],
    ['2026-11-2', false],
    ['not-a-date', false],
    ['', false],
  ])('isRealCalendarDate(%s) = %s', (input, expected) => {
    expect(isRealCalendarDate(input)).toBe(expected);
  });

  it('supports exactly the documented year floor', () => {
    expect(yearOf(parseLocalDate('1900-01-01'))).toBe(MIN_SUPPORTED_YEAR);
  });
});

describe('parseLocalDate — the trusted internal parse', () => {
  it('returns the same string, typed, for a valid date', () => {
    expect(parseLocalDate('2026-06-01')).toBe('2026-06-01');
  });

  it('throws loudly on an invalid date — never a NaN key', () => {
    expect(() => parseLocalDate('2026-02-30')).toThrow(/Invariant violation/);
    expect(() => parseLocalDate('NaN-NaN-NaN')).toThrow(/Invariant violation/);
    expect(() => parseLocalDate('2026/11/02')).toThrow(/Invariant violation/);
  });
});

describe('localTodayOf — device-local today semantics', () => {
  // The ambient timezone must never decide an expected value: the suite is
  // run on developer machines in many zones, and a hand-computed expectation
  // that silently assumes UTC is a false failure (WO-03 baseline fix).
  const originalZone = process.env.TZ;

  afterEach(() => {
    process.env.TZ = originalZone;
  });

  it('derives the local calendar date of an explicit instant', () => {
    // 2026-12-01T23:30Z is 2026-12-01 in UTC but already 2026-12-02 in
    // Asia/Tokyo; the expected values are hand-computed per zone and the
    // zones are set explicitly.
    const instant = new Date('2026-12-01T23:30:00Z');
    process.env.TZ = 'UTC';
    expect(localTodayOf(instant)).toBe('2026-12-01');
    process.env.TZ = 'Asia/Tokyo';
    expect(localTodayOf(instant)).toBe('2026-12-02');
  });

  it('accepts an epoch-milliseconds instant', () => {
    // Local noon is the same calendar date in every timezone, so this
    // expectation holds wherever the suite runs.
    const localNoon = new Date(2026, 11, 1, 12, 0, 0);
    expect(localTodayOf(localNoon.getTime())).toBe('2026-12-01');
  });

  it('never observes the clock on its own — it is the only clock seam', () => {
    // The function is pure in its argument: the same instant always yields
    // the same local date in the same zone.
    const instant = new Date('2026-12-01T00:00:00Z');
    expect(localTodayOf(instant)).toBe(localTodayOf(new Date(instant.getTime())));
  });
});

describe('ISO string ordering', () => {
  it('orders LocalDate values chronologically under plain comparison', () => {
    const a = parseLocalDate('2026-02-28');
    const b = parseLocalDate('2026-03-01');
    const c = parseLocalDate('2027-01-01');
    expect(a < b).toBe(true);
    expect(b < c).toBe(true);
    expect(c > a).toBe(true);
  });
});
