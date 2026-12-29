/**
 * Gekkabijin — test-only barriers (WO-06A).
 *
 * Deterministic end-to-end synchronization for two timing-sensitive states:
 *
 *  - `__gekkabijinTestSaveBarrier` holds a Save before its storage transaction
 *    starts, so the "Saving…" busy state can be asserted with no sleeps.
 *  - `__gekkabijinTestDraftWriteBarrier` holds a draft autosave write before
 *    its IndexedDB transaction, so a pending autosave from one window can be
 *    released after another window's Save or Discard has committed.
 *
 * The barriers are active only in development/test builds
 * (`import.meta.env.DEV`). In a production build Vite replaces that flag with
 * `false`, so the check returns immediately and the minifier removes the hook
 * code; no test hook is exposed in a production build.
 *
 * The barriers add no network activity, telemetry, persistence or
 * user-visible control. They are not reachable from the application UI.
 */

export interface TestBarrierControl {
  /** True while the next matching operation should wait for `release()`. */
  hold: boolean;
  /** Set by the waiting operation; the test calls it to continue. */
  release: (() => void) | null;
}

declare global {
  interface Window {
    __gekkabijinTestSaveBarrier?: TestBarrierControl;
    __gekkabijinTestDraftWriteBarrier?: TestBarrierControl;
    __gekkabijinTestRecordReadBarrier?: TestBarrierControl;
    __gekkabijinTestDiscardInvalidBarrier?: TestBarrierControl;
    __gekkabijinTestAdoptBarrier?: TestBarrierControl;
    __gekkabijinTestRecordReadComplete?: number;
  }
}

type BarrierName =
  | '__gekkabijinTestSaveBarrier'
  | '__gekkabijinTestDraftWriteBarrier'
  | '__gekkabijinTestRecordReadBarrier'
  | '__gekkabijinTestDiscardInvalidBarrier'
  | '__gekkabijinTestAdoptBarrier';

async function waitAtBarrier(name: BarrierName): Promise<void> {
  if (!import.meta.env.DEV) return;
  if (typeof window === 'undefined') return;
  const control = window[name];
  if (!control || control.hold !== true) return;
  control.hold = false;
  await new Promise<void>((resolve) => {
    control.release = () => {
      control.release = null;
      resolve();
    };
  });
}

/** Wait while a test holds Save in the development build; no-op otherwise. */
export function waitForTestSaveBarrier(): Promise<void> {
  return waitAtBarrier('__gekkabijinTestSaveBarrier');
}

/** Wait while a test holds a draft autosave write in the development build; no-op otherwise. */
export function waitForTestDraftWriteBarrier(): Promise<void> {
  return waitAtBarrier('__gekkabijinTestDraftWriteBarrier');
}

/** Wait while a test holds an authoritative saved-record read in the development build; no-op otherwise. */
export function waitForTestRecordReadBarrier(): Promise<void> {
  return waitAtBarrier('__gekkabijinTestRecordReadBarrier');
}

/** Wait while a test holds an invalid-draft discard in the development build; no-op otherwise. */
export function waitForTestDiscardInvalidBarrier(): Promise<void> {
  return waitAtBarrier('__gekkabijinTestDiscardInvalidBarrier');
}

/** Wait while a test holds a draft adoption in the development build; no-op otherwise. */
export function waitForTestAdoptBarrier(): Promise<void> {
  return waitAtBarrier('__gekkabijinTestAdoptBarrier');
}

/**
 * Development/test-only completion marker for the recovery fencing tests. It
 * runs immediately after the repository record read resolves, so a test can
 * wait deterministically for the pending recovery handler to resume (its
 * continuation runs in the same microtask batch). No-op in production builds.
 */
export function markTestRecordReadComplete(): void {
  if (!import.meta.env.DEV) return;
  if (typeof window === 'undefined') return;
  window.__gekkabijinTestRecordReadComplete = (window.__gekkabijinTestRecordReadComplete ?? 0) + 1;
}
