import { describe, expect, it } from 'vitest';
import { createAcknowledgementGate } from '../../src/app/onboardingAcknowledgement';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('first-use acknowledgement gate (WO-03C, IR-01)', () => {
  it('reports success only after the preference write succeeds', async () => {
    let writes = 0;
    const gate = createAcknowledgementGate(async () => {
      writes += 1;
      return true;
    });
    await expect(gate.save()).resolves.toBe(true);
    expect(writes).toBe(1);
  });

  it('reports failure when the preference write fails and allows a retry', async () => {
    let writes = 0;
    let shouldSucceed = false;
    const gate = createAcknowledgementGate(async () => {
      writes += 1;
      return shouldSucceed;
    });
    await expect(gate.save()).resolves.toBe(false);
    expect(writes).toBe(1);

    shouldSucceed = true;
    await expect(gate.save()).resolves.toBe(true);
    expect(writes).toBe(2);
  });

  it('treats a rejected write as failure', async () => {
    const gate = createAcknowledgementGate(async () => {
      throw new Error('write aborted');
    });
    await expect(gate.save()).resolves.toBe(false);
  });

  it('prevents duplicate activation: a pending save is shared and starts no second write', async () => {
    let writes = 0;
    const gateDeferred = deferred<boolean>();
    const gate = createAcknowledgementGate(() => {
      writes += 1;
      return gateDeferred.promise;
    });
    const first = gate.save();
    const second = gate.save();
    const third = gate.save();
    expect(writes).toBe(1);
    expect(second).toBe(first);
    expect(third).toBe(first);

    gateDeferred.resolve(true);
    await expect(Promise.all([first, second, third])).resolves.toEqual([true, true, true]);
    expect(writes).toBe(1);
  });
});
