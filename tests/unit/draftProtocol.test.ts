import { describe, expect, it, vi } from 'vitest';
import { IDBFactory, IDBObjectStore as FakeIDBObjectStore } from 'fake-indexeddb';
import type { DayRecord } from '../../src/domain';
import { blankDraft, savedRecordSignature } from '../../src/data/recordDraft';
import type { RecordDraft } from '../../src/data/types';
import { loadInitialState } from '../../src/app/initialLoad';
import type { Repository } from '../../src/storage/contract';
import {
  DRAFT_FORMAT_VERSION,
  DRAFT_META_KEY,
  draftBaseMatchesRecord,
  draftBaseSnapshot,
  type DraftFence,
} from '../../src/storage/draftContract';
import { createIndexedDbRepository } from '../../src/storage/indexedDbRepository';
import {
  DRAFT_META_STORE,
  DRAFTS_STORE,
  PREFERENCES_KEY,
  PREFERENCES_STORE,
  RECORDS_STORE,
  SCHEMA_VERSION,
} from '../../src/storage/schema';

const LOCAL_NOON = new Date(2026, 11, 19, 12, 0, 0);
const D = '2026-12-10';
const D2 = '2026-12-11';

function counter(prefix = 'id'): () => string {
  let n = 0;
  return () => `${prefix}-${++n}`;
}

function draftFor(date = D, notes = 'draft note'): RecordDraft {
  return { ...blankDraft(date), notes };
}

function record(date = D, notes = 'saved note'): DayRecord {
  return { date, journal: { notes } } as DayRecord;
}

interface Opened {
  repo: Repository;
  factory: IDBFactory;
  name: string;
  randomId: () => string;
}

async function openRepository(
  options: { factory?: IDBFactory; name?: string; randomId?: () => string; clock?: () => Date } = {},
): Promise<Opened> {
  const factory = options.factory ?? new IDBFactory();
  const name = options.name ?? `wo06-test-${Math.random().toString(36).slice(2)}`;
  const randomId = options.randomId ?? counter('r');
  const repo = createIndexedDbRepository({
    factory,
    name,
    clock: options.clock ?? (() => LOCAL_NOON),
    randomId,
  });
  const opened = await repo.open();
  expect(opened.ok).toBe(true);
  return { repo, factory, name, randomId };
}

async function epochOf(repo: Repository): Promise<string> {
  const read = await repo.loadDrafts();
  expect(read.ok).toBe(true);
  return read.ok ? read.value.epoch : '';
}

async function emptyFence(repo: Repository, date = D): Promise<DraftFence> {
  const read = await repo.getDraft(date);
  expect(read.ok).toBe(true);
  if (!read.ok) throw new Error('unreachable');
  const { epoch, slot } = read.value;
  if (slot.state === 'none') return { date, epoch, expectedRevision: 0, ownerToken: null };
  if (slot.state === 'cleared') return { date, epoch, expectedRevision: slot.revision, ownerToken: null };
  throw new Error(`Slot is ${slot.state}`);
}

async function createActive(repo: Repository, date = D, notes = 'draft note', sessionId = 'session-a') {
  const fence = await emptyFence(repo, date);
  const result = await repo.putDraft({ fence, draft: draftFor(date, notes), base: draftBaseSnapshot(undefined), sessionId });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error('create failed');
  return result.value;
}

function rawOpen(
  factory: IDBFactory,
  name: string,
  version?: number,
  setup?: (db: IDBDatabase, tx: IDBTransaction | null) => void,
  initial?: (db: IDBDatabase, tx: IDBTransaction) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = version === undefined ? factory.open(name) : factory.open(name, version);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (setup) setup(db, request.transaction);
      else {
        if (!db.objectStoreNames.contains(RECORDS_STORE)) db.createObjectStore(RECORDS_STORE, { keyPath: 'date' });
        if (!db.objectStoreNames.contains(PREFERENCES_STORE)) {
          db.createObjectStore(PREFERENCES_STORE, { keyPath: 'key' });
        }
        if ((version ?? 3) >= 3) {
          if (!db.objectStoreNames.contains(DRAFTS_STORE)) db.createObjectStore(DRAFTS_STORE, { keyPath: 'date' });
          if (!db.objectStoreNames.contains(DRAFT_META_STORE)) {
            db.createObjectStore(DRAFT_META_STORE, { keyPath: 'key' });
          }
        }
      }
      if (initial && request.transaction) initial(db, request.transaction);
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

function rawGet<T>(db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const get = tx.objectStore(storeName).get(key);
    get.onsuccess = () => resolve(get.result as T | undefined);
    get.onerror = () => reject(get.error);
  });
}

function errorCause(result: { ok: false; error: { cause?: unknown } }): Record<string, unknown> {
  return result.error.cause as Record<string, unknown>;
}

describe('WO-06 protocol — create, update, adoption and fencing (C-01 … C-10)', () => {
  it('C-01 initial create commits Active(1, T); a second create at the same fence conflicts', async () => {
    const { repo } = await openRepository();
    const fence = await emptyFence(repo);
    expect(fence.expectedRevision).toBe(0);
    const first = await repo.putDraft({ fence, draft: draftFor(), base: draftBaseSnapshot(undefined), sessionId: 'a' });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value.row.revision).toBe(1);
    expect(first.value.row.ownerToken).toBeTruthy();
    expect(first.value.fence.expectedRevision).toBe(1);
    expect(first.value.fence.ownerToken).toBe(first.value.row.ownerToken);

    const second = await repo.putDraft({ fence, draft: draftFor(D, 'other'), base: draftBaseSnapshot(undefined), sessionId: 'b' });
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.error.code).toBe('DRAFT_CONFLICT');
      expect(errorCause(second)).toMatchObject({ reason: 'revision', currentState: 'active', currentRevision: 1 });
    }
    const stored = await repo.getDraft(D);
    expect(stored.ok && stored.value.slot.state === 'active' && stored.value.slot.row.ownerSessionId).toBe('a');
    repo.close();
  });

  it('C-02 ordinary update by the owner bumps the revision and keeps the token', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const updated = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'edited'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-a',
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.value.row.revision).toBe(2);
      expect(updated.value.row.ownerToken).toBe(created.fence.ownerToken);
      expect(updated.value.row.draft.notes).toBe('edited');
    }
    repo.close();
  });

  it('C-03 same writer stale revision is rejected (old clientId defect closed)', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const first = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'v2'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-a',
    });
    expect(first.ok).toBe(true);
    const stale = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'stale'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-a',
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.error.code).toBe('DRAFT_CONFLICT');
      expect(errorCause(stale).reason).toBe('revision');
    }
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.draft.notes).toBe('v2');
    repo.close();
  });

  it('C-04 obsolete owner token at the current revision conflicts; C-05 null token on active conflicts', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const wrongToken = await repo.putDraft({
      fence: { ...created.fence, ownerToken: 'not-the-owner' },
      draft: draftFor(D, 'wrong'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-b',
    });
    expect(wrongToken.ok).toBe(false);
    if (!wrongToken.ok) expect(errorCause(wrongToken).reason).toBe('ownership');
    const nullToken = await repo.putDraft({
      fence: { ...created.fence, ownerToken: null },
      draft: draftFor(D, 'wrong'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-b',
    });
    expect(nullToken.ok).toBe(false);
    if (!nullToken.ok) expect(errorCause(nullToken).reason).toBe('ownership');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.revision).toBe(1);
    repo.close();
  });

  it('C-06 / C-25 adoption fences the previous owner; two adoptions at the same revision have one winner', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const adopted = await repo.adoptDraft({ date: D, epoch: created.fence.epoch, expectedRevision: 1, sessionId: 'b' });
    expect(adopted.ok).toBe(true);
    if (!adopted.ok) return;
    expect(adopted.value.row.revision).toBe(2);
    expect(adopted.value.row.ownerToken).not.toBe(created.fence.ownerToken);
    expect(adopted.value.row.draft.notes).toBe('draft note');

    const racing = await repo.adoptDraft({ date: D, epoch: created.fence.epoch, expectedRevision: 1, sessionId: 'c' });
    expect(racing.ok).toBe(false);
    if (!racing.ok) {
      expect(racing.error.code).toBe('DRAFT_CONFLICT');
      expect(errorCause(racing).reason).toBe('revision');
    }
    const oldUpdate = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'old owner'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-a',
    });
    expect(oldUpdate.ok).toBe(false);
    const oldDiscard = await repo.discardDraft(created.fence);
    expect(oldDiscard.ok).toBe(false && oldDiscard.ok ? true : false);
    expect(oldDiscard.ok).toBe(false);
    const oldSave = await repo.saveRecordAndClearDraft({
      record: record(),
      mode: 'create',
      baseSignature: null,
      fence: created.fence,
    });
    expect(oldSave.ok).toBe(false);
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.revision).toBe(2);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.ownerSessionId).toBe('b');
    repo.close();
  });

  it('C-07 two adoptions at the same revision serialize with exactly one winner', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const [a, b] = await Promise.all([
      repo.adoptDraft({ date: D, epoch: created.fence.epoch, expectedRevision: 1, sessionId: 'b1' }),
      repo.adoptDraft({ date: D, epoch: created.fence.epoch, expectedRevision: 1, sessionId: 'b2' }),
    ]);
    const successes = [a, b].filter((result) => result.ok);
    const failures = [a, b].filter((result) => !result.ok);
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    const winner = successes[0];
    if (winner.ok) expect(winner.value.row.revision).toBe(2);
    repo.close();
  });

  it('C-08 wrong epoch is rejected by every operation and writes nothing', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D), 'create');
    const created = await createActive(repo);
    const staleEpoch = { ...created.fence, epoch: 'wrong-epoch' };
    const put = await repo.putDraft({ fence: staleEpoch, draft: draftFor(D, 'x'), base: draftBaseSnapshot(undefined), sessionId: 'a' });
    expect(put.ok).toBe(false);
    if (!put.ok) expect(errorCause(put).reason).toBe('epoch');
    const adopt = await repo.adoptDraft({ date: D, epoch: 'wrong-epoch', expectedRevision: 1, sessionId: 'b' });
    expect(adopt.ok).toBe(false);
    if (!adopt.ok) expect(errorCause(adopt).reason).toBe('epoch');
    const discard = await repo.discardDraft(staleEpoch);
    expect(discard.ok).toBe(false);
    if (!discard.ok) expect(errorCause(discard).reason).toBe('epoch');
    const save = await repo.saveRecordAndClearDraft({
      record: record(D, 'new'),
      mode: 'update',
      baseSignature: savedRecordSignature(record(D)),
      fence: staleEpoch,
    });
    expect(save.ok).toBe(false);
    if (!save.ok) expect(errorCause(save).reason).toBe('epoch');
    const overwrite = await repo.overwriteRecordAndClearDraft({
      record: record(D, 'new'),
      observedRecordSignature: savedRecordSignature(record(D)),
      fence: staleEpoch,
    });
    expect(overwrite.ok).toBe(false);
    if (!overwrite.ok) expect(errorCause(overwrite).reason).toBe('epoch');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.revision).toBe(1);
    const stored = await repo.getRecord(D);
    expect(stored.ok && stored.value?.journal?.notes).toBe('saved note');
    repo.close();
  });

  it('C-09 a writer that never committed its first write fails after another session saved the date', async () => {
    const { repo } = await openRepository();
    const fence = await emptyFence(repo);
    const save = await repo.saveRecordAndClearDraft({ record: record(), mode: 'create', baseSignature: null, fence });
    expect(save.ok).toBe(true);
    const stale = await repo.putDraft({ fence, draft: draftFor(D, 'late'), base: draftBaseSnapshot(undefined), sessionId: 'b' });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.error.code).toBe('DRAFT_CONFLICT');
      expect(errorCause(stale)).toMatchObject({ reason: 'revision', currentState: 'cleared', currentRevision: 1 });
    }
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'cleared' && slot.value.slot.revision).toBe(1);
    repo.close();
  });

  it('C-10 a no-owner fence at Cleared(r) conflicts after another session created Active(r+1)', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const discarded = await repo.discardDraft(created.fence);
    expect(discarded.ok).toBe(true);
    const clearedFence = await emptyFence(repo);
    expect(clearedFence.expectedRevision).toBe(2);
    const reused = await repo.putDraft({
      fence: clearedFence,
      draft: draftFor(D, 'new segment'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'b',
    });
    expect(reused.ok).toBe(true);
    if (reused.ok) expect(reused.value.row.revision).toBe(3);
    const stale = await repo.putDraft({
      fence: clearedFence,
      draft: draftFor(D, 'stale segment'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'c',
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.code).toBe('DRAFT_CONFLICT');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.draft.notes).toBe('new segment');
    repo.close();
  });
});

describe('WO-06 protocol — stale writers and stale deletes (C-11 … C-17, C-27)', () => {
  it('C-11 stale writer after Save is rejected; record and tombstone are intact', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const save = await repo.saveRecordAndClearDraft({
      record: record(D, 'final'),
      mode: 'create',
      baseSignature: null,
      fence: created.fence,
    });
    expect(save.ok).toBe(true);
    if (save.ok) expect(save.value.draftRevision).toBe(2);
    const stale = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'stale'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-b',
    });
    expect(stale.ok).toBe(false);
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'cleared' && slot.value.slot.revision).toBe(2);
    const stored = await repo.getRecord(D);
    expect(stored.ok && stored.value?.journal?.notes).toBe('final');
    repo.close();
  });

  it('C-12 / C-13 stale writer after Discard (or clean reversion) is rejected', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const discarded = await repo.discardDraft(created.fence);
    expect(discarded.ok).toBe(true);
    if (discarded.ok) expect(discarded.value.revision).toBe(2);
    const stale = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'recreate'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-a',
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(errorCause(stale).reason).toBe('revision');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'cleared' && slot.value.slot.revision).toBe(2);
    repo.close();
  });

  it('C-14 replaceAll clears drafts and regenerates the epoch with the injected generator', async () => {
    const randomId = counter('gen');
    const { repo, factory, name } = await openRepository({ randomId });
    const epochBefore = await epochOf(repo);
    const created = await createActive(repo);
    const replaced = await repo.replaceAll([record(D2, 'replacement')]);
    expect(replaced.ok).toBe(true);
    const epochAfter = await epochOf(repo);
    expect(epochAfter).not.toBe(epochBefore);
    // gen-1 seeded migration 3, gen-2 was the draft owner token, gen-3 the new epoch.
    expect(epochAfter).toBe('gen-3');
    const stale = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'stale epoch'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-b',
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.error.code).toBe('DRAFT_CONFLICT');
      expect(errorCause(stale).reason).toBe('epoch');
    }
    const raw = await rawOpen(factory, name);
    const slots = await new Promise<unknown[]>((resolve, reject) => {
      const tx = raw.transaction(DRAFTS_STORE, 'readonly');
      const get = tx.objectStore(DRAFTS_STORE).getAll();
      get.onsuccess = () => resolve(get.result as unknown[]);
      get.onerror = () => reject(get.error);
    });
    raw.close();
    expect(slots).toEqual([]);
    repo.close();
  });

  it('C-15 full-deletion clear writes a fresh epoch; old-epoch writers fail even if database removal fails', async () => {
    const { repo, factory, name } = await openRepository();
    const epochBefore = await epochOf(repo);
    await createActive(repo);
    vi.spyOn(factory, 'deleteDatabase').mockImplementation(() => {
      const request = { onsuccess: null, onerror: null, onblocked: null, error: new Error('delete failed') } as unknown as IDBOpenDBRequest;
      queueMicrotask(() => request.onerror?.(new Event('error')));
      return request;
    });
    const outcome = await repo.deleteEverything();
    expect(outcome.status).toBe('failed');
    if (outcome.status === 'failed') {
      expect(outcome.draftsCleared).toBe(true);
      expect(outcome.databaseDeletion).toBe('failed');
    }
    vi.restoreAllMocks();
    const reopened = await openRepository({ factory, name });
    const epochAfter = await epochOf(reopened.repo);
    expect(epochAfter).not.toBe(epochBefore);
    const stale = await reopened.repo.putDraft({
      fence: { date: D, epoch: epochBefore, expectedRevision: 1, ownerToken: null },
      draft: draftFor(D, 'stale'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'a',
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(errorCause(stale).reason).toBe('epoch');
    const drafts = await reopened.repo.loadDrafts();
    expect(drafts.ok && drafts.value.drafts).toEqual([]);
    const records = await reopened.repo.loadAll();
    expect(records.ok && records.value).toEqual([]);
    reopened.repo.close();
    repo.close();
  });

  it('C-16 / C-17 stale and older-token discards never delete a newer draft', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const discarded = await repo.discardDraft(created.fence);
    expect(discarded.ok).toBe(true);
    const staleDelete = await repo.discardDraft(created.fence);
    expect(staleDelete.ok).toBe(false);
    if (!staleDelete.ok) {
      expect(staleDelete.error.code).toBe('DRAFT_CONFLICT');
      expect(errorCause(staleDelete).currentState).toBe('cleared');
    }

    const next = await repo.putDraft({
      fence: { ...created.fence, expectedRevision: 2, ownerToken: null },
      draft: draftFor(D, 'new'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'b',
    });
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    const adopted = await repo.adoptDraft({ date: D, epoch: created.fence.epoch, expectedRevision: 3, sessionId: 'owner-b' });
    expect(adopted.ok).toBe(true);
    const oldOwnerDiscard = await repo.discardDraft(next.value.fence);
    expect(oldOwnerDiscard.ok).toBe(false);
    if (!oldOwnerDiscard.ok) expect(errorCause(oldOwnerDiscard).reason).toBe('revision');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.ownerSessionId).toBe('owner-b');
    repo.close();
  });

  it('C-27 record deletion writes a cleared tombstone for its date and fences stale writers; other dates stay', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D), 'create');
    await repo.putRecord(record(D2), 'create');
    const created = await createActive(repo);
    const otherCreated = await createActive(repo, D2, 'other draft');
    const removed = await repo.deleteRecord(D);
    expect(removed.ok && removed.value).toBe(true);
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'cleared' && slot.value.slot.revision).toBe(2);

    const stale = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'stale'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-a',
    });
    expect(stale.ok).toBe(false);

    const other = await repo.getDraft(D2);
    expect(other.ok && other.value.slot.state === 'active' && other.value.slot.row.revision).toBe(1);
    expect(otherCreated.fence.expectedRevision).toBe(1);

    const clearedFence = await emptyFence(repo, D);
    expect(clearedFence.expectedRevision).toBe(2);
    const fresh = await repo.putDraft({
      fence: clearedFence,
      draft: draftFor(D, 'fresh edit'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'session-new',
    });
    expect(fresh.ok).toBe(true);
    if (fresh.ok) expect(fresh.value.row.revision).toBe(3);
    repo.close();
  });
});

describe('WO-06 protocol — Save, overwrite and conflict split (C-18 … C-24)', () => {
  it('C-18 Save verifies the exact draft revision and token', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D, 'base'), 'create');
    const baseSig = savedRecordSignature(record(D, 'base'));
    const created = await createActive(repo);
    const wrongRevision = await repo.saveRecordAndClearDraft({
      record: record(D, 'mine'),
      mode: 'update',
      baseSignature: baseSig,
      fence: { ...created.fence, expectedRevision: created.fence.expectedRevision + 1 },
    });
    expect(wrongRevision.ok).toBe(false);
    if (!wrongRevision.ok) {
      expect(wrongRevision.error.code).toBe('DRAFT_CONFLICT');
      expect(errorCause(wrongRevision).reason).toBe('revision');
    }
    const wrongToken = await repo.saveRecordAndClearDraft({
      record: record(D, 'mine'),
      mode: 'update',
      baseSignature: baseSig,
      fence: { ...created.fence, ownerToken: 'wrong-token' },
    });
    expect(wrongToken.ok).toBe(false);
    if (!wrongToken.ok) expect(errorCause(wrongToken).reason).toBe('ownership');
    const stored = await repo.getRecord(D);
    expect(stored.ok && stored.value?.journal?.notes).toBe('base');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.revision).toBe(1);
    repo.close();
  });

  it('C-19 Save at Active(r,T) writes the record and tombstone atomically; other dates are untouched', async () => {
    const { repo } = await openRepository();
    const created = await createActive(repo);
    const other = await createActive(repo, D2, 'other');
    const save = await repo.saveRecordAndClearDraft({
      record: record(D, 'saved'),
      mode: 'create',
      baseSignature: null,
      fence: created.fence,
    });
    expect(save.ok).toBe(true);
    if (save.ok) {
      expect(save.value.record.journal?.notes).toBe('saved');
      expect(save.value.draftRevision).toBe(2);
    }
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'cleared' && slot.value.slot.revision).toBe(2);
    const otherSlot = await repo.getDraft(D2);
    expect(otherSlot.ok && otherSlot.value.slot.state === 'active' && otherSlot.value.slot.row.ownerToken).toBe(
      other.fence.ownerToken,
    );
    repo.close();
  });

  it('C-20 a newer adopted draft cannot be removed by an older Save', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D, 'base'), 'create');
    const baseSig = savedRecordSignature(record(D, 'base'));
    const created = await createActive(repo);
    const adopted = await repo.adoptDraft({ date: D, epoch: created.fence.epoch, expectedRevision: 1, sessionId: 'b' });
    expect(adopted.ok).toBe(true);
    const oldSave = await repo.saveRecordAndClearDraft({
      record: record(D, 'old tab content'),
      mode: 'update',
      baseSignature: baseSig,
      fence: created.fence,
    });
    expect(oldSave.ok).toBe(false);
    if (!oldSave.ok) expect(oldSave.error.code).toBe('DRAFT_CONFLICT');
    const stored = await repo.getRecord(D);
    expect(stored.ok && stored.value?.journal?.notes).toBe('base');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.revision).toBe(2);
    repo.close();
  });

  it('C-21 draft autosave conflict on an unchanged record is DRAFT_CONFLICT, not RECORD_CONFLICT', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D, 'base'), 'create');
    const baseSig = savedRecordSignature(record(D, 'base'));
    const observed = await emptyFence(repo);
    const owner = await repo.putDraft({
      fence: observed,
      draft: draftFor(D, 'tab A'),
      base: draftBaseSnapshot(record(D, 'base')),
      sessionId: 'tab-a',
    });
    expect(owner.ok).toBe(true);
    const stalePut = await repo.putDraft({
      fence: observed,
      draft: draftFor(D, 'tab B'),
      base: draftBaseSnapshot(record(D, 'base')),
      sessionId: 'tab-b',
    });
    expect(stalePut.ok).toBe(false);
    if (!stalePut.ok) expect(stalePut.error.code).toBe('DRAFT_CONFLICT');
    const staleSave = await repo.saveRecordAndClearDraft({
      record: record(D, 'tab B save'),
      mode: 'update',
      baseSignature: baseSig,
      fence: observed,
    });
    expect(staleSave.ok).toBe(false);
    if (!staleSave.ok) {
      expect(staleSave.error.code).toBe('DRAFT_CONFLICT');
      expect(staleSave.error.code).not.toBe('RECORD_CONFLICT');
    }
    repo.close();
  });

  it('C-22 RECORD_CONFLICT is returned only when the stored record content changed', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D, 'base'), 'create');
    const baseSig = savedRecordSignature(record(D, 'base'));
    const created = await createActive(repo);
    await repo.putRecord(record(D, 'changed elsewhere'), 'update');
    const save = await repo.saveRecordAndClearDraft({
      record: record(D, 'mine'),
      mode: 'update',
      baseSignature: baseSig,
      fence: created.fence,
    });
    expect(save.ok).toBe(false);
    if (!save.ok) expect(save.error.code).toBe('RECORD_CONFLICT');
    const stored = await repo.getRecord(D);
    expect(stored.ok && stored.value?.journal?.notes).toBe('changed elsewhere');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.revision).toBe(1);
    repo.close();
  });

  it('C-23 import merge keeps the draft and detects a changed saved-record base', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D, 'base'), 'create');
    const base = draftBaseSnapshot(record(D, 'base'));
    const created = await repo.putDraft({ fence: await emptyFence(repo), draft: draftFor(D, 'draft'), base, sessionId: 'a' });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const merged = await repo.applyImport({ mode: 'merge', records: [record(D, 'imported')] });
    expect(merged.ok).toBe(true);
    const current = await repo.getRecord(D);
    expect(current.ok && current.value).not.toBeNull();
    if (current.ok && current.value) {
      expect(draftBaseMatchesRecord(base, current.value)).toBe(false);
    }
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active').toBe(true);

    const save = await repo.saveRecordAndClearDraft({
      record: record(D, 'draft save'),
      mode: 'update',
      baseSignature: savedRecordSignature(record(D, 'base')),
      fence: created.value.fence,
    });
    expect(save.ok).toBe(false);
    if (!save.ok) expect(save.error.code).toBe('RECORD_CONFLICT');
    const still = await repo.getDraft(D);
    expect(still.ok && still.value.slot.state === 'active' && still.value.slot.row.revision).toBe(1);
    repo.close();
  });

  it('C-24 overwrite is a checked compare-and-swap on observed signature plus full draft fence', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D, 'shown'), 'create');
    const created = await createActive(repo);
    await repo.putRecord(record(D, 'newer'), 'update');
    const observedOld = savedRecordSignature(record(D, 'shown'));
    const observedCurrent = savedRecordSignature(record(D, 'newer'));

    const wrongObserved = await repo.overwriteRecordAndClearDraft({
      record: record(D, 'mine'),
      observedRecordSignature: observedOld,
      fence: created.fence,
    });
    expect(wrongObserved.ok).toBe(false);
    if (!wrongObserved.ok) expect(wrongObserved.error.code).toBe('RECORD_CONFLICT');

    const wrongFence = await repo.overwriteRecordAndClearDraft({
      record: record(D, 'mine'),
      observedRecordSignature: observedCurrent,
      fence: { ...created.fence, ownerToken: 'wrong' },
    });
    expect(wrongFence.ok).toBe(false);
    if (!wrongFence.ok) expect(wrongFence.error.code).toBe('DRAFT_CONFLICT');

    const overwrite = await repo.overwriteRecordAndClearDraft({
      record: record(D, 'mine'),
      observedRecordSignature: observedCurrent,
      fence: created.fence,
    });
    expect(overwrite.ok).toBe(true);
    if (overwrite.ok) expect(overwrite.value.draftRevision).toBe(2);
    const stored = await repo.getRecord(D);
    expect(stored.ok && stored.value?.journal?.notes).toBe('mine');
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'cleared' && slot.value.slot.revision).toBe(2);
    repo.close();
  });
});

describe('WO-06 protocol — invalid rows, schema, migration and deletion (C-26, C-28, C-29, C-30)', () => {
  it('C-26 corrupt rows are protected; invalid discard is bound to the observed fingerprint', async () => {
    const { repo, factory, name } = await openRepository();
    const raw = await rawOpen(factory, name);
    const badRow = {
      date: D,
      formatVersion: DRAFT_FORMAT_VERSION,
      state: 'active',
      draft: draftFor(D, 'secret'),
      base: draftBaseSnapshot(undefined),
      revision: 2,
      // missing ownerToken and ownerSessionId
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    await rawPut(raw, DRAFTS_STORE, badRow);
    raw.close();

    const read = await repo.loadDrafts();
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.value.drafts).toEqual([]);
    expect(read.value.invalid).toHaveLength(1);
    const invalid = read.value.invalid[0];
    expect(invalid.date).toBe(D);
    expect(invalid.reason).toMatch(/owner token/i);

    const epoch = read.value.epoch;
    const put = await repo.putDraft({
      fence: { date: D, epoch, expectedRevision: 2, ownerToken: null },
      draft: draftFor(D, 'overwrite'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'a',
    });
    expect(put.ok).toBe(false);
    if (!put.ok) expect(errorCause(put).reason).toBe('invalid-changed');
    const adopt = await repo.adoptDraft({ date: D, epoch, expectedRevision: 2, sessionId: 'a' });
    expect(adopt.ok).toBe(false);
    if (!adopt.ok) expect(errorCause(adopt).reason).toBe('invalid-changed');
    const save = await repo.saveRecordAndClearDraft({
      record: record(D),
      mode: 'create',
      baseSignature: null,
      fence: { date: D, epoch, expectedRevision: 2, ownerToken: null },
    });
    expect(save.ok).toBe(false);
    if (!save.ok) expect(errorCause(save).reason).toBe('invalid-changed');

    const wrongPrint = await repo.discardInvalidDraft({ date: D, epoch, fingerprint: 'wrong' });
    expect(wrongPrint.ok).toBe(false);
    if (!wrongPrint.ok) expect(errorCause(wrongPrint).reason).toBe('invalid-changed');

    const wrongEpoch = await repo.discardInvalidDraft({ date: D, epoch: 'old', fingerprint: invalid.fingerprint });
    expect(wrongEpoch.ok).toBe(false);
    if (!wrongEpoch.ok) expect(errorCause(wrongEpoch).reason).toBe('epoch');

    const discarded = await repo.discardInvalidDraft({ date: D, epoch, fingerprint: invalid.fingerprint });
    expect(discarded.ok).toBe(true);
    if (discarded.ok) expect(discarded.value.revision).toBe(3);
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'cleared' && slot.value.slot.revision).toBe(3);

    // A valid row is never deleted by the invalid-row discard.
    await createActive(repo, D2);
    const snapshot = await repo.getDraft(D2);
    expect(snapshot.ok && snapshot.value.slot.state === 'active').toBe(true);
    const invalidDiscardOnValid = await repo.discardInvalidDraft({
      date: D2,
      epoch,
      fingerprint: invalid.fingerprint,
    });
    expect(invalidDiscardOnValid.ok).toBe(false);
    if (!invalidDiscardOnValid.ok) expect(errorCause(invalidDiscardOnValid).reason).toBe('invalid-changed');
    repo.close();
  });

  it('C-28 schema and migration: fresh install seeds the expected epoch with the injected generator', async () => {
    const randomId = counter('seed');
    const { repo } = await openRepository({ randomId });
    const read = await repo.loadDrafts();
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.value.epoch).toBe('seed-1');
      expect(read.value.drafts).toEqual([]);
      expect(read.value.invalid).toEqual([]);
    }
    const info = await repo.open();
    expect(info.ok && info.value.version).toBe(SCHEMA_VERSION);
    repo.close();
  });

  it('C-28 v1 → v3 and v2 → v3 migrations keep records and preferences and seed an epoch', async () => {
    for (const fromVersion of [1, 2] as const) {
      const factory = new IDBFactory();
      const name = `migrate-v${fromVersion}`;
      const raw = await rawOpen(factory, name, fromVersion, (db) => {
        if (!db.objectStoreNames.contains(RECORDS_STORE)) db.createObjectStore(RECORDS_STORE, { keyPath: 'date' });
        if (!db.objectStoreNames.contains(PREFERENCES_STORE)) {
          db.createObjectStore(PREFERENCES_STORE, { keyPath: 'key' });
        }
      });
      await rawPut(raw, RECORDS_STORE, record(D, 'kept'));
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

      const { repo, factory: f2, name: n2 } = await openRepository({ factory, name, randomId: counter('mig') });
      const read = await repo.loadDrafts();
      expect(read.ok).toBe(true);
      if (read.ok) expect(read.value.epoch).toBe('mig-1');
      const records = await repo.loadAll();
      expect(records.ok && records.value[0]?.journal?.notes).toBe('kept');
      const prefs = await repo.loadPreferences();
      expect(prefs.ok && prefs.value.theme).toBe('dark');
      expect(prefs.ok && prefs.value.onboardingAcknowledged).toBe(false);
      repo.close();
      const check = await rawOpen(f2, n2);
      expect(check.version).toBe(SCHEMA_VERSION);
      check.close();
    }
  });

  it('C-28 a failed migration 3 leaves the version 2 database and its data unchanged', async () => {
    const factory = new IDBFactory();
    const name = 'migrate-failure';
    const raw = await rawOpen(factory, name, 2, (db) => {
      db.createObjectStore(RECORDS_STORE, { keyPath: 'date' });
      db.createObjectStore(PREFERENCES_STORE, { keyPath: 'key' });
    });
    await rawPut(raw, RECORDS_STORE, record(D, 'kept after failure'));
    await rawPut(raw, PREFERENCES_STORE, {
      key: PREFERENCES_KEY,
      value: {
        theme: 'light',
        showEstimates: true,
        onboardingAcknowledged: true,
        answers: {},
        presentations: {},
        reminderDismissals: [],
      },
    });
    raw.close();

    const repo = createIndexedDbRepository({
      factory,
      name,
      clock: () => LOCAL_NOON,
      randomId: () => {
        throw new Error('random source failed');
      },
    });
    const opened = await repo.open();
    expect(opened.ok).toBe(false);
    if (!opened.ok) expect(opened.error.code).toBe('STORAGE_MIGRATION_FAILED');
    repo.close();

    const check = await rawOpen(factory, name);
    expect(check.version).toBe(2);
    const kept = await rawGet<{ journal?: { notes?: string } }>(check, RECORDS_STORE, D);
    expect(kept?.journal?.notes).toBe('kept after failure');
    const prefs = await rawGet<{ value: { theme: string } }>(check, PREFERENCES_STORE, PREFERENCES_KEY);
    expect(prefs?.value.theme).toBe('light');
    check.close();
  });

  it('C-28 missing or corrupt meta fails closed; draft operations never silently mint an epoch', async () => {
    const factory = new IDBFactory();
    const name = 'missing-meta';
    // Raw v3 database without a meta row (simulates corruption/loss).
    const raw = await rawOpen(factory, name, 3);
    await rawPut(raw, RECORDS_STORE, record(D, 'record ok'));
    raw.close();

    const { repo, factory: f2, name: n2 } = await openRepository({ factory, name });
    const read = await repo.loadDrafts();
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.error.code).toBe('STORAGE_CORRUPT');
    const get = await repo.getDraft(D);
    expect(get.ok).toBe(false);
    if (!get.ok) expect(get.error.code).toBe('STORAGE_CORRUPT');
    const put = await repo.putDraft({
      fence: { date: D, epoch: 'anything', expectedRevision: 0, ownerToken: null },
      draft: draftFor(D),
      base: draftBaseSnapshot(undefined),
      sessionId: 'a',
    });
    expect(put.ok).toBe(false);
    if (!put.ok) expect(put.error.code).toBe('STORAGE_CORRUPT');
    const records = await repo.loadAll();
    expect(records.ok && records.value[0]?.journal?.notes).toBe('record ok');
    repo.close();

    // Corrupt meta row (wrong format version) also fails closed.
    const raw2 = await rawOpen(f2, n2);
    await rawPut(raw2, DRAFT_META_STORE, { key: DRAFT_META_KEY, formatVersion: 99, epoch: 'x' });
    raw2.close();
    const repo2 = createIndexedDbRepository({ factory: f2, name: n2, clock: () => LOCAL_NOON, randomId: counter('c') });
    await repo2.open();
    const read2 = await repo2.loadDrafts();
    expect(read2.ok).toBe(false);
    if (!read2.ok) expect(read2.error.code).toBe('STORAGE_CORRUPT');
    repo2.close();
  });

  it('C-28 import replace regenerates the epoch; import merge preserves it', async () => {
    const randomId = counter('imp');
    const { repo } = await openRepository({ randomId });
    const epoch0 = await epochOf(repo);
    const created = await createActive(repo);
    const merged = await repo.applyImport({ mode: 'merge', records: [record(D2, 'merged')] });
    expect(merged.ok).toBe(true);
    expect(await epochOf(repo)).toBe(epoch0);
    const slotAfterMerge = await repo.getDraft(D);
    expect(slotAfterMerge.ok && slotAfterMerge.value.slot.state === 'active').toBe(true);

    const replaced = await repo.applyImport({ mode: 'replace', records: [record(D2, 'replaced')] });
    expect(replaced.ok).toBe(true);
    const epoch1 = await epochOf(repo);
    expect(epoch1).not.toBe(epoch0);
    const stale = await repo.putDraft({
      fence: created.fence,
      draft: draftFor(D, 'stale'),
      base: draftBaseSnapshot(undefined),
      sessionId: 'a',
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(errorCause(stale).reason).toBe('epoch');
    repo.close();
  });

  it('C-29 full deletion clears records, preferences and drafts, reports draftsCleared and regenerates the epoch', async () => {
    const { repo, factory, name } = await openRepository();
    await repo.putRecord(record(D), 'create');
    await repo.savePreferences({
      theme: 'dark',
      showEstimates: true,
      onboardingAcknowledged: true,
      answers: {},
      presentations: {},
      reminderDismissals: [],
    });
    await createActive(repo);
    const epochBefore = await epochOf(repo);

    const other = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const deletion = repo.deleteEverything();
    await new Promise<void>((resolve) => {
      const unsubscribe = repo.subscribeDeletion((status) => {
        if (status.state !== 'blocked') return;
        unsubscribe();
        resolve();
      });
    });
    const blocked = repo.getDeletionStatus();
    expect(blocked.state).toBe('blocked');
    expect(blocked.draftsCleared).toBe(true);
    expect(blocked.recordsCleared).toBe(true);
    other.close();
    const outcome = await deletion;
    expect(outcome).toEqual({
      status: 'deleted',
      recordsCleared: true,
      preferencesCleared: true,
      draftsCleared: true,
      databaseDeletion: 'deleted',
    });
    repo.close();

    const reopened = await openRepository({ factory, name, randomId: counter('after') });
    const epochAfter = await epochOf(reopened.repo);
    expect(epochAfter).not.toBe(epochBefore);
    expect(epochAfter).toBe('after-1');
    const drafts = await reopened.repo.loadDrafts();
    expect(drafts.ok && drafts.value.drafts).toEqual([]);
    const records = await reopened.repo.loadAll();
    expect(records.ok && records.value).toEqual([]);
    reopened.repo.close();
  });

  it('C-29 a failed clear transaction reports nothing cleared and leaves all stores unchanged', async () => {
    const { repo } = await openRepository();
    await repo.putRecord(record(D), 'create');
    const created = await createActive(repo);
    const original = FakeIDBObjectStore.prototype.clear;
    vi.spyOn(FakeIDBObjectStore.prototype, 'clear').mockImplementation(function (this: IDBObjectStore) {
      throw Object.assign(new Error('Quota exceeded'), { name: 'QuotaExceededError' });
    });
    const outcome = await repo.deleteEverything();
    vi.restoreAllMocks();
    expect(outcome.status).toBe('failed');
    if (outcome.status === 'failed') {
      expect(outcome.databaseDeletion).toBe('not-attempted');
      expect(outcome.recordsCleared).toBe(false);
      expect(outcome.preferencesCleared).toBe(false);
      expect(outcome.draftsCleared).toBe(false);
    }
    expect(FakeIDBObjectStore.prototype.clear).toBe(original);
    const status = repo.getDeletionStatus();
    expect(status.draftsCleared).toBe(false);
    const slot = await repo.getDraft(D);
    expect(slot.ok && slot.value.slot.state === 'active' && slot.value.slot.row.revision).toBe(created.row.revision);
    const records = await repo.loadAll();
    expect(records.ok && records.value.map((r) => r.date)).toEqual([D]);
    repo.close();
  });

  it('C-30 loadDrafts and getDraft report active, cleared, invalid and absent states; loadInitialState surfaces draft failures', async () => {
    const { repo, factory, name } = await openRepository();
    const created = await createActive(repo, D, 'active one');
    await repo.discardDraft(created.fence);
    const activeTwo = await createActive(repo, D2, 'active two');
    expect(activeTwo.row.revision).toBe(1);
    const raw = await rawOpen(factory, name);
    await rawPut(raw, DRAFTS_STORE, { date: '2026-12-12', formatVersion: 99, state: 'active' });
    raw.close();

    const reads = await repo.loadDrafts();
    expect(reads.ok).toBe(true);
    if (!reads.ok) return;
    expect(reads.value.drafts.map((row) => row.date)).toEqual([D2]);
    expect(reads.value.invalid.map((info) => info.date)).toEqual(['2026-12-12']);
    expect(reads.value.epoch).toBe(created.fence.epoch);

    const none = await repo.getDraft('2026-12-13');
    expect(none.ok && none.value.slot).toEqual({ state: 'none', revision: 0 });
    const cleared = await repo.getDraft(D);
    expect(cleared.ok && cleared.value.slot).toEqual({ state: 'cleared', revision: 2 });
    const active = await repo.getDraft(D2);
    expect(active.ok && active.value.slot.state === 'active').toBe(true);
    const invalidSlot = await repo.getDraft('2026-12-12');
    expect(invalidSlot.ok && invalidSlot.value.slot.state === 'invalid').toBe(true);
    if (invalidSlot.ok && invalidSlot.value.slot.state === 'invalid') {
      expect(invalidSlot.value.slot.reason).toMatch(/format version/i);
    }

    // loadInitialState fails when loadDrafts fails.
    const failing: Repository = {
      ...repo,
      async loadDrafts() {
        return { ok: false, error: { code: 'STORAGE_READ_FAILED', message: 'draft read failed' } };
      },
    };
    const initial = await loadInitialState(failing);
    expect(initial.ok).toBe(false);
    if (!initial.ok) expect(initial.error.message).toBe('draft read failed');

    const healthy = await loadInitialState(repo);
    expect(healthy.ok).toBe(true);
    if (healthy.ok) {
      expect(healthy.value.draftEpoch).toBe(created.fence.epoch);
      expect(healthy.value.drafts.map((row) => row.date)).toEqual([D2]);
    }
    repo.close();
  });

  it('record base matches the current record when a blank record exists versus no record', async () => {
    const { repo } = await openRepository();
    const none = draftBaseSnapshot(undefined);
    const created = await repo.putDraft({ fence: await emptyFence(repo), draft: draftFor(), base: none, sessionId: 'a' });
    expect(created.ok).toBe(true);
    const blank: DayRecord = { date: D } as DayRecord;
    expect(draftBaseMatchesRecord(none, blank)).toBe(false);
    expect(draftBaseMatchesRecord(draftBaseSnapshot(blank), blank)).toBe(true);
    repo.close();
  });
});
