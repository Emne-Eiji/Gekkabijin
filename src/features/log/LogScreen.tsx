import { useEffect, useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { Toggle } from '../../components/ui/Toggle';
import { Chip } from '../../components/ui/Chip';
import { Dialog } from '../../components/ui/Dialog';
import { FlowSelector } from './FlowSelector';
import { SymptomSelector } from './SymptomSelector';
import { MoodEnergySelector } from './MoodEnergySelector';
import { BoundaryQuestionCard } from './BoundaryQuestionCard';
import { ChevronIcon } from '../../components/ui/Icons';
import {
  CONTENT_LIMITS,
  questionAtEvent,
  validateDayRecord,
  type BleedingClassification,
  type DayRecord,
  type EnergyLevel,
  type EventQuestion,
  type FlowIntensity,
  type LocalDate,
  type Mood,
  type PainLevel,
  type Symptom,
} from '../../domain';
import {
  blankDraft,
  canonicalDraftSignature,
  draftFromRecord,
  draftHasContent,
  recordFromDraft,
  savedRecordSignature,
  toggleBoundary,
} from '../../data/recordDraft';
import type { RecordDraft } from '../../data/types';
import { addDays, formatLongDate } from '../../lib/dateUtils';
import {
  LogDraftSession,
  type BeforeUnloadTarget,
  type DraftSessionSnapshot,
  type VisibilityDocumentLike,
} from '../../app/logDraftSession';
import {
  draftBaseMatchesRecord,
  draftBaseSnapshot,
  secureRandomId,
  type ActiveDraftRow,
  type DraftBaseSnapshot,
  type DraftConflictCause,
  type DraftFence,
  type DraftSlot,
  type InvalidDraftInfo,
} from '../../storage/draftContract';

const classificationOptions: ReadonlyArray<{ value: BleedingClassification; label: string }> = [
  { value: 'unclassified', label: 'Not classified' },
  { value: 'menstrual', label: 'Menstrual period' },
  { value: 'non-menstrual', label: 'Not menstrual' },
];

const painOptions: ReadonlyArray<{ value: PainLevel; label: string }> = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Mild' },
  { value: 2, label: 'Moderate' },
  { value: 3, label: 'Strong' },
];

function toggleInList<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

type SlotMode = 'loading' | 'editable' | 'prompt' | 'deferred' | 'invalid' | 'error';

type AsyncAction = {
  readonly date: LocalDate;
  readonly token: number;
  readonly seq: number;
};

const draftSignature = canonicalDraftSignature;

/** Honest read/error wording when the saved record cannot be read fresh (WO-06A). */
const RECORD_READ_ERROR =
  'The saved record for this date could not be read. The stored draft was left untouched and was not loaded.';
const SAVED_RECORD_READ_ERROR =
  'The saved record for this date could not be read. Nothing was changed.';

function conflictReasonOf(error: unknown): DraftConflictCause['reason'] | null {
  const candidate = (error as { cause?: unknown } | null)?.cause as Partial<DraftConflictCause> | undefined;
  return candidate && typeof candidate.reason === 'string' ? (candidate.reason as DraftConflictCause['reason']) : null;
}

export function LogScreen() {
  const {
    logDate,
    logReturnTo,
    todayISO,
    records,
    interaction,
    openLog,
    closeLog,
    deleteRecord,
    noteQuestionPresented,
    setDraftDirty,
    getDraft,
    refreshDrafts,
    adoptDraft,
    putDraft,
    discardDraft,
    discardInvalidDraft,
    saveRecordAndClearDraft,
    overwriteRecordAndClearDraft,
    refreshRecord,
    registerDraftFinalizer,
    draftActionError,
    reportDraftActionError,
  } = useAppState();

  const existing = records.find((record) => record.date === logDate);
  const recordsRef = useRef(records);
  recordsRef.current = records;
  const logDateRef = useRef(logDate);
  logDateRef.current = logDate;
  const draftRef = useRef<RecordDraft>(draftFromRecord(existing, logDate));

  const [draft, setDraftState] = useState<RecordDraft>(() => draftFromRecord(existing, logDate));
  const [savedDraft, setSavedDraftState] = useState<RecordDraft>(() => draftFromRecord(existing, logDate));
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [question, setQuestion] = useState<EventQuestion | null>(null);

  const [slotMode, setSlotMode] = useState<SlotMode>('loading');
  const [slotEpoch, setSlotEpoch] = useState('');
  const [promptKind, setPromptKind] = useState<'recovery' | 'conflict' | null>(null);
  const [promptRow, setPromptRow] = useState<ActiveDraftRow | null>(null);
  const [invalidInfo, setInvalidInfo] = useState<InvalidDraftInfo | null>(null);
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptBusy, setPromptBusy] = useState(false);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [recovered, setRecovered] = useState(false);
  const [sessionSnap, setSessionSnap] = useState<DraftSessionSnapshot | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [recordConflict, setRecordConflict] = useState<{ observedSignature: string } | null>(null);
  const [recordConflictError, setRecordConflictError] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSlot, setReviewSlot] = useState<DraftSlot | null>(null);

  const sessionRef = useRef<LogDraftSession | null>(null);
  // Base snapshot the current editor session started from. A restored draft
  // keeps the base of the stored draft row, not the latest saved record, so
  // saving a restored draft against a changed record still conflicts.
  const draftBaseRef = useRef<DraftBaseSnapshot>(draftBaseSnapshot(existing));
  const sessionUnsubRef = useRef<(() => void) | null>(null);
  const loadTokenRef = useRef(0);
  // WO-06A: the authoritative saved record read when the current per-date
  // prompt was classified. It is used as the editor's saved baseline on
  // Restore; the stored draft's own base snapshot (draftBaseRef) is never
  // replaced by a fresh read.
  const promptRecordRef = useRef<DayRecord | undefined>(undefined);
  // WO-06A.1: every asynchronous handler captures the active date, the load
  // generation and an operation generation before its first await. A result
  // from a superseded date, load or operation is discarded without touching
  // UI, sessions or storage.
  // WO-06A.2: user dismissal also advances the operation generation before it
  // changes dialog or prompt state, so the pending operation becomes stale.
  const actionSeqRef = useRef(0);
  const invalidatePendingAction = () => {
    actionSeqRef.current += 1;
  };
  const beginAction = (): AsyncAction => ({
    date: logDate,
    token: loadTokenRef.current,
    seq: ++actionSeqRef.current,
  });
  const isActionCurrent = (action: AsyncAction): boolean =>
    action.token === loadTokenRef.current &&
    action.date === logDateRef.current &&
    action.seq === actionSeqRef.current;
  const isLoadCurrent = (token: number, date: LocalDate): boolean =>
    token === loadTokenRef.current && date === logDateRef.current;

  const setDraft = (next: RecordDraft) => {
    draftRef.current = next;
    setDraftState(next);
  };
  const setSavedDraft = (next: RecordDraft) => {
    setSavedDraftState(next);
  };

  const createSession = (fence: DraftFence, sessionId?: string): LogDraftSession => {
    const session = new LogDraftSession({
      date: logDate,
      epoch: fence.epoch,
      fence,
      repo: {
        putDraft: (input) => putDraft(input),
        discardDraft: (currentFence) => discardDraft(currentFence),
        saveRecordAndClearDraft: (input) => saveRecordAndClearDraft(input),
        overwriteRecordAndClearDraft: (input) => overwriteRecordAndClearDraft(input),
      },
      sessionId,
      beforeUnloadTarget: typeof window !== 'undefined' ? (window as unknown as BeforeUnloadTarget) : null,
      visibilityTarget: typeof document !== 'undefined' ? (document as unknown as VisibilityDocumentLike) : null,
    });
    sessionUnsubRef.current?.();
    sessionRef.current = session;
    sessionUnsubRef.current = session.subscribe((snapshot) => {
      if (sessionRef.current === session) setSessionSnap(snapshot);
    });
    return session;
  };

  const disposeSession = (clearCleanSlot: boolean) => {
    sessionUnsubRef.current?.();
    sessionUnsubRef.current = null;
    const session = sessionRef.current;
    sessionRef.current = null;
    setSessionSnap(null);
    if (!session) return;
    const snapshot = session.getSnapshot();
    if (clearCleanSlot && snapshot.status !== 'ended' && snapshot.status !== 'finalizing' && !snapshot.dirty && snapshot.fence.ownerToken !== null) {
      // A clean reverted draft owns no user content: conditionally clear it.
      void session
        .finalizeDiscard()
        .catch(() => undefined)
        .finally(() => session.dispose());
      return;
    }
    session.dispose();
  };

  // The editor's own dirty flag mirrors the existing draft-guard contract.
  const draftDirty = draftSignature(draft) !== draftSignature(savedDraft);
  useEffect(() => {
    setDraftDirty(draftDirty);
  }, [draftDirty, setDraftDirty]);
  useEffect(() => () => setDraftDirty(false), [setDraftDirty]);

  // Report a failed conditional discard back to the shell/transition guard.
  useEffect(() => {
    registerDraftFinalizer(async () => {
      const session = sessionRef.current;
      if (!session) return { ok: true };
      const result = await session.finalizeDiscard();
      if (result.ok) {
        await refreshDrafts();
        return { ok: true };
      }
      return { ok: false, message: result.error.message };
    });
    return () => registerDraftFinalizer(null);
  }, [registerDraftFinalizer, refreshDrafts]);

  const enterFreeSlot = (epoch: string, revision: number, rec: DayRecord | undefined) => {
    const baseDraft = draftFromRecord(rec, logDate);
    promptRecordRef.current = rec;
    draftBaseRef.current = draftBaseSnapshot(rec);
    createSession({ date: logDate, epoch, expectedRevision: revision, ownerToken: null });
    setDraft(baseDraft);
    setSavedDraft(baseDraft);
    setQuestion(null);
    setRecovered(false);
    setSlotMode('editable');
    setPromptOpen(false);
    setPromptRow(null);
    setPromptKind(null);
    setInvalidInfo(null);
    setPromptError(null);
  };

  // Resolve the stored slot whenever the date changes or the screen mounts.
  useEffect(() => {
    const token = ++loadTokenRef.current;
    disposeSession(false);
    const existingRec = recordsRef.current.find((record) => record.date === logDate);
    const baseDraft = draftFromRecord(existingRec, logDate);
    setDraft(baseDraft);
    setSavedDraft(baseDraft);
    setError(null);
    setStatusMsg(null);
    setQuestion(null);
    setRecovered(false);
    setSlotMode('loading');
    setPromptKind(null);
    setPromptRow(null);
    setPromptOpen(false);
    setPromptError(null);
    setPromptBusy(false);
    setInvalidInfo(null);
    setRecordConflict(null);
    setRecordConflictError(null);
    setReviewOpen(false);
    setReviewLoading(false);
    setReviewSlot(null);
    setBusyLabel(null);
    reportDraftActionError(null);
    promptRecordRef.current = undefined;

    void (async () => {
      const res = await getDraft(logDate);
      if (!isLoadCurrent(token, logDate)) return;
      if (!res.ok) {
        setError(res.error.message);
        setSlotMode('error');
        return;
      }
      setSlotEpoch(res.value.epoch);
      const slot = res.value.slot;
      if (slot.state === 'active') {
        // WO-06A: classify the stored draft against the authoritative saved
        // record, not the in-memory snapshot, which can be stale in an
        // already-open tab. A failed read blocks the recovery decision.
        const fresh = await refreshRecord(logDate);
        if (!isLoadCurrent(token, logDate)) return;
        if (!fresh.ok) {
          setError(RECORD_READ_ERROR);
          setPromptKind(null);
          setPromptRow(null);
          setPromptOpen(false);
          setSlotMode('error');
          return;
        }
        const rec = fresh.value ?? undefined;
        promptRecordRef.current = rec;
        const baseDraft = draftFromRecord(rec, logDate);
        setDraft(baseDraft);
        setSavedDraft(baseDraft);
        setPromptKind(draftBaseMatchesRecord(slot.row.base, rec) ? 'recovery' : 'conflict');
        setPromptRow(slot.row);
        setPromptOpen(true);
        setSlotMode('prompt');
      } else if (slot.state === 'invalid') {
        setInvalidInfo({ date: logDate, reason: slot.reason, fingerprint: slot.fingerprint });
        setSlotMode('invalid');
      } else if (slot.state === 'cleared') {
        enterFreeSlot(res.value.epoch, slot.revision, existingRec);
      } else {
        enterFreeSlot(res.value.epoch, 0, existingRec);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logDate]);

  useEffect(
    () => () => {
      loadTokenRef.current += 1;
      actionSeqRef.current += 1;
      disposeSession(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const refreshPromptState = async (message?: string, inheritedAction?: AsyncAction) => {
    const action = inheritedAction ?? beginAction();
    const date = action.date;
    const res = await getDraft(date);
    if (!isActionCurrent(action)) return;
    if (!res.ok) {
      setError(res.error.message);
      setSlotMode('error');
      setPromptOpen(false);
      return;
    }
    setSlotEpoch(res.value.epoch);
    const slot = res.value.slot;
    if (slot.state === 'active') {
      // WO-06A: reclassify against the authoritative saved record.
      const fresh = await refreshRecord(date);
      if (!isActionCurrent(action)) return;
      if (!fresh.ok) {
        setError(RECORD_READ_ERROR);
        setPromptKind(null);
        setPromptRow(null);
        setPromptOpen(false);
        setPromptError(null);
        setSlotMode('error');
        return;
      }
      const rec = fresh.value ?? undefined;
      promptRecordRef.current = rec;
      const baseDraft = draftFromRecord(rec, date);
      setDraft(baseDraft);
      setSavedDraft(baseDraft);
      setPromptRow(slot.row);
      setPromptKind(draftBaseMatchesRecord(slot.row.base, rec) ? 'recovery' : 'conflict');
      setPromptOpen(true);
      setSlotMode('prompt');
      setPromptError(message ?? null);
      return;
    }
    if (slot.state === 'invalid') {
      setInvalidInfo({ date, reason: slot.reason, fingerprint: slot.fingerprint });
      setPromptOpen(false);
      setPromptRow(null);
      setSlotMode('invalid');
      if (message) setError(message);
      return;
    }
    const fresh = await refreshRecord(date);
    if (!isActionCurrent(action)) return;
    if (!fresh.ok) {
      setError(RECORD_READ_ERROR);
      setPromptOpen(false);
      setSlotMode('error');
      return;
    }
    enterFreeSlot(res.value.epoch, slot.state === 'cleared' ? slot.revision : 0, fresh.value ?? undefined);
    if (message) setStatusMsg(message);
  };

  const handleReviewDeferred = async () => {
    const action = beginAction();
    setPromptError(null);
    await refreshPromptState(undefined, action);
  };

  const handleRestore = async () => {
    if (!promptRow || promptBusy) return;
    const action = beginAction();
    const date = action.date;
    const row = promptRow;
    const epoch = slotEpoch;
    const rec = promptRecordRef.current;
    setPromptBusy(true);
    setPromptError(null);
    const sessionId = secureRandomId();
    const adopted = await adoptDraft({
      date,
      epoch,
      expectedRevision: row.revision,
      sessionId,
    });
    if (!isActionCurrent(action)) return;
    if (!adopted.ok) {
      setPromptBusy(false);
      await refreshPromptState('The draft changed in another window. The prompt was refreshed.', action);
      return;
    }
    const baseDraft = draftFromRecord(rec, date);
    const rowDraft = row.draft;
    const dirty = draftSignature(rowDraft) !== draftSignature(baseDraft);
    draftBaseRef.current = row.base;
    createSession(adopted.value.fence, sessionId);
    setDraft(rowDraft);
    setSavedDraft(baseDraft);
    setRecovered(true);
    setPromptOpen(false);
    setPromptRow(null);
    setPromptKind(null);
    setPromptError(null);
    setSlotMode('editable');
    setPromptBusy(false);
    setError(null);
    reportDraftActionError(null);
    setStatusMsg('Recovered unsaved draft — not saved');
    setDraftDirty(dirty);
    // The adopted draft is already stored; autosave starts with the next edit.
    void refreshDrafts();
  };

  const handleDiscardStoredDraft = async () => {
    if (promptBusy) return;
    const action = beginAction();
    const date = action.date;
    setPromptBusy(true);
    setPromptError(null);
    const fresh = await getDraft(date);
    if (!isActionCurrent(action)) return;
    if (!fresh.ok) {
      setPromptBusy(false);
      setError(fresh.error.message);
      return;
    }
    if (fresh.value.slot.state !== 'active') {
      setPromptBusy(false);
      await refreshPromptState('That draft is no longer stored.', action);
      return;
    }
    const sessionId = secureRandomId();
    const adopted = await adoptDraft({
      date,
      epoch: fresh.value.epoch,
      expectedRevision: fresh.value.slot.row.revision,
      sessionId,
    });
    if (!isActionCurrent(action)) return;
    if (!adopted.ok) {
      setPromptBusy(false);
      await refreshPromptState('The draft changed in another window. The prompt was refreshed.', action);
      return;
    }
    const discarded = await discardDraft(adopted.value.fence);
    if (!isActionCurrent(action)) return;
    setPromptBusy(false);
    if (!discarded.ok) {
      await refreshPromptState(
        discarded.error.code === 'DRAFT_CONFLICT'
          ? 'The draft changed in another window. The prompt was refreshed.'
          : discarded.error.message,
        action,
      );
      return;
    }
    void refreshDrafts();
    const freshRec = await refreshRecord(date);
    if (!isActionCurrent(action)) return;
    if (!freshRec.ok) {
      setPromptOpen(false);
      setPromptRow(null);
      setPromptKind(null);
      setError(SAVED_RECORD_READ_ERROR);
      setSlotMode('error');
      return;
    }
    enterFreeSlot(fresh.value.epoch, discarded.value.revision, freshRec.value ?? undefined);
    reportDraftActionError(null);
    setStatusMsg(null);
    setError(null);
  };

  const handleNotNow = () => {
    // Restore and discard are protected mutation phases: dismissal is not
    // available while promptBusy is true (Not now, X, Escape and backdrop).
    if (promptBusy) return;
    // WO-06A.2: Not now is authoritative over a pending recovery review or
    // refresh. Invalidate the active operation before changing prompt state.
    invalidatePendingAction();
    setPromptOpen(false);
    setPromptError(null);
    if (promptRow || invalidInfo) setSlotMode(promptRow ? 'deferred' : 'invalid');
  };

  const handleDiscardInvalid = async () => {
    if (!invalidInfo || promptBusy) return;
    const action = beginAction();
    const date = action.date;
    const epoch = slotEpoch;
    const info = invalidInfo;
    setPromptBusy(true);
    setPromptError(null);
    const result = await discardInvalidDraft({
      date,
      epoch,
      fingerprint: info.fingerprint,
    });
    if (!isActionCurrent(action)) return;
    setPromptBusy(false);
    if (!result.ok) {
      const refreshed = await getDraft(date);
      if (!isActionCurrent(action)) return;
      if (refreshed.ok) {
        setSlotEpoch(refreshed.value.epoch);
        const slot = refreshed.value.slot;
        if (slot.state === 'invalid') {
          setInvalidInfo({ date, reason: slot.reason, fingerprint: slot.fingerprint });
        } else if (slot.state === 'active') {
          // WO-06A: reclassify against the authoritative saved record.
          const fresh = await refreshRecord(date);
          if (!isActionCurrent(action)) return;
          if (!fresh.ok) {
            setInvalidInfo(null);
            setPromptKind(null);
            setPromptRow(null);
            setPromptOpen(false);
            setError(RECORD_READ_ERROR);
            setSlotMode('error');
            return;
          }
          const rec = fresh.value ?? undefined;
          promptRecordRef.current = rec;
          const baseDraft = draftFromRecord(rec, date);
          setDraft(baseDraft);
          setSavedDraft(baseDraft);
          setInvalidInfo(null);
          setPromptKind(draftBaseMatchesRecord(slot.row.base, rec) ? 'recovery' : 'conflict');
          setPromptRow(slot.row);
          setPromptOpen(true);
          setSlotMode('prompt');
          return;
        }
      }
      setError(
        result.error.code === 'DRAFT_CONFLICT'
          ? 'The unreadable draft changed in another window. Nothing was deleted.'
          : result.error.message,
      );
      return;
    }
    void refreshDrafts();
    const freshRec = await refreshRecord(date);
    if (!isActionCurrent(action)) return;
    if (!freshRec.ok) {
      setError(SAVED_RECORD_READ_ERROR);
      setSlotMode('error');
      return;
    }
    enterFreeSlot(epoch, result.value.revision, freshRec.value ?? undefined);
    setError(null);
    setStatusMsg(null);
  };

  const patch = (changes: Partial<RecordDraft>) => {
    if (slotMode !== 'editable' || busyLabel !== null || promptBusy) return;
    if (sessionSnap?.status === 'finalizing' || recordConflict || promptOpen || reviewOpen) return;
    const next = { ...draft, ...changes };
    const nextDirty = draftSignature(next) !== draftSignature(savedDraft);
    setDraft(next);
    setDraftDirty(nextDirty);
    setError(null);
    setStatusMsg(null);
    if (draftActionError) reportDraftActionError(null);
    sessionRef.current?.schedule(next, draftBaseRef.current, nextDirty);
  };

  const refreshQuestionAfterSave = (savedRecord: DayRecord) => {
    const currentExisting = recordsRef.current.find((record) => record.date === logDate);
    const nextRecords: readonly DayRecord[] = currentExisting
      ? recordsRef.current.map((record) => (record.date === logDate ? savedRecord : record))
      : [...recordsRef.current, savedRecord];
    const nextQuestion = questionAtEvent(nextRecords, logDate, interaction);
    setQuestion(nextQuestion.type === 'none' ? null : nextQuestion);
    if (nextQuestion.type === 'start-question') {
      void noteQuestionPresented(nextQuestion.key.split(':')[0] as LocalDate, 'start');
    } else if (nextQuestion.type === 'end-question') {
      void noteQuestionPresented(nextQuestion.key.split(':')[0] as LocalDate, 'end');
    }
  };

  const applySaveSuccess = (savedRecord: DayRecord) => {
    setDraftDirty(false);
    draftBaseRef.current = draftBaseSnapshot(savedRecord);
    const nextSaved = draftFromRecord(savedRecord, logDate);
    setSavedDraft(nextSaved);
    setRecovered(false);
    setStatusMsg('Saved on this device.');
    setError(null);
    reportDraftActionError(null);
    refreshQuestionAfterSave(savedRecord);
  };

  const openRecordConflict = async () => {
    const action = beginAction();
    const fresh = await refreshRecord(action.date);
    if (!isActionCurrent(action)) return false;
    if (fresh.ok && fresh.value) {
      setRecordConflictError(null);
      setRecordConflict({ observedSignature: savedRecordSignature(fresh.value) });
      return false;
    }
    if (fresh.ok && fresh.value === null) {
      setError('The saved record was deleted in another window. Nothing was saved.');
      return false;
    }
    setError('The saved record could not be read. Nothing was saved.');
    return false;
  };

  const validateForSave = (): DayRecord | null => {
    if (!draftHasContent(draft)) {
      setError('Add at least one observation, boundary or note before saving. To remove this day, use Delete record.');
      return null;
    }
    const validated = validateDayRecord(recordFromDraft(draft), { today: todayISO });
    if (!validated.ok) {
      setError(validated.error.message);
      return null;
    }
    return validated.value;
  };

  const handleSave = async () => {
    if (slotMode !== 'editable' || busyLabel !== null || !sessionRef.current) return;
    const action = beginAction();
    const session = sessionRef.current;
    setError(null);
    setStatusMsg(null);
    if (draftActionError) reportDraftActionError(null);
    const record = validateForSave();
    if (!record) return;
    const base = draftBaseRef.current;
    const mode = base.recordExists ? 'update' : 'create';
    const baseSignature = base.recordExists ? base.recordSignature : null;
    setBusyLabel('Saving…');
    const result = await session.finalizeSave(record, mode, baseSignature);
    if (!isActionCurrent(action)) return;
    setBusyLabel(null);
    if (result.ok) {
      applySaveSuccess(result.record);
      return;
    }
    if (result.error.code === 'DRAFT_CONFLICT') {
      // Persistent conflict state is shown from the session snapshot.
      return;
    }
    if (result.error.code === 'RECORD_CONFLICT' || result.error.code === 'DUPLICATE_DATE') {
      await openRecordConflict();
      return;
    }
    setError(result.error.message);
  };

  const handleOverwrite = async () => {
    if (!recordConflict || !sessionRef.current || busyLabel !== null) return;
    const action = beginAction();
    const session = sessionRef.current;
    const observedSignature = recordConflict.observedSignature;
    const record = validateForSave();
    if (!record) return;
    setRecordConflictError(null);
    setRecordConflict(null);
    setBusyLabel('Saving…');
    const result = await session.finalizeOverwrite(record, observedSignature);
    if (!isActionCurrent(action)) return;
    setBusyLabel(null);
    if (result.ok) {
      applySaveSuccess(result.record);
      return;
    }
    if (result.error.code === 'DRAFT_CONFLICT') return;
    if (result.error.code === 'RECORD_CONFLICT' || result.error.code === 'DUPLICATE_DATE' || result.error.code === 'RECORD_NOT_FOUND') {
      await openRecordConflict();
      return;
    }
    setError(result.error.message);
  };

  // WO-06A.2: every user dismissal route (button, X, Escape, backdrop) for
  // the saved-record conflict dialog cancels its pending review before closing.
  const dismissRecordConflict = () => {
    invalidatePendingAction();
    setRecordConflict(null);
    setRecordConflictError(null);
  };

  const handleReviewSavedRecord = async () => {
    const action = beginAction();
    const date = action.date;
    setRecordConflictError(null);
    const fresh = await refreshRecord(date);
    if (!isActionCurrent(action)) return;
    if (!fresh.ok) {
      // WO-06A.1: never fall back to cached/in-memory records when the
      // authoritative read fails; keep the conflict dialog and draft intact.
      setRecordConflictError(SAVED_RECORD_READ_ERROR);
      return;
    }
    const current = fresh.value ?? undefined;
    const nextSaved = draftFromRecord(current, date);
    setRecordConflict(null);
    setRecordConflictError(null);
    setSavedDraft(nextSaved);
    setDraftDirty(draftSignature(draftRef.current) !== draftSignature(nextSaved));
    setStatusMsg('Showing the saved record as it now is. Your draft is still here.');
  };

  const openReviewLatest = async () => {
    const action = beginAction();
    const date = action.date;
    setReviewOpen(true);
    setReviewLoading(true);
    setReviewSlot(null);
    setPromptError(null);
    const res = await getDraft(date);
    if (!isActionCurrent(action)) return;
    setReviewLoading(false);
    if (res.ok) {
      setSlotEpoch(res.value.epoch);
      setReviewSlot(res.value.slot);
    } else {
      setReviewSlot(null);
      setPromptError(res.error.message);
    }
  };

  // WO-06A.2: every user dismissal route (Keep editing, X, Escape, backdrop)
  // for the draft-review dialog cancels a pending draft read or load before
  // closing. Affirmative handlers close the dialog programmatically instead.
  const dismissReviewDialog = () => {
    invalidatePendingAction();
    setReviewOpen(false);
    setReviewLoading(false);
    setPromptBusy(false);
    setPromptError(null);
  };

  const handleLoadLatestDraft = async () => {
    if (!reviewSlot || reviewSlot.state !== 'active') return;
    const action = beginAction();
    const date = action.date;
    const slot = reviewSlot;
    const epoch = slotEpoch;
    setPromptBusy(true);
    const freshRecord = await refreshRecord(date);
    if (!isActionCurrent(action)) return;
    if (!freshRecord.ok) {
      setPromptBusy(false);
      setPromptError(SAVED_RECORD_READ_ERROR);
      return;
    }
    const rec = freshRecord.value ?? undefined;
    const sessionId = secureRandomId();
    const adopted = await adoptDraft({
      date,
      epoch,
      expectedRevision: slot.row.revision,
      sessionId,
    });
    if (!isActionCurrent(action)) return;
    setPromptBusy(false);
    if (!adopted.ok) {
      setReviewOpen(false);
      await refreshPromptState('The draft changed again in another window. The prompt was refreshed.', action);
      return;
    }
    promptRecordRef.current = rec;
    const baseDraft = draftFromRecord(rec, date);
    const rowDraft = slot.row.draft;
    const dirty = draftSignature(rowDraft) !== draftSignature(baseDraft);
    draftBaseRef.current = slot.row.base;
    createSession(adopted.value.fence, sessionId);
    setDraft(rowDraft);
    setSavedDraft(baseDraft);
    setRecovered(true);
    setReviewOpen(false);
    setDraftDirty(dirty);
    setError(null);
    setStatusMsg('Loaded the latest stored draft.');
    void refreshDrafts();
  };

  const handleShowSavedRecord = async () => {
    const action = beginAction();
    const date = action.date;
    const epoch = slotEpoch;
    const revision = reviewSlot && reviewSlot.state === 'cleared' ? reviewSlot.revision : 0;
    setReviewOpen(false);
    const fresh = await refreshRecord(date);
    if (!isActionCurrent(action)) return;
    if (!fresh.ok) {
      setError(SAVED_RECORD_READ_ERROR);
      setSlotMode('error');
      return;
    }
    const rec = fresh.value ?? undefined;
    enterFreeSlot(epoch, revision, rec);
    setError(null);
    setStatusMsg(null);
  };

  const handleReloadDate = async () => {
    const token = ++loadTokenRef.current;
    const date = logDate;
    actionSeqRef.current += 1;
    disposeSession(false);
    setReviewOpen(false);
    setReviewLoading(false);
    setReviewSlot(null);
    setPromptBusy(false);
    setRecordConflict(null);
    setRecordConflictError(null);
    setError(null);
    setStatusMsg(null);
    setRecovered(false);
    setPromptError(null);
    reportDraftActionError(null);
    setSlotMode('loading');
    const fresh = await getDraft(date);
    if (!isLoadCurrent(token, date)) return;
    if (!fresh.ok) {
      setError(fresh.error.message);
      setSlotMode('error');
      return;
    }
    setSlotEpoch(fresh.value.epoch);
    // WO-06A: use the authoritative saved record; never fall back silently
    // to the possibly stale in-memory snapshot when the read fails.
    const recRes = await refreshRecord(date);
    if (!isLoadCurrent(token, date)) return;
    if (!recRes.ok) {
      setError(RECORD_READ_ERROR);
      setPromptOpen(false);
      setSlotMode('error');
      return;
    }
    const rec = recRes.value ?? undefined;
    promptRecordRef.current = rec;
    const baseDraft = draftFromRecord(rec, date);
    setDraft(baseDraft);
    setSavedDraft(baseDraft);
    setDraftDirty(false);
    setQuestion(null);
    const slot = fresh.value.slot;
    if (slot.state === 'active') {
      setPromptKind(draftBaseMatchesRecord(slot.row.base, rec) ? 'recovery' : 'conflict');
      setPromptRow(slot.row);
      setPromptOpen(true);
      setSlotMode('prompt');
    } else if (slot.state === 'invalid') {
      setInvalidInfo({ date, reason: slot.reason, fingerprint: slot.fingerprint });
      setSlotMode('invalid');
    } else {
      enterFreeSlot(fresh.value.epoch, slot.state === 'cleared' ? slot.revision : 0, rec);
    }
  };

  const handleDelete = async () => {
    setConfirmDelete(false);
    if (busyLabel !== null) return;
    const action = beginAction();
    const date = action.date;
    const result = await deleteRecord(date);
    if (!isActionCurrent(action)) return;
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    // Record deletion writes the date's cleared tombstone. End this session
    // and re-read the slot so any later edit starts from the observed revision.
    disposeSession(false);
    void refreshDrafts();
    const fresh = await getDraft(date);
    if (!isActionCurrent(action)) return;
    const rec = recordsRef.current.find((record) => record.date === date);
    if (fresh.ok) {
      setSlotEpoch(fresh.value.epoch);
      const slot = fresh.value.slot;
      if (slot.state === 'cleared' || slot.state === 'none') {
        enterFreeSlot(fresh.value.epoch, slot.state === 'cleared' ? slot.revision : 0, undefined);
      } else {
        enterFreeSlot(fresh.value.epoch, 0, undefined);
      }
    } else {
      const blank = blankDraft(date);
      setDraft(blank);
      setSavedDraft(blank);
      setSlotMode('error');
    }
    void rec;
    setDraftDirty(false);
    setQuestion(null);
    setRecovered(false);
    setError(null);
    setStatusMsg('Record deleted from this device.');
  };

  const hasBleeding = draft.hasBleeding;
  const sessionFinalizing = sessionSnap?.status === 'finalizing';
  const busy = sessionFinalizing || busyLabel !== null || promptBusy;
  const editable =
    slotMode === 'editable' && !busy && !recordConflict && !promptOpen && !reviewOpen && !promptBusy;
  const draftConflict = slotMode === 'editable' ? sessionSnap?.conflict ?? null : null;
  const conflictReason = draftConflict ? conflictReasonOf(draftConflict) : null;
  const autosaveError = slotMode === 'editable' ? sessionSnap?.lastError ?? null : null;
  const busyText: string | null =
    busyLabel ?? (sessionFinalizing ? (sessionSnap?.finalizeKind === 'discard' ? 'Discarding…' : 'Saving…') : null);
  const shownError = error ?? draftActionError;
  const hint =
    busyText ??
    (recovered && draftDirty
      ? 'Recovered unsaved draft — not saved'
      : statusMsg ??
        (slotMode === 'deferred' || slotMode === 'prompt'
          ? 'An unsaved draft is waiting for this date.'
          : 'You can save a partial record at any time.'));

  return (
    <section aria-labelledby="log-title" data-slot-mode={slotMode}>
      <SectionHeader
        eyebrow="Daily record"
        title="Log"
        subtitle="Record only what feels useful. Every field is optional."
        action={
          <Button variant="ghost" onClick={closeLog}>
            Close
          </Button>
        }
      />

      <Card className="log-date-card" padding="sm">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => openLog(addDays(logDate, -1), logReturnTo)}
          aria-label="Previous day"
        >
          <ChevronIcon direction="left" />
        </Button>
        <div className="log-date-card__center">
          <p className="log-date-card__label">Recording for</p>
          <p className="log-date-card__date numeric">{formatLongDate(logDate)}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => openLog(addDays(logDate, 1), logReturnTo)}
          aria-label="Next day"
          disabled={logDate >= todayISO}
        >
          <ChevronIcon direction="right" />
        </Button>
      </Card>

      {shownError && (
        <Card className="log-message log-message--error" padding="sm">
          <p role="alert">{shownError}</p>
        </Card>
      )}

      {slotMode === 'deferred' && (
        <Card className="log-message" padding="sm">
          <p role="status">An unsaved draft is waiting for this date.</p>
          <Button variant="secondary" onClick={() => void handleReviewDeferred()}>
            Review draft
          </Button>
        </Card>
      )}

      {slotMode === 'invalid' && invalidInfo && (
        <Card className="log-message log-message--error" padding="sm">
          <p role="alert">
            The stored draft for {formatLongDate(logDate)} is unreadable: {invalidInfo.reason} It was not loaded and
            nothing was changed.
          </p>
          <Button variant="danger" onClick={() => void handleDiscardInvalid()} disabled={promptBusy}>
            Discard unreadable draft
          </Button>
        </Card>
      )}

      {draftConflict && (
        <Card className="log-message" padding="sm">
          <p role="status">
            {conflictReason === 'epoch'
              ? 'The journal was replaced or deleted in another window. This draft is in this window only and is not stored.'
              : `The unsaved draft for ${formatLongDate(logDate)} was changed in another window. Your latest edits are in this window only and are not yet stored.`}
          </p>
          {conflictReason === 'epoch' ? (
            <Button variant="secondary" onClick={() => void handleReloadDate()}>
              Reload this date
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => void openReviewLatest()}>
              Review latest draft
            </Button>
          )}
        </Card>
      )}

      {autosaveError && (
        <Card className="log-message" padding="sm">
          <p role="status">This draft is not yet stored on this device. {autosaveError.message}</p>
          <Button variant="secondary" onClick={() => void sessionRef.current?.flush()}>
            Try storing the draft again
          </Button>
        </Card>
      )}

      <div className="log-editor" aria-busy={busy || slotMode === 'loading' ? true : undefined}>
        <fieldset className="log-fieldset" disabled={!editable}>
          <div className="log-grid">
            <Card padding="lg">
              <h2 className="log-section-title">Bleeding</h2>
              <Toggle
                id="has-bleeding"
                label="Bleeding observed on this day"
                description="An observation only. Classifying it as a period is a separate, explicit choice."
                checked={draft.hasBleeding}
                onChange={(on) =>
                  patch(
                    on
                      ? { hasBleeding: true }
                      : { hasBleeding: false, flow: undefined, classification: 'unclassified' },
                  )
                }
              />
              {hasBleeding && (
                <>
                  <div className="log-field">
                    <SegmentedControl
                      label="Classification"
                      name="classification"
                      options={classificationOptions}
                      value={draft.classification}
                      onChange={(value) => patch({ classification: value as BleedingClassification })}
                    />
                    <p className="field-hint">
                      Only days classified as a menstrual period day are used for cycle calculations. Unclassified
                      and non-menstrual bleeding are kept as recorded and never counted as a period.
                    </p>
                  </div>
                  <div className="log-field">
                    <p className="field-label" id="flow-label">Flow intensity</p>
                    <FlowSelector
                      value={draft.flow}
                      onChange={(flow?: FlowIntensity) => patch({ flow })}
                    />
                  </div>
                </>
              )}
              <div className="log-field">
                <SegmentedControl
                  label="Cramps / pain"
                  name="pain"
                  options={painOptions}
                  value={draft.pain}
                  onChange={(pain) => patch({ pain: pain as PainLevel })}
                />
              </div>
            </Card>

            <Card padding="lg">
              <h2 className="log-section-title">Period boundaries</h2>
              <p className="muted-copy">
                Mark a start or end only when you want to state it. Exact and approximate claims are different
                facts.
              </p>
              <div className="boundary-group" role="group" aria-label="Period start">
                <p className="field-label">Period start</p>
                <div className="chip-row">
                  <Chip
                    label="Started this day (exact)"
                    selected={draft.startExact}
                    onClick={() => patch(toggleBoundary(draft, 'start', 'exact', !draft.startExact))}
                  />
                  <Chip
                    label="Started around this day (approximate)"
                    selected={draft.startApproximate}
                    onClick={() => patch(toggleBoundary(draft, 'start', 'approximate', !draft.startApproximate))}
                  />
                </div>
              </div>
              <div className="boundary-group" role="group" aria-label="Period end">
                <p className="field-label">Period end</p>
                <div className="chip-row">
                  <Chip
                    label="Ended this day (exact)"
                    selected={draft.endExact}
                    onClick={() => patch(toggleBoundary(draft, 'end', 'exact', !draft.endExact))}
                  />
                  <Chip
                    label="Ended around this day (approximate)"
                    selected={draft.endApproximate}
                    onClick={() => patch(toggleBoundary(draft, 'end', 'approximate', !draft.endApproximate))}
                  />
                </div>
              </div>
              {!hasBleeding && (draft.startExact || draft.startApproximate || draft.endExact || draft.endApproximate) && (
                <p className="field-hint">
                  A boundary on its own is kept but does not count. It is used only when the same day carries a
                  bleeding observation classified as a menstrual period day.
                </p>
              )}
              {(draft.startApproximate || draft.endApproximate) && (
                <p className="field-hint">
                  An approximate date is recorded as an approximate observation and shown with a qualifier. It is not
                  used in calculations, estimates or durations until you correct it to an exact date.
                </p>
              )}
            </Card>

            <Card padding="lg">
              <h2 className="log-section-title">Mood &amp; energy</h2>
              <MoodEnergySelector
                moods={draft.moods}
                energy={draft.energy}
                onToggleMood={(mood: Mood) => patch({ moods: toggleInList(draft.moods, mood) })}
                onEnergyChange={(energy: EnergyLevel) => patch({ energy })}
              />
            </Card>

            <Card padding="lg">
              <h2 className="log-section-title">Physical symptoms</h2>
              <SymptomSelector
                symptoms={draft.symptoms}
                customSymptoms={draft.customSymptoms}
                onToggleSymptom={(symptom: Symptom) => patch({ symptoms: toggleInList(draft.symptoms, symptom) })}
                onToggleCustom={(symptom: string) =>
                  patch({ customSymptoms: toggleInList(draft.customSymptoms, symptom) })
                }
              />
            </Card>

            <Card padding="lg">
              <h2 className="log-section-title">Personal notes</h2>
              <label className="sr-only" htmlFor="log-notes">Personal notes</label>
              <textarea
                id="log-notes"
                className="textarea"
                rows={5}
                maxLength={CONTENT_LIMITS.notesMaxCharacters}
                value={draft.notes}
                placeholder="Anything you want to remember about this day…"
                onChange={(e) => patch({ notes: e.target.value })}
              />
              <p className="field-hint">
                Records stay in this browser on this device. Unsaved drafts are stored locally in the same browser
                storage. Browser storage is not encrypted.
              </p>
            </Card>
          </div>
        </fieldset>
      </div>

      {question && (
        <BoundaryQuestionCard question={question} eventDate={logDate} onDismiss={() => setQuestion(null)} />
      )}

      <div className="log-actions">
        <p className="log-actions__hint" role="status">
          {hint}
        </p>
        <div className="log-actions__buttons">
          {existing && (
            <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={!editable || busy}>
              Delete record
            </Button>
          )}
          <Button variant="secondary" onClick={closeLog}>
            Close
          </Button>
          <Button onClick={() => void handleSave()} disabled={!editable || busy}>
            Save record
          </Button>
        </div>
      </div>

      <Dialog
        open={promptOpen}
        title={promptKind === 'conflict' ? 'Saved record changed' : 'Recover unsaved draft?'}
        description={
          promptKind === 'conflict'
            ? `The saved record for ${formatLongDate(logDate)} changed after this draft was started. Choose which one to work with.`
            : `You have an unsaved draft for ${formatLongDate(logDate)}. It is not a saved record and is not used in your cycle information.`
        }
        onClose={handleNotNow}
        closeDisabled={promptBusy}
        footer={
          <>
            <Button variant="secondary" onClick={handleNotNow} disabled={promptBusy}>
              Not now
            </Button>
            {promptKind === 'conflict' ? (
              <>
                <Button variant="danger" onClick={() => void handleDiscardStoredDraft()} disabled={promptBusy}>
                  Keep saved record
                </Button>
                <Button onClick={() => void handleRestore()} disabled={promptBusy}>
                  Restore draft (unsaved)
                </Button>
              </>
            ) : (
              <>
                <Button variant="danger" onClick={() => void handleDiscardStoredDraft()} disabled={promptBusy}>
                  Discard draft
                </Button>
                <Button onClick={() => void handleRestore()} disabled={promptBusy}>
                  Restore draft
                </Button>
              </>
            )}
          </>
        }
      >
        <p>
          Unsaved drafts are kept only on this device. Restoring a draft does not change saved records or cycle
          information. Only Save record turns it into a record.
        </p>
        <p>Choose Not now to leave the draft stored and keep this date read-only until you review it.</p>
        {promptError && (
          <p role="alert" className="field-error">
            {promptError}
          </p>
        )}
      </Dialog>

      <Dialog
        open={recordConflict !== null}
        title="This day was changed in another window"
        description={`The saved record for ${formatLongDate(logDate)} changed after you started editing.`}
        onClose={dismissRecordConflict}
        footer={
          <>
            <Button variant="secondary" onClick={dismissRecordConflict}>
              Cancel
            </Button>
            <Button variant="secondary" onClick={() => void handleReviewSavedRecord()}>
              Review saved record
            </Button>
            <Button onClick={() => void handleOverwrite()} disabled={busy}>
              Overwrite with my draft
            </Button>
          </>
        }
      >
        <p>
          Overwrite with my draft replaces the saved record for this date with your draft. Review saved record shows
          the saved record as it now is and keeps your draft in this window. Nothing is changed until you choose.
        </p>
        {recordConflictError && (
          <p role="alert" className="field-error">
            {recordConflictError}
          </p>
        )}
      </Dialog>

      <Dialog
        open={reviewOpen}
        title="Draft changed in another window"
        description={`The stored draft for ${formatLongDate(logDate)} changed in another window. Your latest edits are in this window only.`}
        onClose={dismissReviewDialog}
        footer={
          <>
            <Button variant="secondary" onClick={dismissReviewDialog}>
              Keep editing here without autosave
            </Button>
            {!reviewLoading && reviewSlot?.state === 'active' && (
              <Button onClick={() => void handleLoadLatestDraft()} disabled={promptBusy}>
                Load latest draft
              </Button>
            )}
            {!reviewLoading && (reviewSlot?.state === 'cleared' || reviewSlot?.state === 'none') && (
              <Button onClick={() => void handleShowSavedRecord()} disabled={promptBusy}>
                Show saved record
              </Button>
            )}
          </>
        }
      >
        {reviewLoading && <p role="status">Reading the latest draft…</p>}
        {!reviewLoading && reviewSlot?.state === 'active' && (
          <p>Loading the latest draft replaces the text in this editor with the stored draft. Nothing is saved as a record.</p>
        )}
        {!reviewLoading && (reviewSlot?.state === 'cleared' || reviewSlot?.state === 'none') && (
          <p>This draft is no longer stored. Show saved record replaces the editor text with the saved record or a blank day.</p>
        )}
        {!reviewLoading && reviewSlot?.state === 'invalid' && (
          <p role="alert">The stored draft for this date is unreadable: {reviewSlot.reason}</p>
        )}
        {promptError && (
          <p role="alert" className="field-error">
            {promptError}
          </p>
        )}
      </Dialog>

      <Dialog
        open={confirmDelete}
        title="Delete this day’s record?"
        description={`This permanently removes the record for ${formatLongDate(logDate)} from this device.`}
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => void handleDelete()}>Delete permanently</Button>
          </>
        }
      >
        <p>The record cannot be recovered unless you exported a backup file earlier.</p>
      </Dialog>
    </section>
  );
}
