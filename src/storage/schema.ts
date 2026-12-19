/**
 * Gekkabijin — IndexedDB schema and migrations (Stage C, WO-03 / WO-03A).
 *
 * The database stores only user-owned data: the day records (`records`,
 * keyed by the local calendar date) and the single preferences row
 * (`preferences`, keyed by `key`). Derived values — episodes, intervals,
 * statistics, estimates — are never stored.
 *
 * Version management is explicit: `SCHEMA_VERSION` is the version this build
 * opens. A database newer than this build is never downgraded
 * (`STORAGE_VERSION_TOO_NEW`). Each migration is a small, ordered step in
 * `MIGRATIONS`, applied inside the `versionchange` transaction so a failed
 * step aborts the whole upgrade.
 */

/** The database name (origin-scoped by the browser). */
export const DATABASE_NAME = 'gekkabijin';

/** The schema version this build understands. */
export const SCHEMA_VERSION = 2;

/** Object store holding the day records, keyed by `date`. */
export const RECORDS_STORE = 'records';

/** Object store holding the preferences row, keyed by `key`. */
export const PREFERENCES_STORE = 'preferences';

/** The single key of the preferences row. */
export const PREFERENCES_KEY = 'app';

/** One migration step: bring the database from `version - 1` to `version`. */
export type Migration = (db: IDBDatabase, transaction: IDBTransaction | null) => void;

/**
 * The ordered migration steps. Key = the schema version the step produces.
 * Step 1 is the initial schema. Never edit a published step: add a new one.
 */
export const MIGRATIONS: ReadonlyMap<number, Migration> = new Map<number, Migration>([
  [
    1,
    (db) => {
      if (!db.objectStoreNames.contains(RECORDS_STORE)) {
        db.createObjectStore(RECORDS_STORE, { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains(PREFERENCES_STORE)) {
        db.createObjectStore(PREFERENCES_STORE, { keyPath: 'key' });
      }
    },
  ],
  [
    2,
    (_db, transaction) => {
      if (!transaction) {
        throw new Error('Migration 2 requires an active upgrade transaction.');
      }
      // Schema version 2 adds `onboardingAcknowledged` to the preferences
      // row. Existing rows keep their values and receive `false` (the first
      // WO-03A launch shows the first-use notice once). A malformed row is
      // left exactly as it is so the repository reports it as corrupt; it is
      // never silently repaired into different meaning.
      const store = transaction.objectStore(PREFERENCES_STORE);
      const request = store.get(PREFERENCES_KEY);
      request.onsuccess = () => {
        const row = request.result as { key?: unknown; value?: unknown } | undefined;
        if (!row || typeof row !== 'object' || row.value === null || typeof row.value !== 'object') return;
        const value = row.value as Record<string, unknown>;
        if (typeof value.onboardingAcknowledged === 'boolean') return;
        store.put({ key: PREFERENCES_KEY, value: { ...value, onboardingAcknowledged: false } });
      };
      request.onerror = () => {
        try {
          transaction.abort();
        } catch {
          // The transaction may already be inactive; the upgrade fails.
        }
      };
    },
  ],
]);

/**
 * Apply every migration step from `oldVersion` to `newVersion`. Throws when
 * a step is missing or a step throws; the caller aborts the transaction, so
 * the previous schema state is kept.
 */
export function runMigrations(
  db: IDBDatabase,
  oldVersion: number,
  newVersion: number,
  transaction: IDBTransaction | null,
): void {
  for (let version = oldVersion + 1; version <= newVersion; version++) {
    const migration = MIGRATIONS.get(version);
    if (!migration) {
      throw new Error(`No migration is defined for schema version ${version}.`);
    }
    migration(db, transaction);
  }
}
