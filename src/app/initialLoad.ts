/**
 * Gekkabijin — initial repository load (WO-03C-F, IR-05; WO-06).
 *
 * Runs the startup reads in a fixed order and returns the application state
 * they produce. The repository is the single source of truth for quarantine
 * state: `loadAll()` can discover new corrupt records after `open()` has
 * already inspected the store, so the final snapshot is read from
 * `getQuarantined()` after all initial reads complete. Use of the earlier
 * `open()` snapshot would overwrite a newer quarantine notification with a
 * stale list.
 *
 * WO-06 adds `loadDrafts()`: active drafts, invalid draft rows and the
 * database epoch. No draft is applied to any screen here.
 */

import type { DayRecord } from '../domain';
import type { ActiveDraftRow, InvalidDraftInfo } from '../storage/draftContract';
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
  readonly draftEpoch: string;
  readonly drafts: readonly ActiveDraftRow[];
  readonly invalidDrafts: readonly InvalidDraftInfo[];
}

export type InitialLoadResult =
  | { readonly ok: true; readonly value: InitialLoadState }
  | { readonly ok: false; readonly error: StorageError };

export async function loadInitialState(repo: Repository): Promise<InitialLoadResult> {
  const opened = await repo.open();
  if (!opened.ok) return { ok: false, error: opened.error };

  const [recordsResult, preferencesResult, draftsResult] = await Promise.all([
    repo.loadAll(),
    repo.loadPreferences(),
    repo.loadDrafts(),
  ]);
  if (!recordsResult.ok) return { ok: false, error: recordsResult.error };
  if (!preferencesResult.ok) return { ok: false, error: preferencesResult.error };
  if (!draftsResult.ok) return { ok: false, error: draftsResult.error };

  return {
    ok: true,
    value: {
      records: recordsResult.value,
      preferences: preferencesResult.value,
      quarantined: repo.getQuarantined(),
      draftEpoch: draftsResult.value.epoch,
      drafts: draftsResult.value.drafts,
      invalidDrafts: draftsResult.value.invalid,
    },
  };
}
