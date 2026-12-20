/**
 * Gekkabijin — the persistence contract (Stage C, WO-03 / WO-03A).
 *
 * This module is the boundary between the application state layer and the
 * storage implementation. It declares:
 *
 *  - the storage error taxonomy (`STORAGE_*`, the part of
 *    `docs/VALIDATION-SPEC.md` §7 that Stage C was told to define);
 *  - the versioned preference record (theme, estimate visibility, onboarding
 *    acknowledgement, reminder dismissals and the boundary-confirmation
 *    interaction answers — never a record field, D-16/D-22);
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
 *  - an import is applied in one transaction together with any preferences
 *    it restores;
 *  - full deletion exposes an explicit lifecycle (`idle`, `deleting`,
 *    `blocked`, `deleted`, `failed`) and reports whether the stores were
 *    cleared and whether the database itself was removed or failed;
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
  /** Removing the database itself failed after the stores were cleared. */
  | 'STORAGE_DELETE_FAILED'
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
  /** Whether the first-use journal/medical-boundary notice was acknowledged. */
  readonly onboardingAcknowledged: boolean;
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
  onboardingAcknowledged: false,
  answers: {},
  presentations: {},
  reminderDismissals: [],
};

const THEMES: readonly ThemePreference[] = ['light', 'dark', 'system'];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validate and normalize a preference value. A legacy preference object
 * without `onboardingAcknowledged` (schema version 1 exports or rows) is
 * accepted and normalized to `false`; every other malformed value returns
 * `null` and is never trusted or repaired into a different meaning.
 */
export function normalizePreferences(value: unknown): StoredPreferences | null {
  if (!isObject(value)) return null;
  if (!THEMES.includes(value.theme as ThemePreference)) return null;
  if (typeof value.showEstimates !== 'boolean') return null;
  if (value.onboardingAcknowledged !== undefined && typeof value.onboardingAcknowledged !== 'boolean') {
    return null;
  }
  if (!isObject(value.answers) || !isObject(value.presentations)) return null;
  if (!Array.isArray(value.reminderDismissals)) return null;
  if (!value.reminderDismissals.every((key) => typeof key === 'string')) return null;
  return {
    theme: value.theme as ThemePreference,
    showEstimates: value.showEstimates,
    onboardingAcknowledged: value.onboardingAcknowledged === true,
    answers: value.answers as Readonly<Record<string, InteractionAnswer>>,
    presentations: value.presentations as Readonly<Record<string, PresentationCounter>>,
    reminderDismissals: value.reminderDismissals as readonly string[],
  };
}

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
  /** Records quarantined during open and any reads so far (WO-03C, IR-05). */
  readonly quarantined: readonly QuarantinedRecord[];
}

/** What kind of import transaction to perform. */
export type ImportApplyMode = 'merge' | 'replace';

/**
 * One atomic import operation. `records` are the records to write: only the
 * additions and explicitly chosen conflict overrides for `merge`, or the
 * complete record set for `replace`. Preferences are written in the same
 * transaction when present.
 */
export interface ImportApply {
  readonly mode: ImportApplyMode;
  readonly records: readonly DayRecord[];
  readonly preferences?: StoredPreferences | null;
}

/** Explicit lifecycle of full deletion. `blocked` is not terminal. */
export type DeletionState = 'idle' | 'deleting' | 'blocked' | 'deleted' | 'failed';

/** Snapshot of the current or last full-deletion operation. */
export interface DeletionStatus {
  readonly state: DeletionState;
  readonly recordsCleared: boolean;
  readonly preferencesCleared: boolean;
  readonly error: StorageError | null;
}

/** Terminal result of the database-level deletion request. */
export type DatabaseDeletionOutcome = 'deleted' | 'failed' | 'not-attempted';

/**
 * The terminal outcome of full deletion, as a discriminated union (WO-03C,
 * IR-OBS-07). The primary discriminator is `status`: a terminal failure is
 * never represented as success. A blocked request is not terminal and is
 * reported through `DeletionStatus` while the promise stays pending.
 *
 * - `status: 'deleted'` — the stores were cleared (or had already been
 *   cleared) and the application-owned database itself was removed.
 * - `status: 'failed'` — either the store-clearing transaction failed
 *   (`databaseDeletion: 'not-attempted'`, nothing was cleared) or the
 *   database removal failed (`databaseDeletion: 'failed'`, the stores were
 *   cleared when `recordsCleared`/`preferencesCleared` are true). `error`
 *   names the failure.
 */
export type DeleteOutcome =
  | {
      readonly status: 'deleted';
      readonly recordsCleared: true;
      readonly preferencesCleared: true;
      readonly databaseDeletion: 'deleted';
    }
  | {
      readonly status: 'failed';
      readonly recordsCleared: boolean;
      readonly preferencesCleared: boolean;
      readonly databaseDeletion: 'failed' | 'not-attempted';
      readonly error: StorageError;
    };

/**
 * The repository boundary (`docs/ARCHITECTURE.md` §5, rule 2). The
 * interface is defined in the domain layer's terms — records in, records
 * out — so storage can be exercised and tested without the UI.
 *
 * Every method resolves to a `StorageResult`. A failure never leaves the
 * store half-written.
 */
export interface Repository {
  /**
   * Open (and if necessary migrate) the store. Refuses while a deletion
   * request is deleting or blocked, so the repository cannot block itself.
   */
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

  /**
   * Apply an import atomically: records (merge additions/overrides or the
   * full replacement set) and optional preferences land together or not at
   * all. Resolves with the number of records written.
   */
  applyImport(input: ImportApply): Promise<StorageResult<number>>;

  /** The stored preferences, or the defaults when the store is empty. */
  loadPreferences(): Promise<StorageResult<StoredPreferences>>;

  /** Store the preferences. */
  savePreferences(preferences: StoredPreferences): Promise<StorageResult<StoredPreferences>>;

  /**
   * Complete deletion: clear every record and every preference, then remove
   * the application-owned database itself. This works without an open
   * connection, so a retry after a failed attempt is possible. A `blocked`
   * event is reported through the deletion status, while this promise stays
   * pending until the same request succeeds or errors. A call made while a
   * request is already deleting or blocked returns that same pending promise;
   * it never starts a second competing deletion request.
   */
  deleteEverything(): Promise<DeleteOutcome>;

  /** The current or last full-deletion lifecycle snapshot. */
  getDeletionStatus(): DeletionStatus;

  /**
   * The quarantined records discovered so far in this repository session.
   * New quarantine entries discovered by any read (for example `loadAll`)
   * are included; duplicates are never added.
   */
  getQuarantined(): readonly QuarantinedRecord[];

  /**
   * Subscribe to quarantine changes (WO-03C, IR-05). The listener is called
   * immediately with the current list and again whenever a read discovers a
   * new quarantined record. Returns an unsubscribe function.
   */
  subscribeQuarantine(listener: (quarantined: readonly QuarantinedRecord[]) => void): () => void;

  /**
   * Subscribe to full-deletion lifecycle changes. The listener is called
   * immediately with the current status. Returns an unsubscribe function.
   */
  subscribeDeletion(listener: (status: DeletionStatus) => void): () => void;

  /** Release the database connection. */
  close(): void;
}
