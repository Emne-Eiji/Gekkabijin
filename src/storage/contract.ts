/**
 * Gekkabijin — the persistence contract (Stage C, WO-03).
 *
 * This module is the boundary between the application state layer and the
 * storage implementation. It declares:
 *
 *  - the storage error taxonomy (`STORAGE_*`, the part of
 *    `docs/VALIDATION-SPEC.md` §7 that Stage C was told to define);
 *  - the versioned preference record (theme, estimate visibility, reminder
 *    dismissals and the boundary-confirmation interaction answers — never a
 *    record field, D-16/D-22);
 *  - the repository interface every storage implementation satisfies.
 *
 * Rules that shape this contract:
 *  - the store contains **only user records** (`docs/DOMAIN-MODEL.md` §6);
 *    episodes, intervals, statistics and estimates are derived, never stored;
 *  - one record per date; a create on an existing date is rejected
 *    (`DUPLICATE_DATE`, D-04) — no silent last-write-wins;
 *  - every write stamps `updatedAt` (an RFC 3339 UTC instant used for
 *    ordering and multi-tab resolution, never displayed as a calendar day);
 *  - a write is either complete or leaves the store untouched;
 *  - the UI never touches an IndexedDB transaction: it speaks records in,
 *    records out.
 *
 * The domain layer stays pure: nothing here imports React, and nothing here
 * is imported by `src/domain/`.
 */

import type { DayRecord, InteractionAnswer, PresentationCounter } from '../domain';

/** The theme preference of the application (display only, never a record). */
export type ThemePreference = 'light' | 'dark' | 'system';

/**
 * Storage failure codes. The `STORAGE_*` family is reserved in
 * `docs/VALIDATION-SPEC.md` §7 for the persistence stage; these are its
 * members. The code is the contract; the message is for people.
 */
export type StorageErrorCode =
  /** IndexedDB is not available (disabled, unsupported browser, blocked). */
  | 'STORAGE_UNAVAILABLE'
  /** `open()` failed for a reason the runtime did not explain. */
  | 'STORAGE_OPEN_FAILED'
  /** A version change is blocked by another open connection. */
  | 'STORAGE_BLOCKED'
  /** The stored schema is newer than this build understands. Never downgraded. */
  | 'STORAGE_VERSION_TOO_NEW'
  /** The device storage quota is exhausted. */
  | 'STORAGE_QUOTA'
  /** Stored data failed validation on read and was quarantined, not trusted. */
  | 'STORAGE_CORRUPT'
  /** A read transaction failed. */
  | 'STORAGE_READ_FAILED'
  /** A write transaction failed or was aborted. */
  | 'STORAGE_WRITE_FAILED'
  /** A migration could not complete; the previous state was restored. */
  | 'STORAGE_MIGRATION_FAILED'
  /** The candidate record failed domain validation at the persistence boundary. */
  | 'VALIDATION_FAILED'
  /** A create targeted a date that already has a record (D-04). */
  | 'DUPLICATE_DATE'
  /** An update targeted a date that has no record. */
  | 'RECORD_NOT_FOUND';

/** A typed, actionable storage failure. */
export interface StorageError {
  readonly code: StorageErrorCode;
  readonly message: string;
  readonly cause?: unknown;
}

/** The storage result shape: never a bare value, never a silent default. */
export type StorageResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: StorageError };

/**
 * The user-controlled state kept beside the records — and never inside a
 * record. Everything here is a presentation or interaction fact:
 * reminder dismissals and boundary-question answers never create, edit or
 * remove a record, a classification or a boundary assertion (D-16, D-22).
 */
export interface StoredPreferences {
  readonly theme: ThemePreference;
  /** Whether the estimate card is shown at all (the estimate itself is derived). */
  readonly showEstimates: boolean;
  /** Boundary-question answers, keyed by `${period}:${question}`. */
  readonly answers: Readonly<Record<string, InteractionAnswer>>;
  /** Shared presentation counters, keyed by `${period}:${question}`. */
  readonly presentations: Readonly<Record<string, PresentationCounter>>;
  /** Dismissed follow-ups, keyed by the reminder's stable key. */
  readonly reminderDismissals: readonly string[];
}

/** The preferences a fresh installation starts with. */
export const DEFAULT_PREFERENCES: StoredPreferences = {
  theme: 'system',
  showEstimates: true,
  answers: {},
  presentations: {},
  reminderDismissals: [],
};

/**
 * A record that failed validation while being read or migrated. Quarantined
 * records are reported, never silently dropped and never repaired
 * (`docs/VALIDATION-SPEC.md` §8).
 */
export interface QuarantinedRecord {
  readonly date: string;
  readonly reason: string;
}

/** What the repository knows about the store it opened. */
export interface RepositoryInfo {
  /** The schema version of the open database. */
  readonly version: number;
  /** The number of records currently stored. */
  readonly recordCount: number;
  /** Records that were quarantined when the store was opened or migrated. */
  readonly quarantined: readonly QuarantinedRecord[];
}

/**
 * The repository boundary (`docs/ARCHITECTURE.md` §5, rule 2). The
 * interface is defined in the domain layer's terms — records in, records
 * out — so storage can be exercised and tested without the UI.
 *
 * Every method resolves to a `StorageResult`. A failure never leaves the
 * store half-written.
 */
export interface Repository {
  /** Open (and if necessary migrate) the store. */
  open(): Promise<StorageResult<RepositoryInfo>>;

  /** Every stored record, ordered by date. */
  loadAll(): Promise<StorageResult<DayRecord[]>>;

  /** One record by date, or `null` when the date has no record. */
  getRecord(date: string): Promise<StorageResult<DayRecord | null>>;

  /**
   * Store a record. `mode: 'create'` rejects an existing date
   * (`DUPLICATE_DATE`); `mode: 'update'` requires an existing date.
   * `updatedAt` is stamped by the repository on every write.
   */
  putRecord(record: DayRecord, mode: 'create' | 'update'): Promise<StorageResult<DayRecord>>;

  /** Remove one record. Resolves with `false` when the date had no record. */
  deleteRecord(date: string): Promise<StorageResult<boolean>>;

  /**
   * Replace the entire record set in one transaction: either every record
   * lands or the previous set is untouched (`docs/VALIDATION-SPEC.md` §5,
   * atomicity).
   */
  replaceAll(records: readonly DayRecord[]): Promise<StorageResult<number>>;

  /** The stored preferences, or the defaults when the store is empty. */
  loadPreferences(): Promise<StorageResult<StoredPreferences>>;

  /** Store the preferences. */
  savePreferences(preferences: StoredPreferences): Promise<StorageResult<StoredPreferences>>;

  /**
   * Complete deletion: remove every record, every preference and the
   * application-owned stores themselves (`docs/DOMAIN-MODEL.md` §8).
   */
  deleteEverything(): Promise<StorageResult<void>>;

  /** Release the database connection. */
  close(): void;
}
