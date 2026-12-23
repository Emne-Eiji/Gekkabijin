/**
 * Gekkabijin — the production selectors (Stage D, WO-03).
 *
 * These replace `src/data/mockSelectors.ts`, the demo calculations that
 * the baseline used. Every value here is **derived** from the user's own
 * records through the domain engine — none of it is stored, and none of it
 * is a medical statement.
 *
 * Rules honoured:
 *  - a recorded day is only a *period* day when the user classified it as
 *    menstrual (D-05, D-13); bleeding that was never classified is never
 *    drawn as a period;
 *  - an estimate is labelled as an estimate and an expired window is not
 *    shown at all (`docs/CALCULATION-SPEC.md` §5);
 *  - no selector invents a typical cycle length (D-03 removed that
 *    preference) — the ring and the statistics use the user's own intervals.
 */

import {
  addDays,
  type CycleView,
  type DayRecord,
  type LocalDate,
} from '../domain';
import type { RecentActivityItem } from './types';

/** Every calendar date the user classified as menstrual. */
export function getMenstrualDates(records: readonly DayRecord[]): Set<string> {
  const dates = new Set<string>();
  for (const record of records) {
    if (record.bleeding?.classification === 'menstrual') dates.add(record.date);
  }
  return dates;
}

/** Every calendar date that carries journal content. */
export function getJournalDates(records: readonly DayRecord[]): Set<string> {
  const dates = new Set<string>();
  for (const record of records) {
    const journal = record.journal;
    if (!journal) continue;
    const hasContent =
      (journal.moods?.length ?? 0) > 0 ||
      journal.energy !== undefined ||
      journal.pain !== undefined ||
      (journal.symptoms?.length ?? 0) > 0 ||
      (journal.customSymptoms?.length ?? 0) > 0 ||
      (journal.notes?.trim().length ?? 0) > 0;
    if (hasContent) dates.add(record.date);
  }
  return dates;
}

/**
 * The dates of the estimate window, or an empty set when there is no
 * estimate or when the window has already passed (an expired window is not
 * shown).
 */
export function getEstimateDates(view: CycleView): Set<string> {
  const dates = new Set<string>();
  if (view.estimate.status !== 'estimate') return dates;
  if (view.windowStatus === null || view.windowStatus === 'expired') return dates;
  let cursor: LocalDate = view.estimate.windowStart;
  while (cursor <= view.estimate.windowEnd) {
    dates.add(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

/** Descriptive statistics of the recorded start-to-start intervals. */
export interface IntervalSummary {
  readonly count: number;
  readonly meanDays: number | null;
  readonly minDays: number | null;
  readonly maxDays: number | null;
}

/** The summary of the user's own recorded intervals — never a default length. */
export function getIntervalSummary(view: CycleView): IntervalSummary {
  const intervals = view.intervals;
  if (intervals.length === 0) {
    return { count: 0, meanDays: null, minDays: null, maxDays: null };
  }
  const sum = intervals.reduce((acc, value) => acc + value, 0);
  return {
    count: intervals.length,
    meanDays: Math.round((sum / intervals.length) * 10) / 10,
    minDays: Math.min(...intervals),
    maxDays: Math.max(...intervals),
  };
}

/** Is there enough recorded history for the Insights screen to say anything? */
export function hasSufficientHistory(view: CycleView): boolean {
  return view.intervals.length > 0 || view.durationStatistics.status === 'available';
}

/** The recorded symptom counts, most frequent first. */
export function getSymptomCounts(records: readonly DayRecord[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const record of records) {
    const journal = record.journal;
    if (!journal) continue;
    for (const symptom of journal.symptoms ?? []) {
      counts.set(symptom, (counts.get(symptom) ?? 0) + 1);
    }
    for (const symptom of journal.customSymptoms ?? []) {
      counts.set(symptom, (counts.get(symptom) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * The recent-activity list.
 *
 * The wording follows what was actually recorded: a day is only called a
 * period day when it carries a menstrual classification, and a day whose
 * bleeding was never classified is described as unclassified bleeding —
 * never as a period (D-05, D-13).
 */
export function getRecentActivity(records: readonly DayRecord[], limit = 4): RecentActivityItem[] {
  return [...records]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit)
    .map((record) => describeRecord(record))
    .filter((item): item is RecentActivityItem => item !== null);
}

function describeRecord(record: DayRecord): RecentActivityItem | null {
  const classification = record.bleeding?.classification;
  const flow = record.bleeding?.flow;
  const flowText = flow ? `${capitalize(flow)} flow` : 'Recorded';

  if (classification === 'menstrual') {
    if (record.menstrualStart === true) {
      return { date: record.date as LocalDate, title: 'Period started', detail: flowText, kind: 'period' };
    }
    if (record.menstrualEnd === true) {
      return { date: record.date as LocalDate, title: 'Period ended', detail: flowText, kind: 'period' };
    }
    return { date: record.date as LocalDate, title: 'Period day recorded', detail: flowText, kind: 'period' };
  }

  if (classification === 'non-menstrual') {
    return {
      date: record.date as LocalDate,
      title: 'Bleeding recorded',
      detail: 'Not classified as menstrual',
      kind: 'symptom',
    };
  }

  if (record.bleeding !== undefined) {
    return {
      date: record.date as LocalDate,
      title: 'Bleeding recorded',
      detail: 'Not yet classified',
      kind: 'symptom',
    };
  }

  if (record.menstrualStart === true || record.menstrualStartApprox === true) {
    return {
      date: record.date as LocalDate,
      title: 'Period start marked',
      detail: record.menstrualStartApprox === true ? 'Approximate date' : 'Exact date',
      kind: 'boundary',
    };
  }

  if (record.menstrualEnd === true || record.menstrualEndApprox === true) {
    return {
      date: record.date as LocalDate,
      title: 'Period end marked',
      detail: record.menstrualEndApprox === true ? 'Approximate date' : 'Exact date',
      kind: 'boundary',
    };
  }

  const journal = record.journal;
  if (!journal) return null;

  // Built-in symptom names are application labels and display title-cased;
  // user-entered custom symptom names keep the exact case the user typed.
  const symptoms = [
    ...(journal.symptoms ?? []).map((symptom) => capitalizeWords(symptom)),
    ...(journal.customSymptoms ?? []),
  ];
  if (symptoms.length > 0) {
    return {
      date: record.date as LocalDate,
      title: 'Symptoms recorded',
      detail: symptoms.slice(0, 3).join(', '),
      kind: 'symptom',
    };
  }
  if ((journal.moods?.length ?? 0) > 0) {
    return {
      date: record.date as LocalDate,
      title: 'Mood recorded',
      detail: (journal.moods ?? []).join(', '),
      kind: 'mood',
    };
  }
  if ((journal.notes?.trim().length ?? 0) > 0) {
    return {
      date: record.date as LocalDate,
      title: 'Journal note',
      detail: journal.notes ?? 'Entry saved',
      kind: 'note',
    };
  }
  return null;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function capitalizeWords(value: string): string {
  return value.replace(/(^|\s)(\S)/g, (_match, space: string, letter: string) => `${space}${letter.toUpperCase()}`);
}
