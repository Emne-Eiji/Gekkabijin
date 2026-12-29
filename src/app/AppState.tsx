/**
 * Gekkabijin — application state (Stage D, WO-03).
 *
 * A thin container over the repository (`docs/ARCHITECTURE.md` §5 rule 3):
 * it loads records and preferences from IndexedDB on startup, writes every
 * change through the repository, and derives the cycle view, reminders and
 * interaction state from the domain engine. It holds no authoritative data
 * of its own: the stored records are the single source of truth.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  deriveCycleView,
  deriveReminders,
  detectRecoveredStartConflict,
  interactionKey,
  isMenstrual,
  localTodayOf,
  markPresented as markPresentedInState,
  parseLocalDate,
  withConflicts,
  type CycleView,
  type DayRecord,
  type InteractionAnswer,
  type InteractionState,
  type LocalDate,
  type QuestionType,
  type Reminder,
} from '../domain';
import {
  DEFAULT_PREFERENCES,
  type ActiveDraftRow,
  type DeleteOutcome,
  type DeletionStatus,
  type DraftBaseSnapshot,
  type DraftFence,
  type DraftMutation,
  type DraftRead,
  type DraftSlot,
  type ImportApply,
  type InvalidDraftInfo,
  type QuarantinedRecord,
  type Repository,
  type StorageError,
  type StorageResult,
  type StoredPreferences,
} from '../storage/contract';
import { createIndexedDbRepository } from '../storage/indexedDbRepository';
import { browserDayRefreshEnvironment, createLocalDayRefresh } from './localDayRefresh';
import { loadInitialState } from './initialLoad';
import {
  markTestRecordReadComplete,
  waitForTestAdoptBarrier,
  waitForTestDiscardInvalidBarrier,
  waitForTestDraftWriteBarrier,
  waitForTestRecordReadBarrier,
  waitForTestSaveBarrier,
} from './testSaveBarrier';
import type { CalendarMonth, RecordDraft, Section, ThemePreference } from '../data/types';

/** Result of finalizing the active Log draft discard before a transition or update. */
export interface DraftDiscardOutcome {
  readonly ok: boolean;
  readonly message?: string;
}

export type DraftFinalizer = () => Promise<DraftDiscardOutcome>;

export interface DraftSaveInput {
  readonly record: DayRecord;
  readonly mode: 'create' | 'update';
  readonly baseSignature: string | null;
  readonly fence: DraftFence;
}

export interface DraftOverwriteInput {
  readonly record: DayRecord;
  readonly observedRecordSignature: string;
  readonly fence: DraftFence;
}

export type AppStatus = 'loading' | 'ready' | 'error';

/** An in-app transition that would replace the mounted daily-log editor. */
export type PendingLogTransition =
  | { readonly kind: 'section'; readonly section: Section }
  | { readonly kind: 'log-date'; readonly date: LocalDate; readonly returnTo: Section };

export interface AppStateValue {
  readonly status: AppStatus;
  readonly storageError: StorageError | null;
  readonly quarantined: readonly QuarantinedRecord[];
  readonly todayISO: LocalDate;
  readonly records: readonly DayRecord[];
  readonly view: CycleView;
  readonly reminders: readonly Reminder[];
  readonly interaction: InteractionState;
  readonly preferences: StoredPreferences;
  readonly deletionStatus: DeletionStatus;
  readonly resolvedTheme: 'light' | 'dark';
  readonly section: Section;
  readonly selectedDate: LocalDate;
  readonly calendarMonth: CalendarMonth;
  readonly logDate: LocalDate;
  readonly logReturnTo: Section;
  readonly toast: string | null;
  /** True while the daily-log editor holds unsaved changes (WO-05, G-07). */
  readonly draftDirty: boolean;
  /** A pending transition waiting for the user's discard choice (WO-05A, AUD-02). */
  readonly pendingTransition: PendingLogTransition | null;
  /** Draft metadata and active/invalid drafts read at startup (WO-06). */
  readonly draftEpoch: string;
  readonly activeDrafts: readonly ActiveDraftRow[];
  readonly invalidDrafts: readonly InvalidDraftInfo[];
  /** A failed draft discard reported after a transition/update confirmation (WO-06). */
  readonly draftActionError: string | null;

  navigate: (section: Section) => void;
  openLog: (date: string, returnTo?: Section) => void;
  closeLog: () => void;
  saveRecord: (record: DayRecord, mode: 'create' | 'update') => Promise<StorageResult<DayRecord>>;
  deleteRecord: (date: string) => Promise<StorageResult<boolean>>;
  replaceAllRecords: (records: readonly DayRecord[]) => Promise<StorageResult<number>>;
  applyImport: (input: ImportApply) => Promise<StorageResult<number>>;
  deleteAllData: () => Promise<DeleteOutcome>;
  updatePreferences: (patch: Partial<StoredPreferences>) => Promise<boolean>;
  dismissReminder: (key: string) => Promise<void>;
  saveAnswer: (period: LocalDate, question: QuestionType, answer: InteractionAnswer) => Promise<void>;
  noteQuestionPresented: (period: LocalDate, question: QuestionType) => Promise<void>;
  setSelectedDate: (date: string) => void;
  setCalendarMonth: (month: CalendarMonth) => void;
  dismissToast: () => void;
  setDraftDirty: (dirty: boolean) => void;
  resolvePendingTransition: (discard: boolean) => void;
  reload: () => Promise<void>;
  getDraft: (date: string) => Promise<StorageResult<{ epoch: string; slot: DraftSlot }>>;
  refreshDrafts: () => Promise<StorageResult<DraftRead>>;
  adoptDraft: (input: { date: string; epoch: string; expectedRevision: number; sessionId: string }) => Promise<StorageResult<DraftMutation>>;
  putDraft: (input: { fence: DraftFence; draft: RecordDraft; base: DraftBaseSnapshot; sessionId: string }) => Promise<StorageResult<DraftMutation>>;
  discardDraft: (fence: DraftFence) => Promise<StorageResult<{ revision: number }>>;
  discardInvalidDraft: (input: { date: string; epoch: string; fingerprint: string }) => Promise<StorageResult<{ revision: number }>>;
  saveRecordAndClearDraft: (input: DraftSaveInput) => Promise<StorageResult<{ record: DayRecord; draftRevision: number }>>;
  overwriteRecordAndClearDraft: (input: DraftOverwriteInput) => Promise<StorageResult<{ record: DayRecord; draftRevision: number }>>;
  refreshRecord: (date: string) => Promise<StorageResult<DayRecord | null>>;
  registerDraftFinalizer: (finalizer: DraftFinalizer | null) => void;
  finalizeDraftDiscard: () => Promise<DraftDiscardOutcome>;
  reportDraftActionError: (message: string | null) => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

const SECTIONS: readonly Section[] = ['today', 'calendar', 'log', 'insights', 'settings'];

function isSection(value: string): value is Section {
  return (SECTIONS as readonly string[]).includes(value);
}

function sectionFromLocation(): Section {
  if (typeof window === 'undefined') return 'today';
  const candidate = window.location.hash.replace(/^#/, '');
  return isSection(candidate) ? candidate : 'today';
}

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  return preference === 'system' ? getSystemTheme() : preference;
}

function monthOf(date: string): CalendarMonth {
  return { year: Number(date.slice(0, 4)), monthIndex: Number(date.slice(5, 7)) - 1 };
}

function sortRecords(records: readonly DayRecord[]): DayRecord[] {
  return [...records].sort((a, b) => a.date.localeCompare(b.date));
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const repoRef = useRef<Repository | null>(null);
  if (repoRef.current === null) repoRef.current = createIndexedDbRepository();

  const [status, setStatus] = useState<AppStatus>('loading');
  const [storageError, setStorageError] = useState<StorageError | null>(null);
  const [quarantined, setQuarantined] = useState<readonly QuarantinedRecord[]>([]);
  const [records, setRecords] = useState<readonly DayRecord[]>([]);
  const [preferences, setPreferences] = useState<StoredPreferences>(DEFAULT_PREFERENCES);
  const [todayISO, setTodayISO] = useState<LocalDate>(() => localTodayOf(new Date()));
  const [section, setSection] = useState<Section>(() => sectionFromLocation());
  const [selectedDate, setSelectedDateState] = useState<LocalDate>(() => localTodayOf(new Date()));
  const [calendarMonth, setCalendarMonth] = useState<CalendarMonth>(() => monthOf(localTodayOf(new Date())));
  const [logDate, setLogDate] = useState<LocalDate>(() => localTodayOf(new Date()));
  const [logReturnTo, setLogReturnTo] = useState<Section>('today');
  const [toast, setToast] = useState<string | null>(null);
  const [draftDirty, setDraftDirty] = useState(false);
  const [pendingTransition, setPendingTransition] = useState<PendingLogTransition | null>(null);
  const [draftEpoch, setDraftEpoch] = useState('');
  const [activeDrafts, setActiveDrafts] = useState<readonly ActiveDraftRow[]>([]);
  const [invalidDrafts, setInvalidDrafts] = useState<readonly InvalidDraftInfo[]>([]);
  const [draftActionError, setDraftActionError] = useState<string | null>(null);
  const [deletionStatus, setDeletionStatus] = useState<DeletionStatus>(() =>
    repoRef.current
      ? repoRef.current.getDeletionStatus()
      : { state: 'idle', recordsCleared: false, preferencesCleared: false, draftsCleared: false, error: null },
  );
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() => resolveTheme(DEFAULT_PREFERENCES.theme));

  const sectionRef = useRef<Section>(section);
  const draftDirtyRef = useRef(false);
  const pendingTransitionRef = useRef<PendingLogTransition | null>(null);
  const draftFinalizerRef = useRef<DraftFinalizer | null>(null);

  const load = useCallback(async () => {
    const repo = repoRef.current;
    if (!repo) return;
    setStatus('loading');
    setStorageError(null);
    // `loadInitialState` reads the final quarantine list from the repository
    // after the initial reads, so a quarantine entry discovered by `loadAll`
    // is never overwritten by the earlier `open()` snapshot (WO-03C-F, IR-05).
    const loaded = await loadInitialState(repo);
    if (!loaded.ok) {
      setStorageError(loaded.error);
      setStatus('error');
      return;
    }
    setRecords(sortRecords(loaded.value.records));
    setPreferences(loaded.value.preferences);
    setQuarantined(loaded.value.quarantined);
    setDraftEpoch(loaded.value.draftEpoch);
    setActiveDrafts(loaded.value.drafts);
    setInvalidDrafts(loaded.value.invalidDrafts);
    setStatus('ready');
  }, []);

  const refreshDrafts = useCallback(async (): Promise<StorageResult<DraftRead>> => {
    const repo = repoRef.current;
    if (!repo) {
      return {
        ok: false,
        error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' },
      };
    }
    const result = await repo.loadDrafts();
    if (result.ok) {
      setDraftEpoch(result.value.epoch);
      setActiveDrafts(result.value.drafts);
      setInvalidDrafts(result.value.invalid);
    }
    return result;
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Deletion is a tracked lifecycle: a blocked request can later succeed or
  // fail on its own. The repository owns that state; the app mirrors it and
  // clears its in-memory journal only after the stores were actually cleared.
  useEffect(() => {
    const repo = repoRef.current;
    if (!repo) return;
    return repo.subscribeDeletion((status) => {
      setDeletionStatus(status);
      if (status.recordsCleared && status.preferencesCleared && status.draftsCleared) {
        setRecords([]);
        setPreferences(DEFAULT_PREFERENCES);
        setQuarantined([]);
        setActiveDrafts([]);
        setInvalidDrafts([]);
      }
      if (status.state === 'deleted') {
        const today = localTodayOf(new Date());
        setSelectedDateState(today);
        setCalendarMonth(monthOf(today));
      }
    });
  }, []);

  // New quarantine entries discovered by any repository read (for example
  // a corrupt record written by another connection and seen on the next
  // loadAll) update the Settings quarantine status in the current session
  // (WO-03C, IR-05). No polling is introduced.
  useEffect(() => {
    const repo = repoRef.current;
    if (!repo) return;
    return repo.subscribeQuarantine((list) => setQuarantined(list));
  }, []);

  // The device-local calendar date is refreshed on application start, when
  // the app regains focus or visibility, and by a timer to the next local
  // midnight (CALCULATION-SPEC §2.2; WO-03C, IR-04). The timer is native to
  // the local calendar, so 23-hour and 25-hour DST days are handled, and is
  // rescheduled after every refresh.
  useEffect(() => {
    const controller = createLocalDayRefresh(
      (now) => setTodayISO(localTodayOf(now)),
      browserDayRefreshEnvironment(),
    );
    const update = () => controller.refresh();
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    controller.start();
    return () => {
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
      controller.stop();
    };
  }, []);

  // Section-level browser history (D-07): the URL carries the section only.
  useEffect(() => {
    const initial = sectionFromLocation();
    if (window.location.hash !== `#${initial}`) {
      window.history.replaceState({ section: initial }, '', `#${initial}`);
    }
    const onPop = () => {
      const next = sectionFromLocation();
      if (next === sectionRef.current) return;
      if (sectionRef.current === 'log' && draftDirtyRef.current) {
        // Keep the dirty Log editor mounted and restore the section URL until
        // the user explicitly keeps editing or discards the draft.
        if (window.location.hash !== '#log') {
          window.history.pushState({ section: 'log' }, '', '#log');
        }
        if (pendingTransitionRef.current === null) {
          const intent: PendingLogTransition = { kind: 'section', section: next };
          pendingTransitionRef.current = intent;
          setPendingTransition(intent);
        }
        return;
      }
      sectionRef.current = next;
      setSection(next);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  const pushSection = useCallback((next: Section) => {
    sectionRef.current = next;
    setSection(next);
    if (window.location.hash !== `#${next}`) {
      window.history.pushState({ section: next }, '', `#${next}`);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const applyTransition = useCallback(
    (intent: PendingLogTransition) => {
      if (intent.kind === 'log-date') {
        setLogDate(intent.date);
        setLogReturnTo(intent.returnTo);
        pushSection('log');
        return;
      }
      if (intent.section === 'log') {
        const today = localTodayOf(new Date());
        setLogDate(today);
        setLogReturnTo('today');
      }
      pushSection(intent.section);
    },
    [pushSection],
  );

  const requestTransition = useCallback(
    (intent: PendingLogTransition) => {
      if (draftDirtyRef.current) {
        if (pendingTransitionRef.current !== null) return;
        pendingTransitionRef.current = intent;
        setPendingTransition(intent);
        return;
      }
      applyTransition(intent);
    },
    [applyTransition],
  );

  const resolvePendingTransition = useCallback(
    (discard: boolean) => {
      const intent = pendingTransitionRef.current;
      if (intent === null) return;
      pendingTransitionRef.current = null;
      setPendingTransition(null);
      if (!discard) return;
      // WO-06: the transition runs only after the draft discard succeeds.
      const finalizer = draftFinalizerRef.current;
      void (async () => {
        let outcome: DraftDiscardOutcome = { ok: true };
        if (draftDirtyRef.current && finalizer) {
          try {
            outcome = await finalizer();
          } catch {
            outcome = { ok: false, message: 'The unsaved draft could not be discarded. Nothing was changed.' };
          }
        }
        if (!outcome.ok) {
          setDraftActionError(outcome.message ?? 'The unsaved draft could not be discarded. Nothing was changed.');
          return;
        }
        setDraftActionError(null);
        draftDirtyRef.current = false;
        setDraftDirty(false);
        applyTransition(intent);
      })();
    },
    [applyTransition],
  );

  const navigate = useCallback(
    (next: Section) => {
      requestTransition({ kind: 'section', section: next });
    },
    [requestTransition],
  );

  const openLog = useCallback(
    (date: string, returnTo: Section = 'calendar') => {
      const parsed = parseLocalDate(date);
      requestTransition({ kind: 'log-date', date: parsed, returnTo });
    },
    [requestTransition],
  );

  const closeLog = useCallback(() => {
    requestTransition({ kind: 'section', section: logReturnTo });
  }, [logReturnTo, requestTransition]);

  // Theme application.
  useEffect(() => {
    const next = resolveTheme(preferences.theme);
    setResolvedTheme(next);
    document.documentElement.dataset.theme = next;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#221a20' : '#FAF6EF');
  }, [preferences.theme]);

  useEffect(() => {
    if (preferences.theme !== 'system' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setResolvedTheme(getSystemTheme());
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [preferences.theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const updatePreferences = useCallback(
    async (patch: Partial<StoredPreferences>): Promise<boolean> => {
      const repo = repoRef.current;
      if (!repo) return false;
      const next: StoredPreferences = { ...preferences, ...patch };
      const saved = await repo.savePreferences(next);
      if (!saved.ok) {
        setToast(saved.error.message);
        return false;
      }
      setPreferences(saved.value);
      return true;
    },
    [preferences],
  );

  const saveRecord = useCallback(
    async (record: DayRecord, mode: 'create' | 'update'): Promise<StorageResult<DayRecord>> => {
      const repo = repoRef.current;
      if (!repo) {
        return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
      }
      const result = await repo.putRecord(record, mode);
      if (result.ok) {
        setRecords((previous) =>
          sortRecords([...previous.filter((item) => item.date !== result.value.date), result.value]),
        );
      }
      return result;
    },
    [],
  );

  const deleteRecord = useCallback(async (date: string): Promise<StorageResult<boolean>> => {
    const repo = repoRef.current;
    if (!repo) {
      return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
    }
    const result = await repo.deleteRecord(date);
    if (result.ok && result.value) {
      setRecords((previous) => previous.filter((item) => item.date !== date));
    }
    return result;
  }, []);

  const replaceAllRecords = useCallback(async (next: readonly DayRecord[]): Promise<StorageResult<number>> => {
    const repo = repoRef.current;
    if (!repo) {
      return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
    }
    const replaced = await repo.replaceAll(next);
    if (!replaced.ok) return replaced;
    const loaded = await repo.loadAll();
    if (loaded.ok) setRecords(sortRecords(loaded.value));
    return replaced;
  }, []);

  const applyImport = useCallback(async (input: ImportApply): Promise<StorageResult<number>> => {
    const repo = repoRef.current;
    if (!repo) {
      return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
    }
    const applied = await repo.applyImport(input);
    if (!applied.ok) return applied;
    const [loaded, loadedPreferences] = await Promise.all([repo.loadAll(), repo.loadPreferences()]);
    if (loaded.ok) setRecords(sortRecords(loaded.value));
    if (loadedPreferences.ok) setPreferences(loadedPreferences.value);
    return applied;
  }, []);

  const deleteAllData = useCallback(async (): Promise<DeleteOutcome> => {
    const repo = repoRef.current;
    if (!repo) {
      return {
        status: 'failed',
        recordsCleared: false,
        preferencesCleared: false,
        draftsCleared: false,
        databaseDeletion: 'not-attempted',
        error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' },
      };
    }
    // This promise resolves only on a terminal result. A blocked request stays
    // pending, and the subscription above updates the visible state if it
    // later succeeds or fails. Calling again while pending returns the same
    // request from the repository; after failure it starts a safe retry
    // without relying on the connection that the first attempt closed.
    const result = await repo.deleteEverything();
    if (result.databaseDeletion === 'not-attempted') {
      // The store-clearing transaction failed; the connection was not closed.
      return result;
    }

    // Open a fresh connection after successful removal, or reopen the cleared
    // database after a failed removal so the app stays usable. In the failed
    // case the deletion state remains `failed`: reopening does not hide it.
    const reopened = await repo.open();
    if (!reopened.ok) {
      setStorageError(reopened.error);
      setStatus('error');
      return result;
    }
    setQuarantined(repo.getQuarantined());
    void refreshDrafts();
    const today = localTodayOf(new Date());
    setSelectedDateState(today);
    setCalendarMonth(monthOf(today));
    return result;
  }, []);

  const getDraft = useCallback(async (date: string): Promise<StorageResult<{ epoch: string; slot: DraftSlot }>> => {
    const repo = repoRef.current;
    if (!repo) return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
    return repo.getDraft(date);
  }, []);

  const adoptDraft = useCallback(
    async (input: { date: string; epoch: string; expectedRevision: number; sessionId: string }): Promise<StorageResult<DraftMutation>> => {
      const repo = repoRef.current;
      if (!repo) return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
      // WO-06A.2: development/test-only deterministic barrier for a pending
      // draft adoption. Immediate no-op in production builds.
      await waitForTestAdoptBarrier();
      return repo.adoptDraft(input);
    },
    [],
  );

  const putDraft = useCallback(
    async (input: { fence: DraftFence; draft: RecordDraft; base: DraftBaseSnapshot; sessionId: string }): Promise<StorageResult<DraftMutation>> => {
      const repo = repoRef.current;
      if (!repo) return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
      // WO-06A: development/test-only deterministic barrier for a pending
      // autosave write. It is an immediate no-op in production builds.
      await waitForTestDraftWriteBarrier();
      return repo.putDraft(input);
    },
    [],
  );

  const discardDraft = useCallback(async (fence: DraftFence): Promise<StorageResult<{ revision: number }>> => {
    const repo = repoRef.current;
    if (!repo) return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
    const result = await repo.discardDraft(fence);
    if (result.ok) void refreshDrafts();
    return result;
  }, [refreshDrafts]);

  const discardInvalidDraft = useCallback(
    async (input: { date: string; epoch: string; fingerprint: string }): Promise<StorageResult<{ revision: number }>> => {
      const repo = repoRef.current;
      if (!repo) return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
      // WO-06A.1: development/test-only deterministic barrier for a pending
      // invalid-draft discard. Immediate no-op in production builds.
      await waitForTestDiscardInvalidBarrier();
      const result = await repo.discardInvalidDraft(input);
      if (result.ok) void refreshDrafts();
      return result;
    },
    [refreshDrafts],
  );

  const saveRecordAndClearDraft = useCallback(
    async (input: DraftSaveInput): Promise<StorageResult<{ record: DayRecord; draftRevision: number }>> => {
      const repo = repoRef.current;
      if (!repo) return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
      // WO-06A: development/test-only deterministic barrier for the Save busy
      // state. It is an immediate no-op in production builds.
      await waitForTestSaveBarrier();
      const result = await repo.saveRecordAndClearDraft(input);
      if (result.ok) {
        const saved = result.value.record;
        setRecords((previous) => sortRecords([...previous.filter((item) => item.date !== saved.date), saved]));
        void refreshDrafts();
      }
      return result;
    },
    [refreshDrafts],
  );

  const overwriteRecordAndClearDraft = useCallback(
    async (input: DraftOverwriteInput): Promise<StorageResult<{ record: DayRecord; draftRevision: number }>> => {
      const repo = repoRef.current;
      if (!repo) return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
      const result = await repo.overwriteRecordAndClearDraft(input);
      if (result.ok) {
        const saved = result.value.record;
        setRecords((previous) => sortRecords([...previous.filter((item) => item.date !== saved.date), saved]));
        void refreshDrafts();
      }
      return result;
    },
    [refreshDrafts],
  );

  const refreshRecord = useCallback(async (date: string): Promise<StorageResult<DayRecord | null>> => {
    const repo = repoRef.current;
    if (!repo) return { ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'The local journal is not open.' } };
    // WO-06A.1: development/test-only deterministic barrier for a pending
    // authoritative record read. Immediate no-op in production builds.
    await waitForTestRecordReadBarrier();
    const result = await repo.getRecord(date);
    markTestRecordReadComplete();
    if (result.ok) {
      if (result.value === null) {
        setRecords((previous) => previous.filter((item) => item.date !== date));
      } else {
        const fresh = result.value;
        setRecords((previous) => sortRecords([...previous.filter((item) => item.date !== date), fresh]));
      }
    }
    return result;
  }, []);

  const registerDraftFinalizer = useCallback((finalizer: DraftFinalizer | null) => {
    draftFinalizerRef.current = finalizer;
  }, []);

  const finalizeDraftDiscard = useCallback(async (): Promise<DraftDiscardOutcome> => {
    const finalizer = draftFinalizerRef.current;
    if (!finalizer) return { ok: true };
    return finalizer();
  }, []);

  const reportDraftActionError = useCallback((message: string | null) => setDraftActionError(message), []);

  const dismissReminder = useCallback(
    async (key: string) => {
      if (preferences.reminderDismissals.includes(key)) return;
      await updatePreferences({ reminderDismissals: [...preferences.reminderDismissals, key] });
    },
    [preferences.reminderDismissals, updatePreferences],
  );

  const saveAnswer = useCallback(
    async (period: LocalDate, question: QuestionType, answer: InteractionAnswer) => {
      await updatePreferences({
        answers: { ...preferences.answers, [interactionKey(period, question)]: answer },
      });
    },
    [preferences.answers, updatePreferences],
  );

  const noteQuestionPresented = useCallback(
    async (period: LocalDate, question: QuestionType) => {
      const current: InteractionState = {
        answers: preferences.answers,
        presentations: preferences.presentations,
        conflicts: { starts: [], ends: [] },
      };
      const next = markPresentedInState(current, period, question, localTodayOf(new Date()));
      await updatePreferences({ presentations: next.presentations });
    },
    [preferences.answers, preferences.presentations, updatePreferences],
  );

  // Derived state — always recomputed from the stored records (never stored).
  const recoveredStarts = useMemo(
    () =>
      records
        .filter((record) => record.menstrualStart === true && isMenstrual(record))
        .map((record) => parseLocalDate(record.date))
        .filter((start) => detectRecoveredStartConflict(records, start) !== null),
    [records],
  );

  const view = useMemo(
    () => deriveCycleView(records, { today: todayISO, recoveredStarts }),
    [records, todayISO, recoveredStarts],
  );

  const interaction = useMemo<InteractionState>(
    () =>
      withConflicts(
        { answers: preferences.answers, presentations: preferences.presentations, conflicts: { starts: [], ends: [] } },
        { starts: view.conflicts.conflictedStarts, ends: view.conflicts.heldEnds },
      ),
    [preferences.answers, preferences.presentations, view.conflicts.conflictedStarts, view.conflicts.heldEnds],
  );

  const reminders = useMemo(
    () => deriveReminders(records, todayISO, new Set(preferences.reminderDismissals), interaction),
    [records, todayISO, preferences.reminderDismissals, interaction],
  );

  const setSelectedDate = useCallback((date: string) => setSelectedDateState(parseLocalDate(date)), []);

  const dismissToast = useCallback(() => setToast(null), []);
  const updateDraftDirty = useCallback((dirty: boolean) => {
    draftDirtyRef.current = dirty;
    setDraftDirty(dirty);
  }, []);

  const value = useMemo<AppStateValue>(
    () => ({
      status,
      storageError,
      quarantined,
      todayISO,
      records,
      view,
      reminders,
      interaction,
      preferences,
      deletionStatus,
      resolvedTheme,
      section,
      selectedDate,
      calendarMonth,
      logDate,
      logReturnTo,
      toast,
      draftDirty,
      pendingTransition,
      draftEpoch,
      activeDrafts,
      invalidDrafts,
      draftActionError,
      navigate,
      openLog,
      closeLog,
      saveRecord,
      deleteRecord,
      replaceAllRecords,
      applyImport,
      deleteAllData,
      updatePreferences,
      dismissReminder,
      saveAnswer,
      noteQuestionPresented,
      setSelectedDate,
      setCalendarMonth,
      dismissToast,
      setDraftDirty: updateDraftDirty,
      resolvePendingTransition,
      reload: load,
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
      finalizeDraftDiscard,
      reportDraftActionError,
    }),
    [
      status,
      storageError,
      quarantined,
      todayISO,
      records,
      view,
      reminders,
      interaction,
      preferences,
      deletionStatus,
      resolvedTheme,
      section,
      selectedDate,
      calendarMonth,
      logDate,
      logReturnTo,
      toast,
      draftDirty,
      pendingTransition,
      draftEpoch,
      activeDrafts,
      invalidDrafts,
      draftActionError,
      navigate,
      openLog,
      closeLog,
      saveRecord,
      deleteRecord,
      replaceAllRecords,
      applyImport,
      deleteAllData,
      updatePreferences,
      dismissReminder,
      saveAnswer,
      noteQuestionPresented,
      setSelectedDate,
      dismissToast,
      updateDraftDirty,
      resolvePendingTransition,
      load,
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
      finalizeDraftDiscard,
      reportDraftActionError,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
