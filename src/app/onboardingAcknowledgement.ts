/**
 * Gekkabijin — first-use acknowledgement persistence gate (WO-03C, IR-01).
 *
 * The acknowledgement is written to IndexedDB asynchronously. This small
 * controller makes sure only one write is in flight at a time: a duplicate
 * activation while saving returns the same pending result and starts no
 * second write. A failed write releases the gate so the user can retry.
 */

export interface AcknowledgementGate {
  /**
   * Run one acknowledgement write. Returns `true` only when the authoritative
   * IndexedDB write succeeded. While a write is pending, further calls return
   * the same pending promise and start no new write.
   */
  save(): Promise<boolean>;
}

export function createAcknowledgementGate(savePreference: () => Promise<boolean>): AcknowledgementGate {
  let inFlight: Promise<boolean> | null = null;
  return {
    save(): Promise<boolean> {
      if (inFlight !== null) return inFlight;
      const pending = (async () => {
        try {
          return await savePreference();
        } catch {
          return false;
        } finally {
          inFlight = null;
        }
      })();
      inFlight = pending;
      return pending;
    },
  };
}
