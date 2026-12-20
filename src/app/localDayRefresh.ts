/**
 * Gekkabijin — local-midnight refresh of "today" (WO-03C, IR-04;
 * `docs/CALCULATION-SPEC.md` §2.2).
 *
 * "Today" is the device-local calendar date. Besides application start and
 * focus / visibility changes, it is recomputed by a timer to the next local
 * midnight. The next midnight is built from the local calendar fields, never
 * by adding a fixed 24 hours, so 23-hour and 25-hour daylight-saving days
 * are handled. After every refresh the next boundary is recalculated.
 */

export interface DayRefreshEnvironment {
  /** The current device clock. */
  readonly now: () => Date;
  /** Schedule a callback after `delayMs`; returns a handle. */
  readonly schedule: (callback: () => void, delayMs: number) => number;
  /** Cancel a scheduled callback. */
  readonly cancel: (handle: number) => void;
}

export interface LocalDayRefresh {
  /** Schedule the first local-midnight boundary. */
  start(): void;
  /** Recompute "today" now and reschedule the next boundary (focus/visibility). */
  refresh(): void;
  /** Cancel any pending timer and ignore late callbacks. */
  stop(): void;
}

/** The next local midnight after `now`, using local calendar fields only. */
export function nextLocalMidnight(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
}

/** Milliseconds from `now` to the next local midnight (never negative). */
export function msUntilNextLocalMidnight(now: Date): number {
  const delay = nextLocalMidnight(now).getTime() - now.getTime();
  return delay > 0 ? delay : 0;
}

/**
 * Create a refresh controller. `onToday` receives the device clock instant;
 * the caller derives the local date from it.
 */
export function createLocalDayRefresh(
  onToday: (now: Date) => void,
  env: DayRefreshEnvironment,
): LocalDayRefresh {
  let handle: number | null = null;
  let stopped = false;

  function clearPending(): void {
    if (handle !== null) {
      env.cancel(handle);
      handle = null;
    }
  }

  function schedule(): void {
    if (stopped) return;
    clearPending();
    const now = env.now();
    handle = env.schedule(() => {
      handle = null;
      if (stopped) return;
      onToday(env.now());
      schedule();
    }, msUntilNextLocalMidnight(now));
  }

  return {
    start(): void {
      stopped = false;
      schedule();
    },
    refresh(): void {
      if (stopped) return;
      onToday(env.now());
      schedule();
    },
    stop(): void {
      stopped = true;
      clearPending();
    },
  };
}

/** The browser timer environment used by the application. */
export function browserDayRefreshEnvironment(): DayRefreshEnvironment {
  return {
    now: () => new Date(),
    schedule: (callback, delayMs) => window.setTimeout(callback, delayMs),
    cancel: (handle) => window.clearTimeout(handle),
  };
}
