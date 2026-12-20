import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { loadInitialState } from '../../src/app/initialLoad';
import type { QuarantinedRecord, Repository } from '../../src/storage/contract';
import { createIndexedDbRepository } from '../../src/storage/indexedDbRepository';
import { RECORDS_STORE } from '../../src/storage/schema';

const LOCAL_NOON = new Date(2026, 11, 19, 12, 0, 0);

function rawOpen(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function rawPut(db: IDBDatabase, storeName: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

describe('WO-03C-F — IR-05 initialization ordering', () => {
  it('keeps a quarantine entry discovered by the initial loadAll after initialization finishes', async () => {
    const factory = new IDBFactory();
    const name = 'ir05-init-race';
    const repo = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });

    // The repository returns the quarantine snapshot taken by the open
    // inspection, then another connection writes a corrupt record before the
    // initial loadAll() runs. The open snapshot is therefore empty, and
    // loadAll() discovers the record and publishes the updated list through
    // the quarantine subscription. This is deterministic: no sleeps and no
    // timing assumptions are used.
    let openSnapshot: readonly QuarantinedRecord[] | undefined;
    let injected = false;
    const racingRepo: Repository = {
      ...repo,
      async open() {
        const opened = await repo.open();
        if (opened.ok && !injected) {
          injected = true;
          openSnapshot = opened.value.quarantined;
          const raw = await rawOpen(factory, name);
          await rawPut(raw, RECORDS_STORE, { date: '2026-12-01', bleeding: { classification: 'not-a-state' } });
          raw.close();
        }
        return opened;
      },
    };

    const notifications: (readonly QuarantinedRecord[])[] = [];
    let appQuarantined: readonly QuarantinedRecord[] = [];

    // Same ordering as AppState: initialization starts, then the quarantine
    // subscription is registered while open() is still pending.
    const loading = loadInitialState(racingRepo);
    const unsubscribe = racingRepo.subscribeQuarantine((list) => {
      notifications.push(list);
      appQuarantined = list;
    });

    const result = await loading;
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // AppState assigns the application state from the initialization result
    // after the initial reads complete.
    appQuarantined = result.value.quarantined;

    // The open inspection produced the earlier empty snapshot.
    expect(openSnapshot).toEqual([]);

    // loadAll() discovered the corrupt record and emitted the updated list.
    expect(notifications.length).toBeGreaterThanOrEqual(2);
    expect(notifications[0]).toEqual([]);
    expect(notifications[notifications.length - 1]?.map((item) => item.date)).toEqual(['2026-12-01']);

    // Initialization finishes with the authoritative list, and the application
    // quarantine state (the Settings data source) keeps the new entry.
    expect(result.value.quarantined.map((item) => item.date)).toEqual(['2026-12-01']);
    expect(appQuarantined.map((item) => item.date)).toEqual(['2026-12-01']);
    expect(repo.getQuarantined()).toEqual(result.value.quarantined);

    // The corrupt record stays excluded from trusted reads.
    expect(result.value.records).toEqual([]);

    // Repeated reads create no duplicate quarantine entries or notifications.
    const notificationCount = notifications.length;
    const firstAgain = await repo.loadAll();
    const secondAgain = await repo.loadAll();
    expect(firstAgain.ok).toBe(true);
    expect(secondAgain.ok).toBe(true);
    expect(notifications.length).toBe(notificationCount);
    expect(appQuarantined.map((item) => item.date)).toEqual(['2026-12-01']);
    expect(repo.getQuarantined()).toHaveLength(1);

    unsubscribe();
    repo.close();
  });
});
