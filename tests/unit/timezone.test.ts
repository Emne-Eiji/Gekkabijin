import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addDays, diffDays, localTodayOf, parseLocalDate } from '../../src/domain/localDate';
import { estimate } from '../../src/domain/estimate';

// Date and time behaviour per docs/TEST-PLAN.md §5 (DT-03 … DT-09): DST
// transitions in both hemispheres, half-hour offset zones, UTC+14/UTC−11,
// date-line travel. The suite switches process.env.TZ at runtime — Node
// re-reads it — and restores the original value afterwards. The assertions
// check the offsets and local dates each zone produces, so they pass only
// if the switch takes effect.

const originalZone = process.env.TZ;

beforeEach(() => {
  // Vitest runs each test file in its own process; per-test switching
  // requires process.env.TZ to change before any Date construction.
});

afterEach(() => {
  process.env.TZ = originalZone;
});

function inZone<T>(zone: string, fn: () => T): T {
  process.env.TZ = zone;
  return fn();
}

describe('DT-03/DT-04 — DST transitions never change calendar arithmetic', () => {
  // Arithmetic is pure (y, m, d) integer arithmetic: it cannot observe DST.
  // The test proves invariance by running identical operations while the
  // process zone covers both northern and southern DST transitions.
  const cases: ReadonlyArray<[string, number, number, string]> = [
    ['2026-03-07', 28, 28, '2026-04-04'], // spans the 2026-03-08 US spring-forward
    ['2026-11-01', 7, 7, '2026-11-08'], // spans the 2026-11-01 US fall-back
    ['2026-10-04', 3, 3, '2026-10-07'], // spans the 2026-10-04 AU/NZ spring-forward
    ['2026-04-05', 3, 3, '2026-04-08'], // spans the 2026-04-05 AU/NZ fall-back
  ];

  it('produces identical results in every zone', () => {
    for (const zone of ['UTC', 'America/New_York', 'Australia/Sydney', 'Australia/Lord_Howe', 'Asia/Kolkata']) {
      process.env.TZ = zone;
      for (const [from, days, back, to] of cases) {
        const start = parseLocalDate(from);
        expect(addDays(start, days)).toBe(to);
        expect(diffDays(start, addDays(start, days))).toBe(days);
        expect(diffDays(addDays(start, days), start)).toBe(-days);
        expect(diffDays(start, addDays(start, -back))).toBe(-back);
      }
    }
  });

  it('the estimate is identical in every zone (DST-immune derivation)', () => {
    for (const zone of ['UTC', 'America/New_York', 'Australia/Sydney', 'Australia/Lord_Howe']) {
      process.env.TZ = zone;
      const anchor = parseLocalDate('2026-11-02');
      const result = estimate([26, 28, 29, 31, 33, 34], anchor);
      if (result.status !== 'estimate') throw new Error('unreachable');
      expect([result.windowStart, result.centreDate, result.windowEnd]).toEqual([
        '2026-11-30',
        '2026-12-02',
        '2026-12-05',
      ]);
    }
  });
});

describe('DT-05/DT-06 — half-hour offsets and the date line', () => {
  it('the same instant falls on different local dates across UTC+14 and UTC−11', () => {
    // 2026-12-01T23:30Z is 2026-12-02 in Kiritimati (UTC+14) and 2026-12-01
    // in Pago Pago (UTC−11); hand-computed expectations per zone.
    const instant = new Date('2026-12-01T23:30:00Z');
    expect(inZone('Pacific/Kiritimati', () => localTodayOf(instant))).toBe('2026-12-02');
    expect(inZone('Pacific/Pago_Pago', () => localTodayOf(instant))).toBe('2026-12-01');
    expect(inZone('UTC', () => localTodayOf(instant))).toBe('2026-12-01');
  });

  it('half-hour offset zones derive their local date correctly', () => {
    const instant = new Date('2026-12-01T18:30:00Z');
    expect(inZone('Asia/Kolkata', () => localTodayOf(instant))).toBe('2026-12-02'); // UTC+5:30
    // Lord Howe in December is on its 30-minute-shifted DST offset (UTC+11).
    expect(inZone('Australia/Lord_Howe', () => localTodayOf(instant))).toBe('2026-12-02');
    const lordHoweWinter = new Date('2026-06-01T02:30:00Z'); // winter: UTC+10:30
    expect(inZone('Australia/Lord_Howe', () => localTodayOf(lordHoweWinter))).toBe('2026-06-01');
  });

  it('date-line travel moves only today, never record dates (DT-09)', () => {
    const instant = new Date('2026-12-01T23:30:00Z');
    const todayWest = inZone('Pacific/Pago_Pago', () => localTodayOf(instant));
    const todayEast = inZone('Pacific/Kiritimati', () => localTodayOf(instant));
    expect(todayEast > todayWest).toBe(true);
    // A record stays on its calendar date in every zone.
    const record = parseLocalDate('2026-11-30');
    for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'UTC']) {
      process.env.TZ = zone;
      expect(addDays(record, 1)).toBe('2026-12-01');
      expect(diffDays(record, parseLocalDate('2026-12-01'))).toBe(1);
    }
  });
});

describe('DT-07 — leap days and century rules under every zone', () => {
  it('the calendar rules hold identically', () => {
    for (const zone of ['UTC', 'America/New_York', 'Asia/Tokyo', 'Australia/Lord_Howe']) {
      process.env.TZ = zone;
      expect(addDays(parseLocalDate('2028-02-28'), 1)).toBe('2028-02-29');
      expect(addDays(parseLocalDate('2027-02-28'), 1)).toBe('2027-03-01');
      expect(addDays(parseLocalDate('2100-02-28'), 1)).toBe('2100-03-01');
      expect(addDays(parseLocalDate('2000-02-28'), 1)).toBe('2000-02-29');
    }
  });
});

describe('DT-01 — the local-midnight seam', () => {
  it('localTodayOf reads the local calendar fields, not UTC ones', () => {
    // 2026-12-02T02:00Z is still 2026-12-01 in New York (UTC−5, standard
    // time) but 2026-12-02 in Tokyo (UTC+9).
    const instant = new Date('2026-12-02T02:00:00Z');
    expect(inZone('America/New_York', () => localTodayOf(instant))).toBe('2026-12-01');
    expect(inZone('Asia/Tokyo', () => localTodayOf(instant))).toBe('2026-12-02');
  });
});
