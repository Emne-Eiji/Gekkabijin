/**
 * Gekkabijin — derived calendar day states (Stage D, WO-03).
 *
 * One primary marker per day, derived from the records and the cycle view.
 * Requirement: D-17 (`docs/VISUAL-STATES.md`). The shape and short label
 * wording is provisional until the owner approves O-06; every state carries
 * an accessible text label and a legend entry, and colour is never the only
 * distinction.
 */

import type { CycleView, DayRecord, LocalDate } from '../domain';
import { addDays } from '../domain';

function containsDate(dates: readonly LocalDate[], date: string): boolean {
  return (dates as readonly string[]).includes(date);
}
import { getEstimateDates, getJournalDates } from './selectors';

export type DayMarker =
  | 'completed-period'
  | 'open-period'
  | 'incomplete-menstrual'
  | 'unclassified-bleeding'
  | 'non-menstrual-bleeding';

export interface MarkerInfo {
  readonly label: string;
  readonly className: string;
  readonly legend: string;
}

/** Provisional marker treatment (O-06 is still open). */
export const MARKERS: Record<DayMarker, MarkerInfo> = {
  'completed-period': {
    label: 'Completed period day',
    className: 'marker--recorded',
    legend: 'Completed period',
  },
  'open-period': {
    label: 'Open period day',
    className: 'marker--open',
    legend: 'Open period',
  },
  'incomplete-menstrual': {
    label: 'Menstrual observation without both boundaries',
    className: 'marker--incomplete',
    legend: 'Incomplete menstrual observation',
  },
  'unclassified-bleeding': {
    label: 'Unclassified bleeding',
    className: 'marker--unclassified',
    legend: 'Unclassified bleeding',
  },
  'non-menstrual-bleeding': {
    label: 'Non-menstrual bleeding',
    className: 'marker--non-menstrual',
    legend: 'Non-menstrual bleeding',
  },
};

export interface DayState {
  readonly marker: DayMarker | null;
  readonly approximateStart: boolean;
  readonly approximateEnd: boolean;
  readonly journal: boolean;
  readonly estimate: boolean;
  readonly conflict: boolean;
  readonly pendingAssertion: boolean;
  readonly conflictedAssertion: boolean;
}

export function buildDayStates(records: readonly DayRecord[], view: CycleView): Map<string, DayState> {
  const states = new Map<string, DayState>();
  const journalDates = getJournalDates(records);
  const estimateDates = getEstimateDates(view);
  const forDate = (date: string): DayState => {
    const existing = states.get(date);
    if (existing) return existing;
    const fresh: DayState = {
      marker: null,
      approximateStart: false,
      approximateEnd: false,
      journal: journalDates.has(date),
      estimate: estimateDates.has(date),
      conflict: containsDate(view.conflicts.conflictedStarts, date),
      pendingAssertion: containsDate(view.pendingBoundaryAssertions, date),
      conflictedAssertion: containsDate(view.conflictedBoundaryAssertions, date),
    };
    states.set(date, fresh);
    return fresh;
  };

  // Menstrual days first, from the derived lifecycle observations.
  for (const observation of view.lifecycle) {
    const marker: DayMarker =
      observation.state === 'completed'
        ? 'completed-period'
        : observation.state === 'start-only'
          ? 'open-period'
          : 'incomplete-menstrual';
    for (let date = observation.episodeStart; date <= observation.episodeEnd; date = addDays(date, 1)) {
      const state = forDate(date);
      states.set(date, { ...state, marker });
    }
  }

  // Explicit bleeding classification for every record (menstrual days not in
  // an episode cannot occur; non-menstrual and unclassified are recorded
  // facts and are shown as such).
  for (const record of records) {
    const state = forDate(record.date);
    const marker = state.marker;
    let nextMarker = marker;
    if (marker === null) {
      if (record.bleeding?.classification === 'non-menstrual') nextMarker = 'non-menstrual-bleeding';
      else if (record.bleeding?.classification === 'unclassified') nextMarker = 'unclassified-bleeding';
      else if (record.bleeding?.classification === 'menstrual') nextMarker = 'incomplete-menstrual';
    }
    const approximateStart = record.menstrualStartApprox === true;
    const approximateEnd = record.menstrualEndApprox === true;
    states.set(record.date, {
      ...state,
      marker: nextMarker,
      approximateStart,
      approximateEnd,
      journal: state.journal || hasJournalContent(record),
    });
  }

  // Estimate dates may fall on days without a record.
  for (const date of estimateDates) {
    forDate(date);
  }

  return states;
}

function hasJournalContent(record: DayRecord): boolean {
  const journal = record.journal;
  if (!journal) return false;
  return (
    (journal.moods?.length ?? 0) > 0 ||
    journal.energy !== undefined ||
    journal.pain !== undefined ||
    (journal.symptoms?.length ?? 0) > 0 ||
    (journal.customSymptoms?.length ?? 0) > 0 ||
    (journal.notes?.trim().length ?? 0) > 0 ||
    (journal.medicationContext?.trim().length ?? 0) > 0
  );
}
