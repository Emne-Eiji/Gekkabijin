import { afterEach, describe, expect, it } from 'vitest';
import { localTodayOf } from '../../src/domain/localDate';
import {
  createLocalDayRefresh,
  msUntilNextLocalMidnight,
  nextLocalMidnight,
  type DayRefreshEnvironment,
} from '../../src/app/localDayRefresh';

const originalZone = process.env.TZ;

afterEach(() => {
  process.env.TZ = originalZone;
});

function inZone<T>(zone: string, fn: () => T): T {
  process.env.TZ = zone;
  return fn();
}

interface FakeTimers {
  readonly env: DayRefreshEnvironment;
  readonly active: () => number;
  setNow(date: Date): void;
  advanceTo(date: Date): void;
}

function fakeTimers(start: Date): FakeTimers {
  let now = start;
  let nextHandle = 1;
  const timers = new Map<number, { at: number; callback: () => void }>();
  return {
    env: {
      now: () => now,
      schedule: (callback, delayMs) => {
        const handle = nextHandle += 1;
        timers.set(handle, { at: now.getTime() + delayMs, callback });
        return handle;
      },
      cancel: (handle) => {
        timers.delete(handle);
      },
    },
    active: () => timers.size,
    setNow: (date) => {
      now = date;
    },
    advanceTo: (date) => {
      now = date;
      const due = [...timers.entries()]
        .filter(([, timer]) => timer.at <= now.getTime())
        .sort((a, b) => a[1].at - b[1].at);
      for (const [handle, timer] of due) {
        if (!timers.has(handle)) continue;
        timers.delete(handle);
        timer.callback();
      }
    },
  };
}

const HOUR = 60 * 60 * 1000;

describe('local-midnight calculation (WO-03C, IR-04)', () => {
  it('finds the next local midnight from a normal day', () => {
    process.env.TZ = 'UTC';
    const now = new Date(2026, 11, 19, 13, 45, 12, 345);
    const next = nextLocalMidnight(now);
    expect([next.getFullYear(), next.getMonth(), next.getDate()]).toEqual([2026, 11, 20]);
    expect([next.getHours(), next.getMinutes(), next.getSeconds(), next.getMilliseconds()]).toEqual([0, 0, 0, 0]);
    expect(msUntilNextLocalMidnight(now)).toBe(next.getTime() - now.getTime());
  });

  it('handles a month and year boundary', () => {
    process.env.TZ = 'UTC';
    const now = new Date(2026, 11, 31, 23, 59, 59, 500);
    const next = nextLocalMidnight(now);
    expect([next.getFullYear(), next.getMonth(), next.getDate()]).toEqual([2027, 0, 1]);
    expect(msUntilNextLocalMidnight(now)).toBe(500);
  });

  it('handles leap-day and non-leap February boundaries', () => {
    process.env.TZ = 'UTC';
    const leap = nextLocalMidnight(new Date(2028, 1, 28, 12, 0, 0));
    expect([leap.getFullYear(), leap.getMonth(), leap.getDate()]).toEqual([2028, 1, 29]);
    const nonLeap = nextLocalMidnight(new Date(2027, 1, 28, 12, 0, 0));
    expect([nonLeap.getFullYear(), nonLeap.getMonth(), nonLeap.getDate()]).toEqual([2027, 2, 1]);
  });

  it('handles a 23-hour spring-forward local day', () => {
    inZone('America/New_York', () => {
      // 2026-03-08 is the US spring-forward day in New York.
      const startOfDay = new Date(2026, 2, 8, 0, 0, 0, 0);
      const next = nextLocalMidnight(startOfDay);
      expect(next.getDate()).toBe(9);
      expect(next.getHours()).toBe(0);
      expect(next.getTime() - startOfDay.getTime()).toBe(23 * HOUR);
      expect(msUntilNextLocalMidnight(startOfDay)).toBe(23 * HOUR);
    });
  });

  it('handles a 25-hour fall-back local day', () => {
    inZone('America/New_York', () => {
      // 2026-11-01 is the US fall-back day in New York.
      const startOfDay = new Date(2026, 10, 1, 0, 0, 0, 0);
      const next = nextLocalMidnight(startOfDay);
      expect(next.getDate()).toBe(2);
      expect(next.getHours()).toBe(0);
      expect(next.getTime() - startOfDay.getTime()).toBe(25 * HOUR);
      expect(msUntilNextLocalMidnight(startOfDay)).toBe(25 * HOUR);
    });
  });
});

describe('local-midnight scheduler (WO-03C, IR-04)', () => {
  it('updates a visible tab when the local date changes at midnight and reschedules', () => {
    process.env.TZ = 'UTC';
    const timers = fakeTimers(new Date(2026, 11, 19, 23, 59, 59, 0));
    const seen: string[] = [];
    const controller = createLocalDayRefresh((now) => seen.push(localTodayOf(now)), timers.env);
    controller.start();
    expect(timers.active()).toBe(1);
    expect(seen).toEqual([]);

    // One second later the timer fires at local midnight.
    timers.advanceTo(new Date(2026, 11, 20, 0, 0, 0, 0));
    expect(seen).toEqual(['2026-12-20']);
    // The next boundary is recalculated and scheduled.
    expect(timers.active()).toBe(1);
    timers.advanceTo(new Date(2026, 11, 21, 0, 0, 0, 0));
    expect(seen).toEqual(['2026-12-20', '2026-12-21']);
    controller.stop();
    expect(timers.active()).toBe(0);
  });

  it('recomputes the date and reschedules on focus/visibility refresh without duplicate timers', () => {
    process.env.TZ = 'UTC';
    const timers = fakeTimers(new Date(2026, 11, 19, 12, 0, 0, 0));
    const seen: string[] = [];
    const controller = createLocalDayRefresh((now) => seen.push(localTodayOf(now)), timers.env);
    controller.start();
    expect(timers.active()).toBe(1);

    // The device clock moves (for example after a clock or timezone change).
    timers.setNow(new Date(2026, 11, 22, 9, 30, 0, 0));
    controller.refresh();
    expect(seen).toEqual(['2026-12-22']);
    expect(timers.active()).toBe(1);

    controller.refresh();
    controller.refresh();
    expect(seen).toEqual(['2026-12-22', '2026-12-22', '2026-12-22']);
    // Old timers were cancelled; only one midnight boundary is pending.
    expect(timers.active()).toBe(1);

    timers.advanceTo(new Date(2026, 11, 23, 0, 0, 0, 0));
    expect(seen[seen.length - 1]).toBe('2026-12-23');
    controller.stop();
  });

  it('cleans up the timer on unmount and ignores late callbacks', () => {
    process.env.TZ = 'UTC';
    const timers = fakeTimers(new Date(2026, 11, 19, 23, 59, 59, 0));
    const seen: string[] = [];
    const controller = createLocalDayRefresh((now) => seen.push(localTodayOf(now)), timers.env);
    controller.start();
    controller.stop();
    expect(timers.active()).toBe(0);
    timers.advanceTo(new Date(2026, 11, 20, 0, 0, 1, 0));
    expect(seen).toEqual([]);
    controller.refresh();
    expect(seen).toEqual([]);
  });

  it('schedules across a year boundary', () => {
    process.env.TZ = 'UTC';
    const timers = fakeTimers(new Date(2026, 11, 31, 23, 59, 0, 0));
    const seen: string[] = [];
    const controller = createLocalDayRefresh((now) => seen.push(localTodayOf(now)), timers.env);
    controller.start();
    timers.advanceTo(new Date(2027, 0, 1, 0, 0, 0, 0));
    expect(seen).toEqual(['2027-01-01']);
    controller.stop();
  });
});
