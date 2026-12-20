/**
 * Gekkabijin — initial repository load (WO-03C-F, IR-05).
 *
 * Runs the startup reads in a fixed order and returns the application state
 * they produce. The repository is the single source of truth for quarantine
 * state: `loadAll()` can discover new corrupt records after `open()` has
 * already inspected the store, so the final snapshot is read from
 * `getQuarantined()` after all initial reads complete. Use of the earlier
 * `open()` snapshot would overwrite a newer quarantine notification with a
 * stale list.
 */

import type { DayRecord } from '../domain';
import {
  type QuarantinedRecord,
  type Repository,
  type StorageError,
  type StoredPreferences,
} from '../storage/contract';

export interface InitialLoadState {
  readonly records: readonly DayRecord[];
  readonly preferences: StoredPreferences;
  readonly quarantined: readonly QuarantinedRecord[];
}

export type InitialLoadResult =
  | { readonly ok: true; readonly value: InitialLoadState }
  | { readonly ok: false; readonly error: StorageError };

export async function loadInitialState(repo: Repository): Promise<InitialLoadResult> {
  const opened = await repo.open();
  if (!opened.ok) return { ok: false, error: opened.error };

  const [recordsResult, preferencesResult] = await Promise.all([repo.loadAll(), repo.loadPreferences()]);
  if (!recordsResult.ok) return { ok: false, error: recordsResult.error };
  if (!preferencesResult.ok) return { ok: false, error: preferencesResult.error };

  return {
    ok: true,
    value: {
      records: recordsResult.value,
      preferences: preferencesResult.value,
      quarantined: repo.getQuarantined(),
    },
  };
}
