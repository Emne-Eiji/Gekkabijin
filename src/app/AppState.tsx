import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { DailyEntry, Preferences, Section, ThemePreference } from '../data/types';
import { DEMO_TODAY, demoCycles, demoEntries, demoPreferences } from '../data/mockData';

interface CalendarMonth {
  year: number;
  monthIndex: number;
}

interface AppStateValue {
  section: Section;
  todayISO: string;
  entries: Record<string, DailyEntry>;
  cycles: typeof demoCycles;
  preferences: Preferences;
  resolvedTheme: 'light' | 'dark';
  selectedDate: string;
  calendarMonth: CalendarMonth;
  logDate: string;
  logReturnTo: Section;
  toast: string | null;
  isLoading: boolean;
  navigate: (section: Section) => void;
  openLog: (date: string, returnTo?: Section) => void;
  closeLog: () => void;
  saveEntry: (entry: DailyEntry) => void;
  resetDemoData: (mode: 'empty' | 'example') => void;
  updatePreferences: (patch: Partial<Preferences>) => void;
  setSelectedDate: (date: string) => void;
  setCalendarMonth: (month: CalendarMonth) => void;
  dismissToast: () => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  return preference === 'system' ? getSystemTheme() : preference;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [section, setSection] = useState<Section>('today');
  const [entries, setEntries] = useState<Record<string, DailyEntry>>(demoEntries);
  const [cycles, setCycles] = useState<typeof demoCycles>(demoCycles);
  const [preferences, setPreferences] = useState<Preferences>(demoPreferences);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
    resolveTheme(demoPreferences.theme),
  );
  const [selectedDate, setSelectedDate] = useState<string>(DEMO_TODAY);
  const [calendarMonth, setCalendarMonth] = useState<CalendarMonth>({ year: 2026, monthIndex: 10 });
  const [logDate, setLogDate] = useState<string>(DEMO_TODAY);
  const [logReturnTo, setLogReturnTo] = useState<Section>('today');
  const [toast, setToast] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Brief skeleton-loading demonstration only. No network or storage is used.
  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 350);
    return () => window.clearTimeout(timer);
  }, []);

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
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const navigate = useCallback((next: Section) => {
    setSection(next);
    if (next === 'log') {
      setLogDate(DEMO_TODAY);
      setLogReturnTo('today');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openLog = useCallback((date: string, returnTo: Section = 'calendar') => {
    setLogDate(date);
    setLogReturnTo(returnTo);
    setSection('log');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const closeLog = useCallback(() => {
    setSection(logReturnTo);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [logReturnTo]);

  const saveEntry = useCallback((entry: DailyEntry) => {
    setEntries((prev) => ({ ...prev, [entry.date]: entry }));
    setToast('Saved to temporary demo state. Not stored on this device.');
  }, []);

  const resetDemoData = useCallback((mode: 'empty' | 'example') => {
    if (mode === 'empty') {
      setEntries({});
      setCycles([]);
      setToast('Fictional demo data cleared from memory only.');
    } else {
      setEntries(demoEntries);
      setCycles(demoCycles);
      setToast('Fictional example data restored.');
    }
  }, []);

  const updatePreferences = useCallback((patch: Partial<Preferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const value = useMemo<AppStateValue>(
    () => ({
      section,
      todayISO: DEMO_TODAY,
      entries,
      cycles,
      preferences,
      resolvedTheme,
      selectedDate,
      calendarMonth,
      logDate,
      logReturnTo,
      toast,
      isLoading,
      navigate,
      openLog,
      closeLog,
      saveEntry,
      resetDemoData,
      updatePreferences,
      setSelectedDate,
      setCalendarMonth,
      dismissToast,
    }),
    [
      section,
      entries,
      cycles,
      preferences,
      resolvedTheme,
      selectedDate,
      calendarMonth,
      logDate,
      logReturnTo,
      toast,
      isLoading,
      navigate,
      openLog,
      closeLog,
      saveEntry,
      resetDemoData,
      updatePreferences,
      dismissToast,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
