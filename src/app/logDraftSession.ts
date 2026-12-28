/**
 * Gekkabijin — Log editor draft persistence session (WO-06, Stage 3).
 *
 * Owns persistence for one open Log editor session: one trailing debounce
 * timer, one serialized promise queue, a session generation, an explicit
 * `finalizing` state and generation-checked state updates. Framework
 * agnostic: no React import and no DOM requirement; the DOM hooks
 * (`beforeunload`, `visibilitychange`) are injected so tests stay
 * deterministic.
 *
 * Session-successor choice (WO-06 work order §3A, option 1):
 * this controller implements an explicit new-generation reset. A successful
 * Save (or clean-reversion discard) ends the old generation permanently:
 * `generation` is incremented, a new random `sessionId` is issued, the fence
 * becomes `{expectedRevision: returnedTombstoneRevision, ownerToken: null}`
 * and the status returns to `ready`. Every asynchronous callback captures
 * the generation at enqueue time and ignores its result when the generation
 * no longer matches, so an ended generation can never schedule a write again
 * or update editor state. The next edit creates a new active draft at
 * `tombstoneRevision + 1`.
 *
 * Persistent fencing (epoch + per-date revision + owner token in one
 * IndexedDB transaction) remains the decisive barrier against stale timers,
 * stale callbacks and other tabs; this controller adds the in-editor
 * coordination and honest UI state.
 */

import type { DayRecord } from '../domain';
import type { RecordDraft } from '../data/types';
import type {
  DraftBaseSnapshot,
  DraftFence,
  DraftMutation,
} from '../storage/draftContract';
import { secureRandomId } from '../storage/draftContract';
import type { StorageError, StorageResult } from '../storage/contract';

/** The minimal repository port used by the session controller. */
export interface DraftSessionRepository {
  putDraft(input: {
    fence: DraftFence;
    draft: RecordDraft;
    base: DraftBaseSnapshot;
    sessionId: string;
  }): Promise<StorageResult<DraftMutation>>;
  discardDraft(fence: DraftFence): Promise<StorageResult<{ revision: number }>>;
  saveRecordAndClearDraft(input: {
    record: DayRecord;
    mode: 'create' | 'update';
    baseSignature: string | null;
    fence: DraftFence;
  }): Promise<StorageResult<{ record: DayRecord; draftRevision: number }>>;
  overwriteRecordAndClearDraft(input: {
    record: DayRecord;
    observedRecordSignature: string;
    fence: DraftFence;
  }): Promise<StorageResult<{ record: DayRecord; draftRevision: number }>>;
}

export type SessionStatus = 'ready' | 'editing' | 'finalizing' | 'ended';

export type FinalizeKind = 'save' | 'discard' | null;

export interface DraftSessionSnapshot {
  readonly status: SessionStatus;
  readonly generation: number;
  readonly sessionId: string;
  readonly epoch: string;
  readonly fence: DraftFence;
  readonly dirty: boolean;
  readonly finalizeKind: FinalizeKind;
  /** A DRAFT_CONFLICT that suspended autosave. */
  readonly conflict: StorageError | null;
  /** The last non-conflict storage/validation error; null after a later success. */
  readonly lastError: StorageError | null;
}

export interface BeforeUnloadEventLike {
  preventDefault(): void;
  returnValue: unknown;
}

export interface BeforeUnloadTarget {
  addEventListener(type: 'beforeunload', listener: (event: BeforeUnloadEventLike) => void): void;
  removeEventListener(type: 'beforeunload', listener: (event: BeforeUnloadEventLike) => void): void;
}

export interface VisibilityDocumentLike {
  readonly visibilityState: string;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface LogDraftSessionOptions {
  readonly date: string;
  readonly epoch: string;
  readonly fence: DraftFence;
  readonly repo: DraftSessionRepository;
  readonly sessionId?: string;
  readonly randomId?: () => string;
  readonly debounceMs?: number;
  readonly beforeUnloadTarget?: BeforeUnloadTarget | null;
  readonly visibilityTarget?: VisibilityDocumentLike | null;
}

export type FinalizeSaveResult =
  | { readonly ok: true; readonly record: DayRecord; readonly draftRevision: number; readonly epoch: string }
  | { readonly ok: false; readonly error: StorageError };

export type FinalizeDiscardResult =
  | { readonly ok: true; readonly draftRevision: number; readonly epoch: string }
  | { readonly ok: false; readonly error: StorageError };

const DEFAULT_DEBOUNCE_MS = 500;

function busyError(): StorageError {
  return {
    code: 'DRAFT_CONFLICT',
    message: 'Another operation on this draft is still finishing. Try again in a moment.',
  };
}

function unexpectedError(cause: unknown): StorageError {
  return {
    code: 'STORAGE_WRITE_FAILED',
    message: 'The draft could not be stored on this device.',
    cause,
  };
}

export class LogDraftSession {
  private readonly date: string;
  private readonly repo: DraftSessionRepository;
  private readonly randomId: () => string;
  private readonly debounceMs: number;
  private readonly beforeUnloadTarget: BeforeUnloadTarget | null;
  private readonly visibilityTarget: VisibilityDocumentLike | null;

  private epoch: string;
  private sessionId: string;
  private generation = 1;
  private fence: DraftFence;
  private status: SessionStatus = 'ready';
  private finalizeKind: FinalizeKind = null;
  private conflict: StorageError | null = null;
  private lastError: StorageError | null = null;
  private dirty = false;
  private suspended = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private latest: { draft: RecordDraft; base: DraftBaseSnapshot } | null = null;
  private readonly listeners = new Set<(snapshot: DraftSessionSnapshot) => void>();
  private beforeUnloadAttached = false;
  private readonly beforeUnloadHandler = (event: BeforeUnloadEventLike): void => {
    event.preventDefault();
    event.returnValue = '';
  };
  private readonly visibilityHandler = (): void => {
    if (this.visibilityTarget?.visibilityState !== 'hidden') return;
    if (!this.dirty || this.suspended) return;
    if (this.status === 'finalizing' || this.status === 'ended') return;
    this.cancelTimer();
    this.enqueueFlush(this.generation);
  };

  constructor(options: LogDraftSessionOptions) {
    this.date = options.date;
    this.epoch = options.epoch;
    this.fence = options.fence;
    this.repo = options.repo;
    this.randomId = options.randomId ?? secureRandomId;
    this.sessionId = options.sessionId ?? this.randomId();
    this.debounceMs = options.debounceMs ?? DEFAULT_DEBOUNCE_MS;
    this.beforeUnloadTarget = options.beforeUnloadTarget ?? null;
    this.visibilityTarget = options.visibilityTarget ?? null;
    this.visibilityTarget?.addEventListener('visibilitychange', this.visibilityHandler);
  }

  getSnapshot(): DraftSessionSnapshot {
    return {
      status: this.status,
      generation: this.generation,
      sessionId: this.sessionId,
      epoch: this.epoch,
      fence: this.fence,
      dirty: this.dirty,
      finalizeKind: this.finalizeKind,
      conflict: this.conflict,
      lastError: this.lastError,
    };
  }

  subscribe(listener: (snapshot: DraftSessionSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.getSnapshot();
    for (const listener of [...this.listeners]) listener(snapshot);
  }

  private syncBeforeUnload(): void {
    const shouldAttach =
      this.beforeUnloadTarget !== null && this.dirty && this.status !== 'ended';
    if (shouldAttach && !this.beforeUnloadAttached) {
      this.beforeUnloadTarget!.addEventListener('beforeunload', this.beforeUnloadHandler);
      this.beforeUnloadAttached = true;
    } else if (!shouldAttach && this.beforeUnloadAttached) {
      this.beforeUnloadTarget!.removeEventListener('beforeunload', this.beforeUnloadHandler);
      this.beforeUnloadAttached = false;
    }
  }

  private cancelTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private appendQueue(task: () => Promise<void>): Promise<void> {
    const next = this.queue.then(task, task);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  /**
   * Report the latest editor content. A dirty draft schedules one trailing
   * debounce write; a clean draft with an owned active slot schedules the
   * conditional discard of that slot. Returns false when no schedule was
   * accepted (finalizing, ended or autosave suspended by a conflict).
   */
  schedule(draft: RecordDraft, base: DraftBaseSnapshot, dirty: boolean): boolean {
    if (this.status === 'finalizing' || this.status === 'ended') return false;
    if (this.suspended) return false;
    this.latest = { draft, base };
    this.dirty = dirty;
    this.syncBeforeUnload();
    if (!dirty && this.fence.ownerToken === null) {
      this.cancelTimer();
      this.notify();
      return true;
    }
    this.cancelTimer();
    const scheduledGeneration = this.generation;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (scheduledGeneration !== this.generation) return;
      if (this.status === 'finalizing' || this.status === 'ended') return;
      this.enqueueFlush(scheduledGeneration);
    }, this.debounceMs);
    this.notify();
    return true;
  }

  private enqueueFlush(generation: number): Promise<void> {
    return this.appendQueue(async () => {
      await this.flushAutosave(generation);
    });
  }

  private async flushAutosave(generation: number): Promise<void> {
    if (generation !== this.generation) return;
    if (this.status === 'finalizing' || this.status === 'ended') return;
    if (this.suspended) return;
    const latest = this.latest;
    if (latest === null) return;

    if (!this.dirty) {
      if (this.fence.ownerToken === null) return;
      let result: StorageResult<{ revision: number }>;
      try {
        result = await this.repo.discardDraft(this.fence);
      } catch (cause) {
        if (generation !== this.generation) return;
        this.lastError = unexpectedError(cause);
        this.notify();
        return;
      }
      // A delayed completion from an older generation never updates state.
      if (generation !== this.generation) return;
      if (result.ok) {
        this.fence = {
          date: this.date,
          epoch: this.epoch,
          expectedRevision: result.value.revision,
          ownerToken: null,
        };
        this.conflict = null;
        this.lastError = null;
        this.suspended = false;
      } else if (result.error.code === 'DRAFT_CONFLICT') {
        this.conflict = result.error;
        this.suspended = true;
      } else {
        this.lastError = result.error;
      }
      this.syncBeforeUnload();
      this.notify();
      return;
    }

    let result: StorageResult<DraftMutation>;
    try {
      result = await this.repo.putDraft({
        fence: this.fence,
        draft: latest.draft,
        base: latest.base,
        sessionId: this.sessionId,
      });
    } catch (cause) {
      if (generation !== this.generation) return;
      this.lastError = unexpectedError(cause);
      this.notify();
      return;
    }
    if (generation !== this.generation) return;
    if (result.ok) {
      this.fence = result.value.fence;
      this.conflict = null;
      this.lastError = null;
      this.status = 'editing';
    } else if (result.error.code === 'DRAFT_CONFLICT') {
      // Autosave is suspended: no timer and no tight retry loop.
      this.conflict = result.error;
      this.suspended = true;
    } else {
      this.lastError = result.error;
    }
    this.syncBeforeUnload();
    this.notify();
  }

  /** Immediate best-effort flush (for example on visibilitychange hidden). */
  flush(): Promise<void> {
    if (this.status === 'finalizing' || this.status === 'ended') return this.queue;
    this.cancelTimer();
    return this.enqueueFlush(this.generation);
  }

  private async finalize(
    generation: number,
    operation: () => Promise<StorageResult<{ record: DayRecord; draftRevision: number }>>,
  ): Promise<FinalizeSaveResult> {
    // A conflict that was already known before this finalize (for example
    // from an earlier suspended autosave) does not skip the conditional
    // repository operation: the repository still decides DRAFT_CONFLICT
    // versus RECORD_CONFLICT from the stored state. A conflict that arises
    // while draining the in-flight queue aborts the operation (L-05).
    const conflictBefore = this.conflict !== null;
    await this.queue;
    if (generation !== this.generation) return { ok: false, error: busyError() };
    if (!conflictBefore && this.conflict !== null) {
      this.status = 'editing';
      this.finalizeKind = null;
      this.notify();
      return { ok: false, error: this.conflict };
    }
    let result: StorageResult<{ record: DayRecord; draftRevision: number }>;
    try {
      const pending = this.appendQueue(async () => undefined).then(() => operation());
      result = await pending;
    } catch (cause) {
      result = { ok: false, error: unexpectedError(cause) };
    }
    if (generation !== this.generation) return { ok: false, error: busyError() };
    if (result.ok) {
      const draftRevision = result.value.draftRevision;
      this.conflict = null;
      this.lastError = null;
      this.suspended = false;
      this.dirty = false;
      this.latest = null;
      this.syncBeforeUnload();
      // End the old generation permanently and start the successor session
      // at the returned tombstone revision with no owner token.
      this.beginSuccessor(draftRevision);
      return { ok: true, record: result.value.record, draftRevision, epoch: this.epoch };
    }
    if (result.error.code === 'DRAFT_CONFLICT') {
      this.conflict = result.error;
      this.suspended = true;
    } else {
      this.lastError = result.error;
    }
    this.status = 'editing';
    this.finalizeKind = null;
    this.notify();
    return { ok: false, error: result.error };
  }

  /**
   * Explicit new-generation reset (chosen successor lifecycle). Increments
   * the generation, issues a new session id and fences the old generation
   * from every later callback and write.
   */
  private beginSuccessor(clearedRevision: number): void {
    this.generation += 1;
    this.sessionId = this.randomId();
    this.fence = {
      date: this.date,
      epoch: this.epoch,
      expectedRevision: clearedRevision,
      ownerToken: null,
    };
    this.status = 'ready';
    this.finalizeKind = null;
    this.notify();
  }

  /** Save through the atomic record+draft-tombstone transaction. */
  async finalizeSave(record: DayRecord, mode: 'create' | 'update', baseSignature: string | null): Promise<FinalizeSaveResult> {
    if (this.status === 'finalizing' || this.status === 'ended') {
      return { ok: false, error: busyError() };
    }
    const generation = this.generation;
    this.status = 'finalizing';
    this.finalizeKind = 'save';
    this.cancelTimer();
    this.notify();
    return this.finalize(generation, () =>
      this.repo.saveRecordAndClearDraft({
        record,
        mode,
        baseSignature,
        fence: this.fence,
      }),
    );
  }

  /** Explicit checked overwrite after a RECORD_CONFLICT. */
  async finalizeOverwrite(record: DayRecord, observedRecordSignature: string): Promise<FinalizeSaveResult> {
    if (this.status === 'finalizing' || this.status === 'ended') {
      return { ok: false, error: busyError() };
    }
    const generation = this.generation;
    this.status = 'finalizing';
    this.finalizeKind = 'save';
    this.cancelTimer();
    this.notify();
    return this.finalize(generation, () =>
      this.repo.overwriteRecordAndClearDraft({
        record,
        observedRecordSignature,
        fence: this.fence,
      }),
    );
  }

  /**
   * Conditional discard of the draft this session owns. `clean` mode keeps
   * the editor open with a successor session at the cleared revision; the
   * default mode ends the session (date change, transition, update).
   */
  async finalizeDiscard(mode: 'discard' | 'clean' = 'discard'): Promise<FinalizeDiscardResult> {
    if (this.status === 'finalizing' || this.status === 'ended') {
      return { ok: false, error: busyError() };
    }
    const generation = this.generation;
    this.status = 'finalizing';
    this.finalizeKind = 'discard';
    this.cancelTimer();
    this.notify();
    await this.queue;
    if (generation !== this.generation) return { ok: false, error: busyError() };
    if (this.conflict !== null) {
      this.status = 'editing';
      this.finalizeKind = null;
      this.notify();
      return { ok: false, error: this.conflict };
    }
    let result: StorageResult<{ revision: number }>;
    try {
      result = await this.repo.discardDraft(this.fence);
    } catch (cause) {
      result = { ok: false, error: unexpectedError(cause) };
    }
    if (generation !== this.generation) return { ok: false, error: busyError() };
    if (result.ok) {
      const draftRevision = result.value.revision;
      this.fence = {
        date: this.date,
        epoch: this.epoch,
        expectedRevision: draftRevision,
        ownerToken: null,
      };
      this.conflict = null;
      this.lastError = null;
      this.suspended = false;
      this.dirty = false;
      this.latest = null;
      this.syncBeforeUnload();
      if (mode === 'clean') {
        this.beginSuccessor(draftRevision);
      } else {
        this.status = 'ended';
        this.finalizeKind = null;
        this.generation += 1;
        this.notify();
      }
      return { ok: true, draftRevision, epoch: this.epoch };
    }
    if (result.error.code === 'DRAFT_CONFLICT') {
      this.conflict = result.error;
      this.suspended = true;
    } else {
      this.lastError = result.error;
    }
    this.status = 'editing';
    this.finalizeKind = null;
    this.notify();
    return { ok: false, error: result.error };
  }

  /**
   * Reset the controller onto a fresh fence observed outside the session
   * (recovery adoption, reload this date, load latest draft, record delete).
   * The previous generation is fenced from every later callback.
   */
  resetWithFence(fence: DraftFence, options: { dirty?: boolean } = {}): void {
    this.cancelTimer();
    this.generation += 1;
    this.sessionId = this.randomId();
    this.epoch = fence.epoch;
    this.fence = fence;
    this.status = 'ready';
    this.finalizeKind = null;
    this.conflict = null;
    this.lastError = null;
    this.suspended = false;
    this.dirty = options.dirty ?? false;
    this.latest = null;
    this.syncBeforeUnload();
    this.notify();
  }

  /**
   * Unmount/remount fence: stop the timer, fence the generation and end the
   * session. An in-flight completion from the old generation is ignored;
   * persistent fencing protects the stored slot.
   */
  abandon(): void {
    this.cancelTimer();
    this.generation += 1;
    this.status = 'ended';
    this.finalizeKind = null;
    this.dirty = false;
    this.syncBeforeUnload();
    this.visibilityTarget?.removeEventListener('visibilitychange', this.visibilityHandler);
    this.notify();
  }

  /** Stop timers and listeners. Same fence as `abandon()`. */
  dispose(): void {
    this.abandon();
  }
}
