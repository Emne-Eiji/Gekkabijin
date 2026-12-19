import type {
  CycleRecord,
  DailyEntry,
  InsightSummary,
  NextPeriodEstimate,
  Preferences,
} from './types';
import type { RecentActivityItem } from './legacyDemo';
import { addDays, diffDays, formatShortDate } from '../lib/dateUtils';

/**
 * DEMO SELECTORS ONLY.
 * These are intentionally simple, transparent mock calculations for the UI
 * skeleton. They are NOT the production cycle engine. GLM 5.4 should replace
 * this module with tested local cycle calculations backed by IndexedDB.
 */

export function getRecordedPeriodDates(entries: Record<string, DailyEntry>): Set<string> {
  return new Set(
    Object.values(entries)
      .filter((e) => e.periodState !== 'none')
      .map((e) => e.date),
  );
}

export function getJournalDates(entries: Record<string, DailyEntry>): Set<string> {
  return new Set(
    Object.values(entries)
      .filter(
        (e) =>
          e.notes.trim().length > 0 ||
          e.moods.length > 0 ||
          e.symptoms.length > 0 ||
          e.customSymptoms.length > 0 ||
          e.periodState !== 'none',
      )
      .map((e) => e.date),
  );
}

export function getCompletedCycles(cycles: CycleRecord[]): CycleRecord[] {
  return cycles.filter((c) => c.lengthDays !== null);
}

export function getAverageCycleLength(cycles: CycleRecord[]): number | null {
  const completed = getCompletedCycles(cycles);
  if (completed.length === 0) return null;
  const sum = completed.reduce((acc, c) => acc + (c.lengthDays ?? 0), 0);
  return Math.round((sum / completed.length) * 10) / 10;
}

export function getAveragePeriodDuration(cycles: CycleRecord[]): number | null {
  if (cycles.length === 0) return null;
  const sum = cycles.reduce((acc, c) => acc + c.periodDurationDays, 0);
  return Math.round((sum / cycles.length) * 10) / 10;
}

export function getCycleRange(cycles: CycleRecord[]): { min: number; max: number } | null {
  const completed = getCompletedCycles(cycles);
  if (completed.length === 0) return null;
  const lengths = completed.map((c) => c.lengthDays as number);
  return { min: Math.min(...lengths), max: Math.max(...lengths) };
}

export function getCurrentCycle(cycles: CycleRecord[], todayISO: string): CycleRecord | null {
  const sorted = [...cycles].sort((a, b) => a.startDate.localeCompare(b.startDate));
  let current: CycleRecord | null = null;
  for (const cycle of sorted) {
    if (cycle.startDate <= todayISO) current = cycle;
  }
  return current;
}

export function getCycleDay(cycles: CycleRecord[], todayISO: string): number | null {
  const current = getCurrentCycle(cycles, todayISO);
  if (!current) return null;
  return diffDays(current.startDate, todayISO) + 1;
}

export function getNextPeriodEstimate(
  cycles: CycleRecord[],
  preferences: Preferences,
): NextPeriodEstimate | null {
  if (!preferences.showPredictions) return null;
  const completed = getCompletedCycles(cycles);
  if (completed.length < 2) return null;

  const current = cycles.find((c) => c.lengthDays === null);
  const anchor = current?.startDate ?? completed[completed.length - 1].startDate;
  const avgCycle = getAverageCycleLength(cycles) ?? preferences.typicalCycleLength;
  const avgPeriod = getAveragePeriodDuration(cycles) ?? preferences.typicalPeriodLength;

  const startDate = addDays(anchor, Math.round(avgCycle));
  const endDate = addDays(startDate, Math.max(1, Math.round(avgPeriod)) - 1);

  return {
    startDate,
    endDate,
    basedOnCycles: completed.length,
    isEstimate: true,
  };
}

export function getPredictedPeriodDates(
  cycles: CycleRecord[],
  preferences: Preferences,
): Set<string> {
  const estimate = getNextPeriodEstimate(cycles, preferences);
  if (!estimate) return new Set();
  const dates = new Set<string>();
  let cursor = estimate.startDate;
  while (cursor <= estimate.endDate) {
    dates.add(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

export function getRecentActivity(
  entries: Record<string, DailyEntry>,
  limit = 4,
): RecentActivityItem[] {
  return Object.values(entries)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map((e) => {
      if (e.periodState === 'start') {
        return { date: e.date, title: 'Period started', detail: e.flow ? `${capitalize(e.flow)} flow` : 'Recorded', kind: 'period' as const };
      }
      if (e.periodState === 'end') {
        return { date: e.date, title: 'Period ended', detail: e.flow ? `${capitalize(e.flow)} flow` : 'Recorded', kind: 'period' as const };
      }
      if (e.periodState === 'ongoing') {
        return { date: e.date, title: 'Period day recorded', detail: e.flow ? `${capitalize(e.flow)} flow` : 'Recorded', kind: 'period' as const };
      }
      if (e.symptoms.length > 0 || e.customSymptoms.length > 0) {
        const all = [...e.symptoms, ...e.customSymptoms];
        return { date: e.date, title: 'Symptoms recorded', detail: all.slice(0, 3).join(', '), kind: 'symptom' as const };
      }
      if (e.moods.length > 0) {
        return { date: e.date, title: 'Mood recorded', detail: e.moods.join(', '), kind: 'mood' as const };
      }
      return { date: e.date, title: 'Journal note', detail: e.notes || 'Entry saved', kind: 'note' as const };
    });
}

export function getInsightSummary(
  cycles: CycleRecord[],
  entries: Record<string, DailyEntry>,
): InsightSummary {
  const symptomMap = new Map<string, number>();
  for (const e of Object.values(entries)) {
    for (const s of [...e.symptoms, ...e.customSymptoms]) {
      symptomMap.set(s, (symptomMap.get(s) ?? 0) + 1);
    }
  }
  const symptomCounts = Array.from(symptomMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return {
    averageCycleLength: getAverageCycleLength(cycles),
    averagePeriodDuration: getAveragePeriodDuration(cycles),
    cycleRange: getCycleRange(cycles),
    completedCycles: getCompletedCycles(cycles).length,
    symptomCounts,
  };
}

export function describeEstimate(estimate: NextPeriodEstimate): string {
  return `Estimated ${formatShortDate(estimate.startDate)}–${formatShortDate(parseEnd(estimate.endDate))}, based on ${estimate.basedOnCycles} recorded cycles. Estimates are not certain.`;
}

function parseEnd(iso: string): string {
  return iso;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function hasSufficientHistory(cycles: CycleRecord[]): boolean {
  return getCompletedCycles(cycles).length >= 2;
}
