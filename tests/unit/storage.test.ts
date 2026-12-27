import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory, IDBObjectStore as FakeIDBObjectStore } from 'fake-indexeddb';
import type { DayRecord } from '../../src/domain';
import type { DeletionStatus, QuarantinedRecord, Repository, StoredPreferences } from '../../src/storage/contract';
import { DEFAULT_PREFERENCES } from '../../src/storage/contract';
import { createIndexedDbRepository } from '../../src/storage/indexedDbRepository';
import {
  DATABASE_NAME,
  DRAFT_META_STORE,
  DRAFTS_STORE,
  PREFERENCES_KEY,
  PREFERENCES_STORE,
  RECORDS_STORE,
  SCHEMA_VERSION,
  runMigrations,
} from '../../src/storage/schema';

const LOCAL_NOON = new Date(2026, 11, 19, 12, 0, 0);

function record(date: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date, ...extra } as DayRecord;
}

async function freshRepository(
  options: { factory?: IDBFactory; name?: string; clock?: () => Date } = {},
): Promise<{ repo: Repository; factory: IDBFactory; name: string }> {
  const factory = options.factory ?? new IDBFactory();
  const name = options.name ?? `gekkabijin-test-${Math.random().toString(36).slice(2)}`;
  const repo = createIndexedDbRepository({
    factory,
    name,
    clock: options.clock ?? (() => LOCAL_NOON),
  });
  const opened = await repo.open();
  expect(opened.ok).toBe(true);
  return { repo, factory, name };
}

function rawOpen(factory: IDBFactory, name: string, version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, version);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RECORDS_STORE)) db.createObjectStore(RECORDS_STORE, { keyPath: 'date' });
      if (!db.objectStoreNames.contains(PREFERENCES_STORE)) {
        db.createObjectStore(PREFERENCES_STORE, { keyPath: 'key' });
      }
    };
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

function waitForDeletionState(repo: Repository, state: DeletionStatus['state'], timeoutMs = 1000): Promise<DeletionStatus> {
  if (repo.getDeletionStatus().state === state) return Promise.resolve(repo.getDeletionStatus());
  return new Promise((resolve, reject) => {
    let unsubscribe: () => void = () => {};
    const timer = setTimeout(() => {
      unsubscribe();
      reject(new Error(`Timed out waiting for deletion state ${state}; current state is ${repo.getDeletionStatus().state}`));
    }, timeoutMs);
    unsubscribe = repo.subscribeDeletion((status) => {
      if (status.state !== state) return;
      clearTimeout(timer);
      unsubscribe();
      resolve(status);
    });
  });
}

async function waitForCondition(predicate: () => boolean, timeoutMs = 1000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for condition');
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

function fakeDeleteRequest(withError = false): IDBOpenDBRequest {
  const request = {
    onsuccess: null,
    onerror: null,
    onblocked: null,
    error: withError ? Object.assign(new Error('Delete request failed'), { name: 'UnknownError' }) : null,
  };
  return request as unknown as IDBOpenDBRequest;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('IndexedDB repository — schema and lifecycle', () => {
  it('opens a fresh database at the current schema version with an empty store', async () => {
    const { repo } = await freshRepository();
    const reopened = await repo.open();
    expect(reopened.ok).toBe(true);
    if (reopened.ok) {
      expect(reopened.value.version).toBe(SCHEMA_VERSION);
      expect(reopened.value.recordCount).toBe(0);
      expect(reopened.value.quarantined).toEqual([]);
    }
    repo.close();
  });

  it('applies the ordered migration steps from version 0 to the current version', async () => {
    const factory = new IDBFactory();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open('migration-test', SCHEMA_VERSION);
      request.onupgradeneeded = (event) => {
        try {
          runMigrations(request.result, event.oldVersion, event.newVersion ?? SCHEMA_VERSION, request.transaction);
        } catch (error) {
          reject(error);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    expect(db.version).toBe(SCHEMA_VERSION);
    expect(Array.from(db.objectStoreNames).sort()).toEqual(
      [DRAFT_META_STORE, DRAFTS_STORE, PREFERENCES_STORE, RECORDS_STORE].sort(),
    );
    db.close();
  });

  it('migrates a version 1 preferences row to version 2 without losing values', async () => {
    const factory = new IDBFactory();
    const name = 'migration-v1-to-v2';
    const raw = await rawOpen(factory, name, 1);
    await rawPut(raw, RECORDS_STORE, { date: '2026-12-01', journal: { notes: 'kept' } });
    await rawPut(raw, PREFERENCES_STORE, {
      key: PREFERENCES_KEY,
      value: {
        theme: 'dark',
        showEstimates: false,
        answers: {},
        presentations: {},
        reminderDismissals: ['open:2026-12-01'],
      },
    });
    raw.close();

    const repo = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const opened = await repo.open();
    expect(opened.ok).toBe(true);
    if (opened.ok) {
      expect(opened.value.version).toBe(SCHEMA_VERSION);
      expect(opened.value.recordCount).toBe(1);
    }
    const loaded = await repo.loadPreferences();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.value.theme).toBe('dark');
      expect(loaded.value.showEstimates).toBe(false);
      expect(loaded.value.onboardingAcknowledged).toBe(false);
      expect(loaded.value.reminderDismissals).toEqual(['open:2026-12-01']);
    }
    const records = await repo.loadAll();
    expect(records.ok && records.value[0]?.journal?.notes).toBe('kept');
    repo.close();
  });

  it('reports an unknown migration step instead of skipping it', () => {
    const fakeDb = { objectStoreNames: { contains: () => false } } as unknown as IDBDatabase;
    expect(() => runMigrations(fakeDb, 3, 5, null)).toThrow(/schema version 4/);
  });

  it('refuses the version 2 migration without an upgrade transaction', () => {
    const fakeDb = { objectStoreNames: { contains: () => false } } as unknown as IDBDatabase;
    expect(() => runMigrations(fakeDb, 1, 2, null)).toThrow(/active upgrade transaction/);
  });

  it('does not downgrade a database written by a newer schema version', async () => {
    const factory = new IDBFactory();
    const name = 'newer-schema';
    const raw = await rawOpen(factory, name, SCHEMA_VERSION + 5);
    raw.close();
    const repo = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const result = await repo.open();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('STORAGE_VERSION_TOO_NEW');
    // The newer database is untouched.
    const check = await rawOpen(factory, name);
    expect(check.version).toBe(SCHEMA_VERSION + 5);
    check.close();
  });

  it('reports unavailable storage when no IndexedDB factory exists', async () => {
    const repo = createIndexedDbRepository({ factory: null });
    const result = await repo.open();
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('STORAGE_UNAVAILABLE');
  });

  it('uses the default database name', () => {
    expect(DATABASE_NAME).toBe('gekkabijin');
  });
});

describe('IndexedDB repository — records', () => {
  it('creates a record, stamps updatedAt and loads it back ordered by date', async () => {
    const { repo } = await freshRepository();
    const created = await repo.putRecord(record('2026-12-02', { bleeding: { classification: 'menstrual' } }), 'create');
    expect(created.ok).toBe(true);
    if (created.ok) {
      expect(created.value.updatedAt).toBe(LOCAL_NOON.toISOString());
      expect(created.value.bleeding).toEqual({ classification: 'menstrual' });
    }
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'first' } }), 'create');
    const all = await repo.loadAll();
    expect(all.ok).toBe(true);
    if (all.ok) expect(all.value.map((item) => item.date)).toEqual(['2026-12-01', '2026-12-02']);
    repo.close();
  });

  it('rejects a create on an existing date without changing the stored record (D-04)', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'original' } }), 'create');
    const duplicate = await repo.putRecord(record('2026-12-01', { journal: { notes: 'replacement' } }), 'create');
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.error.code).toBe('DUPLICATE_DATE');
    const stored = await repo.getRecord('2026-12-01');
    expect(stored.ok && stored.value?.journal?.notes).toBe('original');
    repo.close();
  });

  it('requires an existing record for update and restamps updatedAt', async () => {
    const factory = new IDBFactory();
    let now = LOCAL_NOON;
    const { repo } = await freshRepository({ factory, clock: () => now });
    const missing = await repo.putRecord(record('2026-12-05'), 'update');
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe('RECORD_NOT_FOUND');

    await repo.putRecord(record('2026-12-05', { journal: { notes: 'v1' } }), 'create');
    now = new Date(2026, 11, 19, 13, 0, 0);
    const updated = await repo.putRecord(record('2026-12-05', { journal: { notes: 'v2' } }), 'update');
    expect(updated.ok).toBe(true);
    if (updated.ok) expect(updated.value.updatedAt).toBe(now.toISOString());
    const stored = await repo.getRecord('2026-12-05');
    expect(stored.ok && stored.value?.journal?.notes).toBe('v2');
    repo.close();
  });

  it('rejects invalid records at the persistence boundary and leaves the store unchanged', async () => {
    const { repo } = await freshRepository();
    const badClassification = await repo.putRecord(
      record('2026-12-01', { bleeding: { classification: 'maybe' } as never }),
      'create',
    );
    expect(badClassification.ok).toBe(false);
    if (!badClassification.ok) expect(badClassification.error.code).toBe('VALIDATION_FAILED');

    const future = await repo.putRecord(record('2026-12-25'), 'create');
    expect(future.ok).toBe(false);
    if (!future.ok) expect(future.error.code).toBe('VALIDATION_FAILED');

    const precision = await repo.putRecord(
      record('2026-12-02', { menstrualStart: true, menstrualStartApprox: true }),
      'create',
    );
    expect(precision.ok).toBe(false);

    const all = await repo.loadAll();
    expect(all.ok && all.value).toEqual([]);
    repo.close();
  });

  it('deletes a record and reports whether one existed', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-12-01'), 'create');
    const first = await repo.deleteRecord('2026-12-01');
    expect(first.ok && first.value).toBe(true);
    const second = await repo.deleteRecord('2026-12-01');
    expect(second.ok && second.value).toBe(false);
    const missing = await repo.getRecord('2026-12-01');
    expect(missing.ok && missing.value).toBeNull();
    repo.close();
  });

  it('persists records across a close and reopen (simulated reload)', async () => {
    const factory = new IDBFactory();
    const name = 'persistence-reopen';
    const first = await freshRepository({ factory, name });
    await first.repo.putRecord(record('2026-12-03', { bleeding: { classification: 'unclassified', flow: 'light' } }), 'create');
    first.repo.close();

    const second = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const opened = await second.open();
    expect(opened.ok).toBe(true);
    if (opened.ok) expect(opened.value.recordCount).toBe(1);
    const all = await second.loadAll();
    expect(all.ok && all.value[0]?.bleeding).toEqual({ classification: 'unclassified', flow: 'light' });
    second.close();
  });
});

describe('IndexedDB repository — atomic replacement and failure paths', () => {
  it('replaces the whole record set in one transaction', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-11-01'), 'create');
    const result = await repo.replaceAll([
      record('2026-12-02', { journal: { notes: 'b' } }),
      record('2026-12-01', { journal: { notes: 'a' } }),
    ]);
    expect(result.ok && result.value).toBe(2);
    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-12-01', '2026-12-02']);
    repo.close();
  });

  it('leaves the previous set untouched when any replacement record is invalid or duplicated', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-11-01', { journal: { notes: 'keep' } }), 'create');

    const invalid = await repo.replaceAll([record('2026-12-01'), record('2026-12-02', { bleeding: { classification: 'nope' } as never })]);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.code).toBe('VALIDATION_FAILED');

    const duplicate = await repo.replaceAll([record('2026-12-01'), record('2026-12-01')]);
    expect(duplicate.ok).toBe(false);
    if (!duplicate.ok) expect(duplicate.error.code).toBe('DUPLICATE_DATE');

    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-11-01']);
    const kept = await repo.getRecord('2026-11-01');
    expect(kept.ok && kept.value?.journal?.notes).toBe('keep');
    repo.close();
  });

  it('rolls back a replacement when a write fails inside the transaction (quota)', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-11-01', { journal: { notes: 'keep' } }), 'create');

    const original = FakeIDBObjectStore.prototype.put;
    let calls = 0;
    vi.spyOn(FakeIDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      calls += 1;
      if (calls === 2) {
        throw Object.assign(new Error('Quota exceeded'), { name: 'QuotaExceededError' });
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (original as any).apply(this, args);
    } as typeof IDBObjectStore.prototype.put);

    const result = await repo.replaceAll([record('2026-12-01'), record('2026-12-02')]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('STORAGE_QUOTA');

    vi.restoreAllMocks();
    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-11-01']);
    repo.close();
  });
});

describe('IndexedDB repository — quarantine and preferences', () => {
  it('quarantines a malformed stored record, reports it and excludes it from trusted reads', async () => {
    const factory = new IDBFactory();
    const name = 'quarantine';
    const raw = await rawOpen(factory, name, SCHEMA_VERSION);
    await rawPut(raw, RECORDS_STORE, { date: '2026-12-01', bleeding: { classification: 'not-a-state' } });
    await rawPut(raw, RECORDS_STORE, { date: '2026-12-02', journal: { notes: 'valid' } });
    raw.close();

    const repo = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const opened = await repo.open();
    expect(opened.ok).toBe(true);
    if (opened.ok) {
      expect(opened.value.recordCount).toBe(1);
      expect(opened.value.quarantined).toHaveLength(1);
      expect(opened.value.quarantined[0]?.date).toBe('2026-12-01');
    }
    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-12-02']);

    const corrupt = await repo.getRecord('2026-12-01');
    expect(corrupt.ok).toBe(false);
    if (!corrupt.ok) expect(corrupt.error.code).toBe('STORAGE_CORRUPT');

    expect(repo.getQuarantined().map((item) => item.date)).toEqual(['2026-12-01']);

    // The quarantined record is kept in place, not deleted or repaired.
    const check = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    await check.open();
    const rawCheck = await rawOpen(factory, name);
    const rawValue = await new Promise<unknown>((resolve, reject) => {
      const tx = rawCheck.transaction(RECORDS_STORE, 'readonly');
      const get = tx.objectStore(RECORDS_STORE).get('2026-12-01');
      get.onsuccess = () => resolve(get.result);
      get.onerror = () => reject(get.error);
    });
    expect(rawValue).toEqual({ date: '2026-12-01', bleeding: { classification: 'not-a-state' } });
    rawCheck.close();
    check.close();
    repo.close();
  });

  it('IR-05 — surfaces corrupt records discovered after open through loadAll without duplicate counts', async () => {
    const factory = new IDBFactory();
    const name = 'quarantine-after-open';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-02', { journal: { notes: 'valid' } }), 'create');

    const updates: (readonly QuarantinedRecord[])[] = [];
    const unsubscribe = repo.subscribeQuarantine((list) => updates.push(list));
    expect(updates).toHaveLength(1);
    expect(updates[0]).toEqual([]);

    // Another connection writes corrupt records after the app has opened.
    const raw = await rawOpen(factory, name);
    await rawPut(raw, RECORDS_STORE, { date: '2026-12-01', bleeding: { classification: 'not-a-state' } });
    await rawPut(raw, RECORDS_STORE, { date: '2026-12-03', menstrualStart: true, menstrualStartApprox: true });
    raw.close();

    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-12-02']);
    const reported = updates[updates.length - 1];
    expect(reported?.map((item) => item.date).sort()).toEqual(['2026-12-01', '2026-12-03']);
    expect(repo.getQuarantined()).toHaveLength(2);

    // Reading the same corrupt records again adds no duplicate entries and
    // emits no repeated notification.
    const notificationCount = updates.length;
    const again = await repo.loadAll();
    expect(again.ok && again.value.map((item) => item.date)).toEqual(['2026-12-02']);
    expect(updates.length).toBe(notificationCount);
    expect(repo.getQuarantined()).toHaveLength(2);
    expect(repo.getQuarantined().map((item) => item.date).sort()).toEqual(['2026-12-01', '2026-12-03']);

    unsubscribe();
    repo.close();
  });

  it('IR-OBS-07 — deletion result status is the primary discriminator; failure is never success', async () => {
    const factory = new IDBFactory();
    const name = 'delete-discriminator';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01'), 'create');
    const deleted = await repo.deleteEverything();
    expect(deleted.status).toBe('deleted');
    expect('ok' in deleted).toBe(false);

    const failureFactory = new IDBFactory();
    const failureName = 'delete-discriminator-failure';
    const failedRepo = await freshRepository({ factory: failureFactory, name: failureName });
    await failedRepo.repo.putRecord(record('2026-12-01'), 'create');
    vi.spyOn(failureFactory, 'deleteDatabase').mockImplementation(() => {
      const request = fakeDeleteRequest(true);
      queueMicrotask(() => request.onerror?.(new Event('error')));
      return request;
    });
    const failed = await failedRepo.repo.deleteEverything();
    expect(failed.status).toBe('failed');
    expect('ok' in failed).toBe(false);
    // A caller that checks only the primary discriminator cannot read this
    // terminal failure as success.
    expect(failed.status === 'deleted').toBe(false);
    if (failed.status === 'failed') {
      expect(failed.error.code).toBe('STORAGE_DELETE_FAILED');
      expect(failed.databaseDeletion).toBe('failed');
    }
  });

  it('returns defaults for an empty preference store and round-trips saved preferences', async () => {
    const factory = new IDBFactory();
    const name = 'preferences';
    const first = await freshRepository({ factory, name });
    const defaults = await first.repo.loadPreferences();
    expect(defaults.ok && defaults.value).toEqual(DEFAULT_PREFERENCES);

    const stored: StoredPreferences = {
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
      showEstimates: false,
      reminderDismissals: ['open:2026-12-01'],
    };
    const saved = await first.repo.savePreferences(stored);
    expect(saved.ok).toBe(true);
    first.repo.close();

    const second = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    await second.open();
    const loaded = await second.loadPreferences();
    expect(loaded.ok && loaded.value).toEqual(stored);
    second.close();
  });

  it('reports malformed stored preferences as corrupt instead of trusting them', async () => {
    const factory = new IDBFactory();
    const name = 'bad-preferences';
    const raw = await rawOpen(factory, name, SCHEMA_VERSION);
    await rawPut(raw, PREFERENCES_STORE, { key: PREFERENCES_KEY, value: { theme: 'neon' } });
    raw.close();
    const repo = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    await repo.open();
    const loaded = await repo.loadPreferences();
    expect(loaded.ok).toBe(false);
    if (!loaded.ok) expect(loaded.error.code).toBe('STORAGE_CORRUPT');
    repo.close();
  });

  // Test A — immediate successful deletion.
  it('A — deletes all records, preferences and the database immediately, then reports deleted', async () => {
    const factory = new IDBFactory();
    const name = 'delete-all';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01'), 'create');
    await repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'light' });

    const deleted = await repo.deleteEverything();
    expect(deleted).toEqual({
      status: 'deleted',
      recordsCleared: true,
      preferencesCleared: true,
      draftsCleared: true,
      databaseDeletion: 'deleted',
    });
    expect(repo.getDeletionStatus()).toEqual({
      state: 'deleted',
      recordsCleared: true,
      preferencesCleared: true,
      draftsCleared: true,
      error: null,
    });

    const reopened = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const opened = await reopened.open();
    expect(opened.ok && opened.value.recordCount).toBe(0);
    const prefs = await reopened.loadPreferences();
    expect(prefs.ok && prefs.value).toEqual(DEFAULT_PREFERENCES);
    reopened.close();
  });

  // Tests B and D — blocked, then the same pending request succeeds automatically.
  it('B/D — blocked deletion stays pending, then succeeds automatically when the other connection closes', async () => {
    const factory = new IDBFactory();
    const name = 'delete-blocked';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01'), 'create');
    await repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'dark' });

    const other = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    const observed: string[] = [];
    const unsubscribe = repo.subscribeDeletion((status) => observed.push(status.state));
    const deletion = repo.deleteEverything();
    await waitForDeletionState(repo, 'blocked');

    expect(repo.getDeletionStatus()).toEqual({
      state: 'blocked',
      recordsCleared: true,
      preferencesCleared: true,
      draftsCleared: true,
      error: null,
    });
    let settled = false;
    void deletion.then(() => {
      settled = true;
    });
    await new Promise<void>((resolve) => setTimeout(resolve, 1));
    expect(settled).toBe(false);

    // The stores were cleared even though the database itself still waits.
    const remaining = await new Promise<unknown[]>((resolve, reject) => {
      const tx = other.transaction(RECORDS_STORE, 'readonly');
      const get = tx.objectStore(RECORDS_STORE).getAll();
      get.onsuccess = () => resolve(get.result as unknown[]);
      get.onerror = () => reject(get.error);
    });
    expect(remaining).toEqual([]);

    // No second request or user retry is needed: closing the other connection
    // lets the original pending request complete.
    other.close();
    const deleted = await deletion;
    unsubscribe();

    expect(deleted.status).toBe('deleted');
    if (deleted.status === 'deleted') {
      expect(deleted.databaseDeletion).toBe('deleted');
      expect(deleted.recordsCleared).toBe(true);
      expect(deleted.preferencesCleared).toBe(true);
    }
    expect(repo.getDeletionStatus().state).toBe('deleted');
    expect(repo.getDeletionStatus().error).toBeNull();
    expect(observed).toEqual(['idle', 'deleting', 'blocked', 'deleted']);
  });

  // Test C — blocked, then asynchronous error.
  it('C — blocked deletion that later errors ends as failed and never reports success', async () => {
    const factory = new IDBFactory();
    const name = 'delete-blocked-error';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01'), 'create');
    await repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'dark' });

    const holder: { request?: IDBOpenDBRequest } = {};
    vi.spyOn(factory, 'deleteDatabase').mockImplementation(() => {
      holder.request = fakeDeleteRequest(true);
      return holder.request;
    });

    const observed: string[] = [];
    const unsubscribe = repo.subscribeDeletion((status) => observed.push(status.state));
    const deletion = repo.deleteEverything();
    await waitForCondition(() => holder.request !== undefined);
    const request = holder.request as IDBOpenDBRequest;

    request.onblocked?.(new Event('blocked') as IDBVersionChangeEvent);
    expect(repo.getDeletionStatus().state).toBe('blocked');
    let settled = false;
    void deletion.then(() => {
      settled = true;
    });
    await new Promise<void>((resolve) => setTimeout(resolve, 1));
    expect(settled).toBe(false);

    request.onerror?.(new Event('error'));
    const deleted = await deletion;
    unsubscribe();

    expect(deleted.status).toBe('failed');
    if (deleted.status === 'failed') {
      expect(deleted.databaseDeletion).toBe('failed');
      expect(deleted.recordsCleared).toBe(true);
      expect(deleted.preferencesCleared).toBe(true);
      expect(deleted.error.code).toBe('STORAGE_DELETE_FAILED');
      expect(deleted.error.cause).toBe(request.error);
    }
    const status = repo.getDeletionStatus();
    expect(status.state).toBe('failed');
    expect(status.error?.code).toBe('STORAGE_DELETE_FAILED');
    expect(status.error?.cause).toBe(request.error);
    expect(observed).toEqual(['idle', 'deleting', 'blocked', 'failed']);
    expect(observed).not.toContain('deleted');
  });

  // Test E — retry after terminal failure.
  it('E — retry after a failed deletion works without reopening the closed original connection', async () => {
    const factory = new IDBFactory();
    const name = 'delete-retry';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'cleared' } }), 'create');
    await repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'dark' });

    const originalDelete = factory.deleteDatabase.bind(factory);
    let calls = 0;
    const spy = vi.spyOn(factory, 'deleteDatabase').mockImplementation((dbName: string) => {
      calls += 1;
      if (calls === 1) {
        const request = fakeDeleteRequest(true);
        queueMicrotask(() => request.onerror?.(new Event('error')));
        return request;
      }
      return originalDelete(dbName);
    });

    const first = await repo.deleteEverything();
    expect(first.status).toBe('failed');
    if (first.status === 'failed') {
      expect(first.databaseDeletion).toBe('failed');
      expect(first.recordsCleared).toBe(true);
      expect(first.error.code).toBe('STORAGE_DELETE_FAILED');
    }
    expect(repo.getDeletionStatus().state).toBe('failed');

    // The first attempt closed the original connection. Ordinary operations
    // cannot reuse it, but deletion retry must still work.
    const write = await repo.putRecord(record('2026-12-02'), 'create');
    expect(write.ok).toBe(false);
    if (!write.ok) expect(write.error.code).toBe('STORAGE_UNAVAILABLE');

    const retry = await repo.deleteEverything();
    expect(retry.status).toBe('deleted');
    if (retry.status === 'deleted') {
      expect(retry.recordsCleared).toBe(true);
      expect(retry.preferencesCleared).toBe(true);
      expect(retry.databaseDeletion).toBe('deleted');
    }
    expect(repo.getDeletionStatus().state).toBe('deleted');
    expect(spy).toHaveBeenCalledTimes(2);

    // The retry actually removed the database.
    const fresh = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const opened = await fresh.open();
    expect(opened.ok && opened.value.recordCount).toBe(0);
    const prefs = await fresh.loadPreferences();
    expect(prefs.ok && prefs.value).toEqual(DEFAULT_PREFERENCES);
    fresh.close();
  });

  // Test F — no duplicate deletion requests.
  it('F — an active pending deletion cannot create a second competing request', async () => {
    const factory = new IDBFactory();
    const name = 'delete-single-request';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01'), 'create');

    const other = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const spy = vi.spyOn(factory, 'deleteDatabase');

    const first = repo.deleteEverything();
    const second = repo.deleteEverything();
    expect(second).toBe(first);
    await waitForDeletionState(repo, 'blocked');
    const third = repo.deleteEverything();
    expect(third).toBe(first);
    expect(spy).toHaveBeenCalledTimes(1);

    other.close();
    const results = await Promise.all([first, second, third]);
    expect(results.every((result) => result.status === 'deleted')).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(repo.getDeletionStatus().state).toBe('deleted');
  });

  // Test G — repository lifecycle after deletion and after failure.
  it('G — deleted state is not reused, fresh initialization is empty, and failed state stays failed', async () => {
    const factory = new IDBFactory();
    const name = 'delete-lifecycle';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'old' } }), 'create');
    await repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'dark' });

    const deleted = await repo.deleteEverything();
    expect(deleted.status).toBe('deleted');

    // The old, closed repository cannot read or write stale in-memory records.
    const staleRead = await repo.loadAll();
    expect(staleRead.ok).toBe(false);
    if (!staleRead.ok) expect(staleRead.error.code).toBe('STORAGE_UNAVAILABLE');

    // A new repository initialization opens a fresh empty database.
    const fresh = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const opened = await fresh.open();
    expect(opened.ok && opened.value.recordCount).toBe(0);
    const freshPrefs = await fresh.loadPreferences();
    expect(freshPrefs.ok && freshPrefs.value).toEqual(DEFAULT_PREFERENCES);
    const created = await fresh.putRecord(record('2026-12-03', { journal: { notes: 'new' } }), 'create');
    expect(created.ok).toBe(true);
    const oldAgain = await repo.loadAll();
    expect(oldAgain.ok).toBe(false);
    fresh.close();

    // A failed removal is reported as failed, not as successful deletion.
    const failureFactory = new IDBFactory();
    const failureName = 'delete-lifecycle-failure';
    const failedRepo = await freshRepository({ factory: failureFactory, name: failureName });
    await failedRepo.repo.putRecord(record('2026-12-01', { journal: { notes: 'cleared' } }), 'create');
    await failedRepo.repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'dark' });
    const spy = vi.spyOn(failureFactory, 'deleteDatabase').mockImplementation(() => {
      const request = fakeDeleteRequest(true);
      queueMicrotask(() => request.onerror?.(new Event('error')));
      return request;
    });

    const failed = await failedRepo.repo.deleteEverything();
    expect(failed.status).toBe('failed');
    expect(failedRepo.repo.getDeletionStatus().state).toBe('failed');
    const closedRead = await failedRepo.repo.loadAll();
    expect(closedRead.ok).toBe(false);
    if (!closedRead.ok) expect(closedRead.error.code).toBe('STORAGE_UNAVAILABLE');

    // Reopening a separate repository shows cleared stores, but it does not
    // change the first repository's failed deletion state.
    const check = createIndexedDbRepository({ factory: failureFactory, name: failureName, clock: () => LOCAL_NOON });
    const checkOpened = await check.open();
    expect(checkOpened.ok && checkOpened.value.recordCount).toBe(0);
    check.close();
    expect(failedRepo.repo.getDeletionStatus().state).toBe('failed');

    spy.mockRestore();
    const retry = await failedRepo.repo.deleteEverything();
    expect(retry.status).toBe('deleted');
    expect(failedRepo.repo.getDeletionStatus().state).toBe('deleted');
  });

  it('reports failed database deletion honestly and keeps the cleared database reopenable', async () => {
    const factory = new IDBFactory();
    const name = 'delete-failed';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01'), 'create');
    await repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'dark' });
    vi.spyOn(factory, 'deleteDatabase').mockImplementation(() => {
      throw new Error('delete refused');
    });

    const deleted = await repo.deleteEverything();
    expect(deleted.status).toBe('failed');
    if (deleted.status === 'failed') {
      expect(deleted.databaseDeletion).toBe('failed');
      expect(deleted.recordsCleared).toBe(true);
      expect(deleted.error.code).toBe('STORAGE_DELETE_FAILED');
    }
    expect(repo.getDeletionStatus().state).toBe('failed');

    const reopened = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const opened = await reopened.open();
    expect(opened.ok && opened.value.recordCount).toBe(0);
    const prefs = await reopened.loadPreferences();
    expect(prefs.ok && prefs.value).toEqual(DEFAULT_PREFERENCES);
    reopened.close();
  });

  it('reports failed database deletion when the deletion request errors asynchronously', async () => {
    const factory = new IDBFactory();
    const name = 'delete-request-error';
    const { repo } = await freshRepository({ factory, name });
    await repo.putRecord(record('2026-12-01'), 'create');
    await repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'dark' });
    const spy = vi.spyOn(factory, 'deleteDatabase').mockImplementation(() => {
      const request = fakeDeleteRequest(true);
      queueMicrotask(() => request.onerror?.(new Event('error')));
      return request;
    });

    const deleted = await repo.deleteEverything();
    spy.mockRestore();
    expect(deleted.status).toBe('failed');
    if (deleted.status === 'failed') {
      expect(deleted.databaseDeletion).toBe('failed');
      expect(deleted.recordsCleared).toBe(true);
      expect(deleted.preferencesCleared).toBe(true);
      expect(deleted.error.code).toBe('STORAGE_DELETE_FAILED');
      expect(deleted.error.cause).toBeInstanceOf(Error);
    }
    expect(repo.getDeletionStatus().state).toBe('failed');

    const reopened = createIndexedDbRepository({ factory, name, clock: () => LOCAL_NOON });
    const opened = await reopened.open();
    expect(opened.ok && opened.value.recordCount).toBe(0);
    const prefs = await reopened.loadPreferences();
    expect(prefs.ok && prefs.value).toEqual(DEFAULT_PREFERENCES);
    reopened.close();
  });

  it('reports a clear failure and leaves records unchanged', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'keep' } }), 'create');
    const original = FakeIDBObjectStore.prototype.clear;
    vi.spyOn(FakeIDBObjectStore.prototype, 'clear').mockImplementation(function (this: IDBObjectStore) {
      throw Object.assign(new Error('Quota exceeded'), { name: 'QuotaExceededError' });
    });
    const deleted = await repo.deleteEverything();
    expect(deleted.status).toBe('failed');
    if (deleted.status === 'failed') {
      expect(deleted.databaseDeletion).toBe('not-attempted');
      expect(deleted.error.code).toBe('STORAGE_WRITE_FAILED');
    }
    expect(repo.getDeletionStatus()).toMatchObject({
      state: 'failed',
      recordsCleared: false,
      preferencesCleared: false,
      draftsCleared: false,
      error: { code: 'STORAGE_WRITE_FAILED' },
    });
    vi.restoreAllMocks();
    expect(FakeIDBObjectStore.prototype.clear).toBe(original);
    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-12-01']);
    repo.close();
  });
});

describe('IndexedDB repository — atomic import apply', () => {
  it('merges additions and an explicit conflict override in one transaction and saves preferences', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'mine' } }), 'create');
    const importedPrefs: StoredPreferences = {
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
      onboardingAcknowledged: true,
    };
    const result = await repo.applyImport({
      mode: 'merge',
      records: [
        record('2026-12-01', { journal: { notes: 'from backup' } }),
        record('2026-12-02', { journal: { notes: 'new day' } }),
      ],
      preferences: importedPrefs,
    });
    expect(result.ok && result.value).toBe(2);
    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-12-01', '2026-12-02']);
    if (all.ok) {
      expect(all.value[0]?.journal?.notes).toBe('from backup');
      expect(all.value[1]?.journal?.notes).toBe('new day');
    }
    const prefs = await repo.loadPreferences();
    expect(prefs.ok && prefs.value).toEqual(importedPrefs);
    repo.close();
  });

  it('replaces the whole journal set atomically', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'old' } }), 'create');
    const result = await repo.applyImport({
      mode: 'replace',
      records: [record('2026-12-03', { journal: { notes: 'new' } })],
    });
    expect(result.ok && result.value).toBe(1);
    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-12-03']);
    repo.close();
  });

  it('rejects invalid import input before writing anything', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'keep' } }), 'create');
    const invalidRecord = await repo.applyImport({
      mode: 'replace',
      records: [record('2026-12-02'), record('2026-12-03', { bleeding: { classification: 'bad' } as never })],
    });
    expect(invalidRecord.ok).toBe(false);
    if (!invalidRecord.ok) expect(invalidRecord.error.code).toBe('VALIDATION_FAILED');
    const invalidPrefs = await repo.applyImport({
      mode: 'merge',
      records: [record('2026-12-02')],
      preferences: { ...DEFAULT_PREFERENCES, theme: 'neon' as never },
    });
    expect(invalidPrefs.ok).toBe(false);
    if (!invalidPrefs.ok) expect(invalidPrefs.error.code).toBe('VALIDATION_FAILED');
    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-12-01']);
    repo.close();
  });

  it('rolls back records and preferences together when a write fails inside the import transaction', async () => {
    const { repo } = await freshRepository();
    await repo.putRecord(record('2026-12-01', { journal: { notes: 'keep' } }), 'create');
    await repo.savePreferences({ ...DEFAULT_PREFERENCES, theme: 'light' });

    const original = FakeIDBObjectStore.prototype.put;
    let calls = 0;
    vi.spyOn(FakeIDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ) {
      calls += 1;
      if (calls === 3) {
        throw Object.assign(new Error('Quota exceeded'), { name: 'QuotaExceededError' });
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (original as any).apply(this, args);
    } as typeof IDBObjectStore.prototype.put);

    const result = await repo.applyImport({
      mode: 'replace',
      records: [record('2026-12-02'), record('2026-12-03')],
      preferences: { ...DEFAULT_PREFERENCES, theme: 'dark' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('STORAGE_QUOTA');
    vi.restoreAllMocks();

    const all = await repo.loadAll();
    expect(all.ok && all.value.map((item) => item.date)).toEqual(['2026-12-01']);
    const prefs = await repo.loadPreferences();
    expect(prefs.ok && prefs.value.theme).toBe('light');
    repo.close();
  });
});
