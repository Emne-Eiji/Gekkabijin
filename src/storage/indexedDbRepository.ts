/**
 * Gekkabijin — the IndexedDB repository (Stage C, WO-03).
 *
 * Implements `Repository` (`src/storage/contract.ts`) over IndexedDB. The
 * layer holds no UI logic and no cycle calculations: records go in and come
 * out, validated by the domain's `validateDayRecord` at every boundary.
 *
 * Guarantees:
 *  - every write is validated before it reaches a transaction;
 *  - a write is all-or-nothing: an error aborts the transaction and leaves
 *    the previous state in place (`replaceAll` clears and re-inserts in one
 *    transaction);
 *  - a stored record that fails validation is quarantined (reported, kept in
 *    place, excluded from trusted reads) — never silently dropped, never
 *    repaired;
 *  - `open()` never downgrades a newer schema (`STORAGE_VERSION_TOO_NEW`);
 *  - failures are typed `StorageError`s, never thrown to the caller.
 */

import {
  localTodayOf,
  parseLocalDate,
  validateDayRecord,
  type DayRecord,
  type LocalDate,
} from '../domain';
import {
  DEFAULT_PREFERENCES,
  normalizePreferences,
  type DeleteOutcome,
  type DeletionStatus,
  type ImportApply,
  type QuarantinedRecord,
  type Repository,
  type RepositoryInfo,
  type StorageError,
  type StorageErrorCode,
  type StorageResult,
  type StoredPreferences,
} from './contract';
import {
  DATABASE_NAME,
  PREFERENCES_KEY,
  PREFERENCES_STORE,
  RECORDS_STORE,
  SCHEMA_VERSION,
  runMigrations,
} from './schema';

export interface IndexedDbRepositoryOptions {
  /** The IndexedDB factory. Defaults to the global `indexedDB` when present. */
  readonly factory?: IDBFactory | null;
  /** The database name. Defaults to `gekkabijin`. */
  readonly name?: string;
  /** The clock used to stamp `updatedAt` and to validate record dates. */
  readonly clock?: () => Date;
}

interface PreferencesRow {
  readonly key: string;
  readonly value: StoredPreferences;
}

function fail<T>(code: StorageErrorCode, message: string, cause?: unknown): StorageResult<T> {
  const error: StorageError = cause === undefined ? { code, message } : { code, message, cause };
  return { ok: false, error };
}

function ok<T>(value: T): StorageResult<T> {
  return { ok: true, value };
}

function defaultFactory(): IDBFactory | null {
  return typeof indexedDB === 'undefined' ? null : indexedDB;
}

function errorName(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    return String((error as { name: unknown }).name);
  }
  return '';
}

function writeFailure(error: unknown): StorageError {
  if (errorName(error) === 'QuotaExceededError') {
    return {
      code: 'STORAGE_QUOTA',
      message: 'This device has no space left for the journal. Free some space and try again.',
      cause: error,
    };
  }
  return {
    code: 'STORAGE_WRITE_FAILED',
    message: 'The update could not be saved. Nothing was changed on this device.',
    cause: error,
  };
}

/**
 * The validation context for a stored record on read. A record dated after
 * the current device date (for example after a clock change) is still a real
 * calendar date that was valid when saved; it is not quarantined for that.
 */
function readContext(date: unknown, today: LocalDate) {
  return {
    today: typeof date === 'string' && date > today ? parseLocalDate(date) : today,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Request failed.'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted.'));
  });
}

/** Create the repository. Call `open()` before any other method. */
export function createIndexedDbRepository(options: IndexedDbRepositoryOptions = {}): Repository {
  const factory = options.factory === undefined ? defaultFactory() : options.factory;
  const name = options.name ?? DATABASE_NAME;
  const clock = options.clock ?? (() => new Date());

  let db: IDBDatabase | null = null;
  let quarantine: QuarantinedRecord[] = [];
  const quarantineListeners = new Set<(quarantined: readonly QuarantinedRecord[]) => void>();
  let deletionStatus: DeletionStatus = {
    state: 'idle',
    recordsCleared: false,
    preferencesCleared: false,
    error: null,
  };
  const deletionListeners = new Set<(status: DeletionStatus) => void>();
  let activeDeletion: Promise<DeleteOutcome> | null = null;
  let storesClearedForDeletion = false;

  function setDeletionStatus(status: DeletionStatus): void {
    deletionStatus = status;
    for (const listener of [...deletionListeners]) listener(status);
  }

  function getDeletionStatus(): DeletionStatus {
    return deletionStatus;
  }

  function subscribeDeletion(listener: (status: DeletionStatus) => void): () => void {
    deletionListeners.add(listener);
    listener(deletionStatus);
    return () => {
      deletionListeners.delete(listener);
    };
  }

  function today(): LocalDate {
    return localTodayOf(clock());
  }

  function notifyQuarantine(): void {
    const snapshot = [...quarantine];
    for (const listener of [...quarantineListeners]) listener(snapshot);
  }

  function resetQuarantine(): void {
    quarantine = [];
    notifyQuarantine();
  }

  function getQuarantined(): readonly QuarantinedRecord[] {
    return [...quarantine];
  }

  function subscribeQuarantine(listener: (quarantined: readonly QuarantinedRecord[]) => void): () => void {
    quarantineListeners.add(listener);
    listener([...quarantine]);
    return () => {
      quarantineListeners.delete(listener);
    };
  }

  function recordQuarantine(date: string, reason: string): void {
    const existing = quarantine.find((item) => item.date === date && item.reason === reason);
    if (existing) return;
    quarantine.push({ date, reason });
    notifyQuarantine();
  }

  /** Validate a stored record; invalid ones are quarantined and excluded. */
  function trustedRecord(raw: unknown, context = today()): DayRecord | null {
    const candidateDate = isObject(raw) ? raw.date : undefined;
    const result = validateDayRecord(raw, readContext(candidateDate, context));
    if (result.ok) return result.value;
    const date = typeof candidateDate === 'string' ? candidateDate : '';
    recordQuarantine(date, `${result.error.code}: ${result.error.message}`);
    return null;
  }

  function closeDatabase(): void {
    if (db) {
      db.close();
      db = null;
    }
  }

  async function inspect(open: IDBDatabase): Promise<StorageResult<RepositoryInfo>> {
    try {
      const tx = open.transaction(RECORDS_STORE, 'readonly');
      const all = await requestResult(tx.objectStore(RECORDS_STORE).getAll());
      await transactionDone(tx);
      let count = 0;
      for (const raw of all) {
        if (trustedRecord(raw) !== null) count += 1;
      }
      return ok({ version: open.version, recordCount: count, quarantined: [...quarantine] });
    } catch (cause) {
      return fail('STORAGE_READ_FAILED', 'The journal could not be read from this device.', cause);
    }
  }

  async function open(): Promise<StorageResult<RepositoryInfo>> {
    if (!factory) {
      return fail(
        'STORAGE_UNAVAILABLE',
        'This browser does not provide local storage (IndexedDB), or it is disabled. The journal cannot save records here.',
      );
    }
    if (deletionStatus.state === 'deleting' || deletionStatus.state === 'blocked') {
      return fail(
        'STORAGE_BLOCKED',
        'Deletion is waiting for open Gekkabijin windows to close. It will continue when the database is no longer in use.',
      );
    }
    closeDatabase();
    resetQuarantine();

    return new Promise<StorageResult<RepositoryInfo>>((resolve) => {
      let request: IDBOpenDBRequest;
      try {
        request = factory.open(name, SCHEMA_VERSION);
      } catch (cause) {
        resolve(fail('STORAGE_OPEN_FAILED', 'The local journal could not be opened.', cause));
        return;
      }
      let upgradeError: unknown = null;
      let settled = false;
      const settle = (result: StorageResult<RepositoryInfo>) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      request.onupgradeneeded = (event) => {
        const transaction = request.transaction;
        try {
          runMigrations(request.result, event.oldVersion, event.newVersion ?? SCHEMA_VERSION, transaction);
        } catch (cause) {
          upgradeError = cause;
          try {
            transaction?.abort();
          } catch {
            // The transaction may already be inactive; the error is reported below.
          }
        }
      };
      request.onblocked = () => {
        settle(
          fail(
            'STORAGE_BLOCKED',
            'Another Gekkabijin window is open with an older version. Close the other window and try again.',
          ),
        );
      };
      request.onerror = () => {
        if (upgradeError !== null) {
          settle(
            fail(
              'STORAGE_MIGRATION_FAILED',
              'The journal update could not be completed. The previous data was left unchanged.',
              upgradeError,
            ),
          );
        } else if (errorName(request.error) === 'VersionError') {
          // The stored database is newer than the version this build opens.
          settle(
            fail(
              'STORAGE_VERSION_TOO_NEW',
              'This journal was saved by a newer version of Gekkabijin. Open it with that version; this version will not change it.',
            ),
          );
        } else {
          settle(fail('STORAGE_OPEN_FAILED', 'The local journal could not be opened.', request.error));
        }
      };
      request.onsuccess = () => {
        const opened = request.result;
        if (opened.version > SCHEMA_VERSION) {
          opened.close();
          settle(
            fail(
              'STORAGE_VERSION_TOO_NEW',
              'This journal was saved by a newer version of Gekkabijin. Open it with that version; this version will not change it.',
            ),
          );
          return;
        }
        db = opened;
        opened.onversionchange = () => {
          opened.close();
          if (db === opened) db = null;
        };
        opened.onclose = () => {
          if (db === opened) db = null;
        };
        void inspect(opened).then(settle);
      };
    });
  }

  function requireOpen<T>(): StorageResult<T> | null {
    if (db) return null;
    return fail('STORAGE_UNAVAILABLE', 'The local journal is not open.');
  }

  async function loadAll(): Promise<StorageResult<DayRecord[]>> {
    const closed = requireOpen<DayRecord[]>();
    if (closed) return closed;
    try {
      const tx = db!.transaction(RECORDS_STORE, 'readonly');
      const all = await requestResult(tx.objectStore(RECORDS_STORE).getAll());
      await transactionDone(tx);
      const context = today();
      const records: DayRecord[] = [];
      for (const raw of all) {
        const record = trustedRecord(raw, context);
        if (record !== null) records.push(record);
      }
      records.sort((a, b) => a.date.localeCompare(b.date));
      return ok(records);
    } catch (cause) {
      return fail('STORAGE_READ_FAILED', 'The journal could not be read from this device.', cause);
    }
  }

  async function getRecord(date: string): Promise<StorageResult<DayRecord | null>> {
    const closed = requireOpen<DayRecord | null>();
    if (closed) return closed;
    if (typeof date !== 'string' || date.length === 0) {
      return fail('STORAGE_READ_FAILED', 'A record date is required.');
    }
    try {
      const tx = db!.transaction(RECORDS_STORE, 'readonly');
      const raw = await requestResult(tx.objectStore(RECORDS_STORE).get(date));
      await transactionDone(tx);
      if (raw === undefined) return ok(null);
      const record = trustedRecord(raw);
      if (record === null) {
        return fail(
          'STORAGE_CORRUPT',
          'The stored record failed validation and was quarantined. It was not changed or deleted.',
        );
      }
      return ok(record);
    } catch (cause) {
      return fail('STORAGE_READ_FAILED', 'The record could not be read from this device.', cause);
    }
  }

  async function putRecord(record: DayRecord, mode: 'create' | 'update'): Promise<StorageResult<DayRecord>> {
    const closed = requireOpen<DayRecord>();
    if (closed) return closed;
    const now = today();
    const validated = validateDayRecord(record, { today: now });
    if (!validated.ok) {
      return fail('VALIDATION_FAILED', validated.error.message, validated.error);
    }
    const stamped: DayRecord = { ...validated.value, updatedAt: clock().toISOString() };
    const date = stamped.date;

    try {
      const tx = db!.transaction(RECORDS_STORE, 'readwrite');
      const store = tx.objectStore(RECORDS_STORE);
      const existing = await requestResult(store.get(date));
      if (mode === 'create' && existing !== undefined) {
        tx.abort();
        return fail(
          'DUPLICATE_DATE',
          `A record for ${date} already exists. Open it to edit it, or choose another date.`,
        );
      }
      if (mode === 'update' && existing === undefined) {
        tx.abort();
        return fail('RECORD_NOT_FOUND', `There is no record for ${date} to update.`);
      }
      store.put(stamped);
      await transactionDone(tx);
      return ok(stamped);
    } catch (cause) {
      return { ok: false, error: writeFailure(cause) };
    }
  }

  async function deleteRecord(date: string): Promise<StorageResult<boolean>> {
    const closed = requireOpen<boolean>();
    if (closed) return closed;
    try {
      const tx = db!.transaction(RECORDS_STORE, 'readwrite');
      const store = tx.objectStore(RECORDS_STORE);
      const existing = await requestResult(store.get(date));
      if (existing === undefined) {
        await transactionDone(tx);
        return ok(false);
      }
      store.delete(date);
      await transactionDone(tx);
      return ok(true);
    } catch (cause) {
      return { ok: false, error: writeFailure(cause) };
    }
  }

  async function replaceAll(records: readonly DayRecord[]): Promise<StorageResult<number>> {
    const closed = requireOpen<number>();
    if (closed) return closed;
    const now = today();
    const stamp = clock().toISOString();
    const seen = new Set<string>();
    const stamped: DayRecord[] = [];
    for (const record of records) {
      const validated = validateDayRecord(record, { today: now });
      if (!validated.ok) {
        return fail('VALIDATION_FAILED', validated.error.message, validated.error);
      }
      const date = validated.value.date;
      if (seen.has(date)) {
        return fail('DUPLICATE_DATE', `The import contains more than one record for ${date}.`);
      }
      seen.add(date);
      stamped.push({ ...validated.value, updatedAt: stamp });
    }

    try {
      const tx = db!.transaction(RECORDS_STORE, 'readwrite');
      const store = tx.objectStore(RECORDS_STORE);
      try {
        store.clear();
        for (const record of stamped) {
          store.put(record);
        }
      } catch (cause) {
        try {
          tx.abort();
        } catch {
          // The transaction already aborted on the failed request.
        }
        return { ok: false, error: writeFailure(cause) };
      }
      await transactionDone(tx);
      return ok(stamped.length);
    } catch (cause) {
      return { ok: false, error: writeFailure(cause) };
    }
  }

  async function applyImport(input: ImportApply): Promise<StorageResult<number>> {
    const closed = requireOpen<number>();
    if (closed) return closed;
    if (input.mode !== 'merge' && input.mode !== 'replace') {
      return fail('VALIDATION_FAILED', 'The import mode is not valid.');
    }
    const now = today();
    const stamp = clock().toISOString();

    let preferences: StoredPreferences | null = null;
    if (input.preferences !== undefined && input.preferences !== null) {
      preferences = normalizePreferences(input.preferences);
      if (preferences === null) {
        return fail('VALIDATION_FAILED', 'The imported preferences are not in the expected shape.');
      }
    }

    const seen = new Set<string>();
    const stamped: DayRecord[] = [];
    for (const record of input.records) {
      const validated = validateDayRecord(record, { today: now });
      if (!validated.ok) {
        return fail('VALIDATION_FAILED', validated.error.message, validated.error);
      }
      const date = validated.value.date;
      if (seen.has(date)) {
        return fail('DUPLICATE_DATE', `The import contains more than one record for ${date}.`);
      }
      seen.add(date);
      stamped.push({ ...validated.value, updatedAt: stamp });
    }

    try {
      const tx = db!.transaction([RECORDS_STORE, PREFERENCES_STORE], 'readwrite');
      const recordsStore = tx.objectStore(RECORDS_STORE);
      try {
        if (input.mode === 'replace') recordsStore.clear();
        for (const record of stamped) {
          recordsStore.put(record);
        }
        if (preferences !== null) {
          const row: PreferencesRow = { key: PREFERENCES_KEY, value: preferences };
          tx.objectStore(PREFERENCES_STORE).put(row);
        }
      } catch (cause) {
        try {
          tx.abort();
        } catch {
          // The transaction already aborted on the failed request.
        }
        return { ok: false, error: writeFailure(cause) };
      }
      await transactionDone(tx);
      return ok(stamped.length);
    } catch (cause) {
      return { ok: false, error: writeFailure(cause) };
    }
  }

  async function loadPreferences(): Promise<StorageResult<StoredPreferences>> {
    const closed = requireOpen<StoredPreferences>();
    if (closed) return closed;
    try {
      const tx = db!.transaction(PREFERENCES_STORE, 'readonly');
      const row = (await requestResult(tx.objectStore(PREFERENCES_STORE).get(PREFERENCES_KEY))) as
        | PreferencesRow
        | undefined;
      await transactionDone(tx);
      if (row === undefined) return ok(DEFAULT_PREFERENCES);
      const normalized = normalizePreferences(row.value);
      if (normalized === null) {
        return fail(
          'STORAGE_CORRUPT',
          'The stored preferences failed validation. They were not changed or deleted.',
        );
      }
      return ok(normalized);
    } catch (cause) {
      return fail('STORAGE_READ_FAILED', 'The preferences could not be read from this device.', cause);
    }
  }

  async function savePreferences(preferences: StoredPreferences): Promise<StorageResult<StoredPreferences>> {
    const closed = requireOpen<StoredPreferences>();
    if (closed) return closed;
    const normalized = normalizePreferences(preferences);
    if (normalized === null) {
      return fail('VALIDATION_FAILED', 'The preferences are not in the expected shape.');
    }
    try {
      const tx = db!.transaction(PREFERENCES_STORE, 'readwrite');
      const row: PreferencesRow = { key: PREFERENCES_KEY, value: normalized };
      await requestResult(tx.objectStore(PREFERENCES_STORE).put(row));
      await transactionDone(tx);
      return ok(normalized);
    } catch (cause) {
      return { ok: false, error: writeFailure(cause) };
    }
  }

  async function runDeletion(): Promise<DeleteOutcome> {
    if (!factory) {
      const error: StorageError = {
        code: 'STORAGE_DELETE_FAILED',
        message: 'The journal database could not be deleted. Your data may still exist in this browser. You can try again.',
      };
      setDeletionStatus({
        state: 'failed',
        recordsCleared: storesClearedForDeletion,
        preferencesCleared: storesClearedForDeletion,
        error,
      });
      return {
        status: 'failed',
        recordsCleared: storesClearedForDeletion,
        preferencesCleared: storesClearedForDeletion,
        databaseDeletion: 'failed',
        error,
      };
    }

    let recordsCleared = storesClearedForDeletion;
    let preferencesCleared = storesClearedForDeletion;
    setDeletionStatus({ state: 'deleting', recordsCleared, preferencesCleared, error: null });

    // Clear both stores only when there is a live connection. Without one,
    // this is a retry after a previous attempt closed it (the stores were
    // already cleared) or a direct database removal.
    if (db) {
      const active = db;
      try {
        const tx = active.transaction([RECORDS_STORE, PREFERENCES_STORE], 'readwrite');
        tx.objectStore(RECORDS_STORE).clear();
        tx.objectStore(PREFERENCES_STORE).clear();
        await transactionDone(tx);
        recordsCleared = true;
        preferencesCleared = true;
        storesClearedForDeletion = true;
      } catch (cause) {
        const error: StorageError = {
          code: 'STORAGE_WRITE_FAILED',
          message: 'The journal data could not be deleted. Nothing was changed on this device.',
          cause,
        };
        setDeletionStatus({
          state: 'failed',
          recordsCleared: false,
          preferencesCleared: false,
          error,
        });
        return {
          status: 'failed',
          recordsCleared: false,
          preferencesCleared: false,
          databaseDeletion: 'not-attempted',
          error,
        };
      }
      resetQuarantine();
      closeDatabase();
    }

    // Keep one deletion request alive until its terminal event. `blocked` only
    // means another open connection is delaying the same request.
    return new Promise<DeleteOutcome>((resolve) => {
      let settled = false;
      const settle = (result: DeleteOutcome) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      try {
        const request = factory.deleteDatabase(name);
        request.onblocked = () => {
          if (settled) return;
          setDeletionStatus({ state: 'blocked', recordsCleared, preferencesCleared, error: null });
        };
        request.onsuccess = () => {
          if (settled) return;
          storesClearedForDeletion = true;
          setDeletionStatus({ state: 'deleted', recordsCleared: true, preferencesCleared: true, error: null });
          settle({ status: 'deleted', recordsCleared: true, preferencesCleared: true, databaseDeletion: 'deleted' });
        };
        request.onerror = () => {
          if (settled) return;
          const error: StorageError = {
            code: 'STORAGE_DELETE_FAILED',
            message:
              'The journal database could not be deleted. Your data may still exist in this browser. You can try again.',
            cause: request.error,
          };
          setDeletionStatus({ state: 'failed', recordsCleared, preferencesCleared, error });
          settle({
            status: 'failed',
            recordsCleared,
            preferencesCleared,
            databaseDeletion: 'failed',
            error,
          });
        };
      } catch (cause) {
        const error: StorageError = {
          code: 'STORAGE_DELETE_FAILED',
          message: 'The journal database could not be deleted. Your data may still exist in this browser. You can try again.',
          cause,
        };
        setDeletionStatus({ state: 'failed', recordsCleared, preferencesCleared, error });
        settle({
          status: 'failed',
          recordsCleared,
          preferencesCleared,
          databaseDeletion: 'failed',
          error,
        });
      }
    });
  }

  function deleteEverything(): Promise<DeleteOutcome> {
    if (activeDeletion) return activeDeletion;
    let run: Promise<DeleteOutcome>;
    run = runDeletion().finally(() => {
      if (activeDeletion === run) activeDeletion = null;
    });
    activeDeletion = run;
    return run;
  }

  function close(): void {
    closeDatabase();
  }

  return {
    open,
    loadAll,
    getRecord,
    putRecord,
    deleteRecord,
    replaceAll,
    applyImport,
    loadPreferences,
    savePreferences,
    deleteEverything,
    getDeletionStatus,
    subscribeDeletion,
    getQuarantined,
    subscribeQuarantine,
    close,
  };
}
