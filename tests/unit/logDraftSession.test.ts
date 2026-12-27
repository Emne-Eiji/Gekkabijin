import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DayRecord } from '../../src/domain';
import { blankDraft } from '../../src/data/recordDraft';
import { draftBaseSnapshot } from '../../src/storage/draftContract';
import type { RecordDraft } from '../../src/data/types';
import { LogDraftSession, type DraftSessionRepository } from '../../src/app/logDraftSession';
import type { DraftFence, DraftMutation } from '../../src/storage/draftContract';
import type { StorageResult } from '../../src/storage/contract';

const D = '2026-12-10';
const NOW = '2026-12-14T10:00:00.000Z';

function draftFor(notes: string): RecordDraft {
  return { ...blankDraft(D), notes };
}

function recordFor(notes: string): DayRecord {
  return { date: D, journal: { notes } } as DayRecord;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function conflict<T>(date = D, reason: 'revision' | 'ownership' = 'revision'): StorageResult<T> {
  return {
    ok: false,
    error: {
      code: 'DRAFT_CONFLICT',
      message: 'conflict',
      cause: { date, reason, currentState: 'active', currentRevision: 2 },
    },
  };
}

function storageError<T>(code: 'STORAGE_QUOTA' | 'STORAGE_WRITE_FAILED' = 'STORAGE_QUOTA'): StorageResult<T> {
  return { ok: false, error: { code, message: code === 'STORAGE_QUOTA' ? 'no space left' : 'write failed' } };
}

function createFakeRepo() {
  const state = { revision: 0, active: false, ownerToken: null as string | null };
  let tokenSeq = 0;
  const mutations: DraftMutation[] = [];
  const repo = {
    putDraft: vi.fn(async (input: Parameters<DraftSessionRepository['putDraft']>[0]): Promise<StorageResult<DraftMutation>> => {
      if (input.fence.expectedRevision !== state.revision) return conflict(input.fence.date);
      if (state.active) {
        if (!input.fence.ownerToken || input.fence.ownerToken !== state.ownerToken) return conflict(input.fence.date, 'ownership');
      } else if (input.fence.ownerToken !== null) {
        return conflict(input.fence.date, 'ownership');
      }
      state.revision += 1;
      state.active = true;
      if (state.ownerToken === null || !state.active) state.ownerToken = `token-${++tokenSeq}`;
      const token = state.ownerToken;
      const mutation: DraftMutation = {
        row: {
          date: input.fence.date,
          formatVersion: 1,
          state: 'active',
          draft: input.draft,
          base: input.base,
          revision: state.revision,
          ownerToken: token as string,
          ownerSessionId: input.sessionId,
          createdAt: NOW,
          updatedAt: NOW,
        },
        fence: {
          date: input.fence.date,
          epoch: input.fence.epoch,
          expectedRevision: state.revision,
          ownerToken: token,
        },
      };
      mutations.push(mutation);
      return { ok: true, value: mutation };
    }),
    discardDraft: vi.fn(async (fence: DraftFence): Promise<StorageResult<{ revision: number }>> => {
      if (fence.expectedRevision !== state.revision) return conflict(fence.date, 'revision');
      if (state.active) {
        if (!fence.ownerToken || fence.ownerToken !== state.ownerToken) return conflict(fence.date, 'ownership');
        state.active = false;
        state.ownerToken = null;
        state.revision += 1;
        return { ok: true, value: { revision: state.revision } };
      }
      if (fence.ownerToken !== null) return conflict(fence.date, 'ownership');
      return { ok: true, value: { revision: state.revision } };
    }),
    saveRecordAndClearDraft: vi.fn(
      async (input: Parameters<DraftSessionRepository['saveRecordAndClearDraft']>[0]): Promise<
        StorageResult<{ record: DayRecord; draftRevision: number }>
      > => {
        if (input.fence.expectedRevision !== state.revision) return conflict(input.fence.date, 'revision');
        if (state.active && (!input.fence.ownerToken || input.fence.ownerToken !== state.ownerToken)) {
          return conflict(input.fence.date, 'ownership');
        }
        state.active = false;
        state.ownerToken = null;
        state.revision = input.fence.expectedRevision + 1;
        return { ok: true, value: { record: input.record, draftRevision: state.revision } };
      },
    ),
    overwriteRecordAndClearDraft: vi.fn(
      async (input: Parameters<DraftSessionRepository['overwriteRecordAndClearDraft']>[0]): Promise<
        StorageResult<{ record: DayRecord; draftRevision: number }>
      > => {
        if (input.fence.expectedRevision !== state.revision) return conflict(input.fence.date, 'revision');
        if (state.active && (!input.fence.ownerToken || input.fence.ownerToken !== state.ownerToken)) {
          return conflict(input.fence.date, 'ownership');
        }
        state.active = false;
        state.ownerToken = null;
        state.revision = input.fence.expectedRevision + 1;
        return { ok: true, value: { record: input.record, draftRevision: state.revision } };
      },
    ),
  };
  return { repo, state, mutations };
}

function emptyFence(revision = 0): DraftFence {
  return { date: D, epoch: 'epoch-1', expectedRevision: revision, ownerToken: null };
}

function makeSession(repo: DraftSessionRepository, fence = emptyFence(), extra: Partial<ConstructorParameters<typeof LogDraftSession>[0]> = {}) {
  return new LogDraftSession({
    date: D,
    epoch: fence.epoch,
    fence,
    repo,
    sessionId: 'session-1',
    randomId: (() => {
      let n = 0;
      return () => `session-next-${++n}`;
    })(),
    debounceMs: 500,
    ...extra,
  });
}

const base = draftBaseSnapshot(undefined);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('WO-06 lifecycle — debounce and finalize (L-01 … L-07, L-10)', () => {
  it('L-01 one timer; repeated edits restart it; one commit after expiry; success is silent', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    const states: string[] = [];
    session.subscribe((snapshot) => states.push(snapshot.status));

    expect(session.schedule(draftFor('a'), base, true)).toBe(true);
    await vi.advanceTimersByTimeAsync(499);
    expect(repo.putDraft).not.toHaveBeenCalled();
    session.schedule(draftFor('ab'), base, true);
    await vi.advanceTimersByTimeAsync(499);
    expect(repo.putDraft).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(repo.putDraft).toHaveBeenCalledTimes(1);
    expect(repo.putDraft.mock.calls[0][0].draft.notes).toBe('ab');
    // Timer never fires twice.
    await vi.advanceTimersByTimeAsync(5000);
    expect(repo.putDraft).toHaveBeenCalledTimes(1);
    expect(session.getSnapshot().status).toBe('editing');
    expect(session.getSnapshot().fence.expectedRevision).toBe(1);
    expect(session.getSnapshot().fence.ownerToken).toBe('token-1');
    expect(states).not.toContain('finalizing');
  });

  it('L-02 pending debounce after successful Save is cancelled; advancing timers triggers nothing', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    session.schedule(draftFor('save me'), base, true);
    const saved = await session.finalizeSave(recordFor('save me'), 'create', null);
    expect(saved.ok).toBe(true);
    if (saved.ok) expect(saved.draftRevision).toBe(1);
    expect(repo.saveRecordAndClearDraft).toHaveBeenCalledTimes(1);
    expect(repo.saveRecordAndClearDraft.mock.calls[0][0].fence).toEqual(emptyFence(0));
    await vi.advanceTimersByTimeAsync(5000);
    expect(repo.putDraft).not.toHaveBeenCalled();
    const snapshot = session.getSnapshot();
    expect(snapshot.status).toBe('ready');
    expect(snapshot.fence).toEqual({ date: D, epoch: 'epoch-1', expectedRevision: 1, ownerToken: null });
    expect(snapshot.dirty).toBe(false);
  });

  it('L-03 pending debounce after successful Discard is cancelled; one conditional discard; no later write', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    session.schedule(draftFor('discard me'), base, true);
    const result = await session.finalizeDiscard();
    expect(result.ok).toBe(true);
    expect(repo.discardDraft).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(repo.putDraft).not.toHaveBeenCalled();
    expect(session.getSnapshot().status).toBe('ended');
    expect(session.schedule(draftFor('late edit'), base, true)).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(repo.putDraft).not.toHaveBeenCalled();
  });

  it('L-04 in-flight autosave during Save: Save waits, uses the returned revision, one transaction each', async () => {
    const { repo, state } = createFakeRepo();
    const session = makeSession(repo);
    const pendingPut = deferred<StorageResult<DraftMutation>>();
    repo.putDraft.mockImplementationOnce(() => pendingPut.promise);
    session.schedule(draftFor('inflight'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    expect(repo.putDraft).toHaveBeenCalledTimes(1);

    const savePromise = session.finalizeSave(recordFor('inflight'), 'create', null);
    // Save must not start before the in-flight autosave settles.
    await Promise.resolve();
    expect(repo.saveRecordAndClearDraft).not.toHaveBeenCalled();
    expect(session.getSnapshot().status).toBe('finalizing');

    state.revision = 2;
    state.active = true;
    state.ownerToken = 'token-live';
    pendingPut.resolve({
      ok: true,
      value: {
        row: {
          date: D,
          formatVersion: 1,
          state: 'active',
          draft: draftFor('inflight'),
          base,
          revision: 2,
          ownerToken: 'token-live',
          ownerSessionId: 'session-1',
          createdAt: NOW,
          updatedAt: NOW,
        },
        fence: { date: D, epoch: 'epoch-1', expectedRevision: 2, ownerToken: 'token-live' },
      },
    });
    const saved = await savePromise;
    expect(saved.ok).toBe(true);
    expect(repo.putDraft).toHaveBeenCalledTimes(1);
    expect(repo.saveRecordAndClearDraft).toHaveBeenCalledTimes(1);
    expect(repo.saveRecordAndClearDraft.mock.calls[0][0].fence).toEqual({
      date: D,
      epoch: 'epoch-1',
      expectedRevision: 2,
      ownerToken: 'token-live',
    });
    if (saved.ok) expect(saved.draftRevision).toBe(3);
    expect(session.getSnapshot().fence).toEqual({
      date: D,
      epoch: 'epoch-1',
      expectedRevision: 3,
      ownerToken: null,
    });
  });

  it('L-05 in-flight autosave conflict stops Save: conflict state set, content kept, no timer', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    const pendingPut = deferred<StorageResult<DraftMutation>>();
    repo.putDraft.mockImplementationOnce(() => pendingPut.promise);
    session.schedule(draftFor('conflicting'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    const savePromise = session.finalizeSave(recordFor('conflicting'), 'create', null);
    pendingPut.resolve(conflict());
    const saved = await savePromise;
    expect(saved.ok).toBe(false);
    if (!saved.ok) expect(saved.error.code).toBe('DRAFT_CONFLICT');
    expect(repo.saveRecordAndClearDraft).not.toHaveBeenCalled();
    const snapshot = session.getSnapshot();
    expect(snapshot.conflict?.code).toBe('DRAFT_CONFLICT');
    expect(snapshot.status).toBe('editing');
    expect(snapshot.dirty).toBe(true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(repo.putDraft).toHaveBeenCalledTimes(1);
    // Autosave is suspended until the user acts.
    expect(session.schedule(draftFor('more'), base, true)).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('L-06 in-flight autosave storage error: discard proceeds with last committed fence; failure keeps the editor', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    const pendingPut = deferred<StorageResult<DraftMutation>>();
    repo.putDraft.mockImplementationOnce(() => pendingPut.promise);
    session.schedule(draftFor('quota'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    const discardPromise = session.finalizeDiscard();
    pendingPut.resolve(storageError());
    const discarded = await discardPromise;
    expect(discarded.ok).toBe(true);
    expect(repo.discardDraft.mock.calls[0][0]).toEqual(emptyFence(0));
    expect(session.getSnapshot().status).toBe('ended');

    // Second session: drain error, then the conditional discard itself fails.
    const second = createFakeRepo();
    const session2 = makeSession(second.repo);
    const pendingPut2 = deferred<StorageResult<DraftMutation>>();
    second.repo.putDraft.mockImplementationOnce(() => pendingPut2.promise);
    session2.schedule(draftFor('quota two'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    second.repo.discardDraft.mockImplementationOnce(async () => storageError('STORAGE_WRITE_FAILED'));
    const discard2 = session2.finalizeDiscard();
    pendingPut2.resolve(storageError());
    const result2 = await discard2;
    expect(result2.ok).toBe(false);
    if (!result2.ok) expect(result2.error.code).toBe('STORAGE_WRITE_FAILED');
    const snapshot2 = session2.getSnapshot();
    expect(snapshot2.status).toBe('editing');
    expect(snapshot2.dirty).toBe(true);
    expect(snapshot2.lastError?.code).toBe('STORAGE_WRITE_FAILED');
  });

  it('L-07 edits are blocked during finalize; on failure state returns to editing and edits work again', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    const pendingSave = deferred<StorageResult<{ record: DayRecord; draftRevision: number }>>();
    repo.saveRecordAndClearDraft.mockImplementationOnce(() => pendingSave.promise);
    session.schedule(draftFor('busy'), base, true);
    const savePromise = session.finalizeSave(recordFor('busy'), 'create', null);
    expect(session.getSnapshot().status).toBe('finalizing');
    expect(session.getSnapshot().finalizeKind).toBe('save');
    expect(session.schedule(draftFor('blocked edit'), base, true)).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(repo.putDraft).not.toHaveBeenCalled();
    // A second finalize trigger is ignored while finalizing.
    const duplicate = await session.finalizeDiscard();
    expect(duplicate.ok).toBe(false);

    pendingSave.resolve({
      ok: false,
      error: { code: 'RECORD_CONFLICT', message: 'changed in another window' },
    });
    const failed = await savePromise;
    expect(failed.ok).toBe(false);
    const snapshot = session.getSnapshot();
    expect(snapshot.status).toBe('editing');
    expect(snapshot.finalizeKind).toBeNull();
    expect(snapshot.dirty).toBe(true);
    expect(snapshot.conflict).toBeNull();
    // Editing works again: schedule accepted and new edit is persisted.
    expect(session.schedule(draftFor('after failure'), base, true)).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    expect(repo.putDraft).toHaveBeenCalledTimes(1);
  });

  it('L-10 cancelled transition (Keep editing) never finalizes; timer and queue continue normally', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    session.schedule(draftFor('keep editing'), base, true);
    // The user keeps editing instead of confirming discard.
    expect(session.getSnapshot().status).not.toBe('finalizing');
    await vi.advanceTimersByTimeAsync(500);
    expect(repo.putDraft).toHaveBeenCalledTimes(1);
    expect(repo.discardDraft).not.toHaveBeenCalled();
    expect(session.getSnapshot().status).toBe('editing');
    expect(session.getSnapshot().dirty).toBe(true);
    // Further edits continue normally.
    session.schedule(draftFor('keep editing more'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    expect(repo.putDraft).toHaveBeenCalledTimes(2);
  });
});

describe('WO-06 lifecycle — generation, clean reversion, successor and unload (L-08, L-09, L-11, L-12)', () => {
  it('L-08 delayed completion after date change/remount does not update state', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    const pendingPut = deferred<StorageResult<DraftMutation>>();
    repo.putDraft.mockImplementationOnce(() => pendingPut.promise);
    session.schedule(draftFor('old date'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    expect(session.getSnapshot().generation).toBe(1);
    session.abandon();
    const afterAbandon = session.getSnapshot();
    expect(afterAbandon.status).toBe('ended');
    expect(afterAbandon.generation).toBe(2);
    pendingPut.resolve({
      ok: true,
      value: {
        row: {
          date: D,
          formatVersion: 1,
          state: 'active',
          draft: draftFor('old date'),
          base,
          revision: 1,
          ownerToken: 'late-token',
          ownerSessionId: 'session-1',
          createdAt: NOW,
          updatedAt: NOW,
        },
        fence: { date: D, epoch: 'epoch-1', expectedRevision: 1, ownerToken: 'late-token' },
      },
    });
    await Promise.resolve();
    await Promise.resolve();
    const afterLate = session.getSnapshot();
    expect(afterLate.fence).toEqual(emptyFence(0));
    expect(afterLate.status).toBe('ended');
    expect(session.schedule(draftFor('late'), base, true)).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(repo.putDraft).toHaveBeenCalledTimes(1);
  });

  it('L-09 clean reversion drains the in-flight autosave, then conditionally discards the owned slot', async () => {
    const { repo, state } = createFakeRepo();
    const session = makeSession(repo);
    const pendingPut = deferred<StorageResult<DraftMutation>>();
    repo.putDraft.mockImplementationOnce(() => pendingPut.promise);
    session.schedule(draftFor('reverted'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    // User reverts to the saved values while the autosave is in flight.
    session.schedule(draftFor(''), base, false);
    const pendingDiscard = session.finalizeDiscard('clean');
    state.revision = 1;
    state.active = true;
    state.ownerToken = 'token-commit';
    pendingPut.resolve({
      ok: true,
      value: {
        row: {
          date: D,
          formatVersion: 1,
          state: 'active',
          draft: draftFor('reverted'),
          base,
          revision: 1,
          ownerToken: 'token-commit',
          ownerSessionId: 'session-1',
          createdAt: NOW,
          updatedAt: NOW,
        },
        fence: { date: D, epoch: 'epoch-1', expectedRevision: 1, ownerToken: 'token-commit' },
      },
    });
    const result = await pendingDiscard;
    expect(result.ok).toBe(true);
    expect(repo.discardDraft).toHaveBeenCalledTimes(1);
    expect(repo.discardDraft.mock.calls[0][0]).toEqual({
      date: D,
      epoch: 'epoch-1',
      expectedRevision: 1,
      ownerToken: 'token-commit',
    });
    const snapshot = session.getSnapshot();
    expect(snapshot.status).toBe('ready');
    expect(snapshot.fence).toEqual({ date: D, epoch: 'epoch-1', expectedRevision: 2, ownerToken: null });
    expect(snapshot.generation).toBe(2);
    expect(snapshot.sessionId).toBe('session-next-1');

    // Newer slot owned by another session: conflict is surfaced and the draft is kept.
    const second = createFakeRepo();
    const session2 = makeSession(second.repo);
    session2.schedule(draftFor('mine'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    second.repo.discardDraft.mockImplementationOnce(async () => conflict(D, 'ownership'));
    const conflictResult = await session2.finalizeDiscard('clean');
    expect(conflictResult.ok).toBe(false);
    const conflictSnapshot = session2.getSnapshot();
    expect(conflictSnapshot.conflict?.code).toBe('DRAFT_CONFLICT');
    expect(conflictSnapshot.status).toBe('editing');
    expect(conflictSnapshot.generation).toBe(1);
  });

  it('L-11 new edits after Save start from the returned tombstone revision; old generation is fenced', async () => {
    const { repo, state } = createFakeRepo();
    const session = makeSession(repo);
    session.schedule(draftFor('first'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    expect(session.getSnapshot().fence.ownerToken).toBe('token-1');
    const oldGeneration = session.getSnapshot().generation;
    const oldSessionId = session.getSnapshot().sessionId;
    const saved = await session.finalizeSave(recordFor('first'), 'create', null);
    expect(saved.ok).toBe(true);
    if (saved.ok) expect(saved.draftRevision).toBe(2);
    const successor = session.getSnapshot();
    expect(successor.generation).toBe(oldGeneration + 1);
    expect(successor.sessionId).not.toBe(oldSessionId);
    expect(successor.status).toBe('ready');
    expect(successor.fence).toEqual({ date: D, epoch: 'epoch-1', expectedRevision: 2, ownerToken: null });

    // Edit again: the next put carries the tombstone revision and token null.
    session.schedule(draftFor('second'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    expect(repo.putDraft).toHaveBeenCalledTimes(2);
    expect(repo.putDraft.mock.calls[1][0].fence).toEqual({
      date: D,
      epoch: 'epoch-1',
      expectedRevision: 2,
      ownerToken: null,
    });
    expect(repo.putDraft.mock.calls[1][0].sessionId).toBe(successor.sessionId);
    expect(repo.putDraft.mock.calls[1][0].sessionId).not.toBe(oldSessionId);
    expect(state.revision).toBe(3);
    expect(session.getSnapshot().fence.expectedRevision).toBe(3);
    // The ended generation never schedules writes again.
    await vi.advanceTimersByTimeAsync(5000);
    expect(repo.putDraft).toHaveBeenCalledTimes(2);
  });

  it('L-12 beforeunload listener is registered only while dirty and removed when clean or ended', () => {
    const target = {
      listeners: new Set<() => void>(),
      addEventListener: vi.fn(function (this: unknown, _type: string, listener: () => void) {
        target.listeners.add(listener);
      }),
      removeEventListener: vi.fn(function (this: unknown, _type: string, listener: () => void) {
        target.listeners.delete(listener);
      }),
    };
    const { repo } = createFakeRepo();
    const session = makeSession(repo, emptyFence(), {
      beforeUnloadTarget: target as unknown as ConstructorParameters<typeof LogDraftSession>[0]['beforeUnloadTarget'],
    });
    expect(target.listeners.size).toBe(0);
    session.schedule(draftFor('dirty'), base, true);
    expect(target.listeners.size).toBe(1);
    const handler = [...target.listeners][0] as (event: { preventDefault(): void; returnValue: unknown }) => void;
    const event = { preventDefault: vi.fn(), returnValue: undefined as unknown };
    handler(event);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(event.returnValue).toBe('');

    session.schedule(draftFor(''), base, false);
    expect(target.listeners.size).toBe(0);

    session.schedule(draftFor('dirty again'), base, true);
    expect(target.listeners.size).toBe(1);
    session.abandon();
    expect(target.listeners.size).toBe(0);
    expect(target.addEventListener).toHaveBeenCalledTimes(2);
    expect(target.removeEventListener).toHaveBeenCalledTimes(2);
  });

  it('overwrite uses overwriteRecordAndClearDraft and starts a successor like Save', async () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    session.schedule(draftFor('mine'), base, true);
    await vi.advanceTimersByTimeAsync(500);
    const result = await session.finalizeOverwrite(recordFor('mine'), 'observed-sig');
    expect(result.ok).toBe(true);
    expect(repo.overwriteRecordAndClearDraft).toHaveBeenCalledTimes(1);
    expect(repo.overwriteRecordAndClearDraft.mock.calls[0][0].observedRecordSignature).toBe('observed-sig');
    expect(session.getSnapshot().status).toBe('ready');
    expect(session.getSnapshot().fence.ownerToken).toBeNull();
    expect(session.getSnapshot().fence.expectedRevision).toBe(2);
  });

  it('resetWithFence fences the old generation and clears conflict state', () => {
    const { repo } = createFakeRepo();
    const session = makeSession(repo);
    session.schedule(draftFor('x'), base, true);
    session.resetWithFence({ date: D, epoch: 'epoch-2', expectedRevision: 5, ownerToken: 'adopted' }, { dirty: true });
    const snapshot = session.getSnapshot();
    expect(snapshot.generation).toBe(2);
    expect(snapshot.epoch).toBe('epoch-2');
    expect(snapshot.fence).toEqual({ date: D, epoch: 'epoch-2', expectedRevision: 5, ownerToken: 'adopted' });
    expect(snapshot.dirty).toBe(true);
    expect(snapshot.conflict).toBeNull();
    expect(snapshot.lastError).toBeNull();
    expect(snapshot.status).toBe('ready');
  });
});
