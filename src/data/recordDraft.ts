/**
 * Gekkabijin — the record draft bridge (Stage D, WO-03).
 *
 * Converts between the **editor's** working shape (`RecordDraft`) and the
 * **stored** shape (`DayRecord`). Two rules govern every conversion:
 *
 *  - nothing is inferred. A missing field stays missing; a classification is
 *    never derived from a flow or a boundary assertion (D-13, D-14).
 *  - nothing is repaired. The draft becomes a candidate record that the
 *    domain's `validateDayRecord` then judges; a candidate is never
 *    corrected on the way in.
 *
 * The exact/approximate pair of a boundary is mutually exclusive
 * (`docs/VALIDATION-SPEC.md` §3, D-19): the editor clears one when the
 * other is set, and this module never emits both.
 */

import {
  type BleedingClassification,
  type DayRecord,
  type EnergyLevel,
  type FlowIntensity,
  type Mood,
  type PainLevel,
  type Symptom,
} from '../domain';
import type { RecordDraft } from './types';

/** The candidate record shape handed to `validateDayRecord`. */
export type RecordCandidate = Record<string, unknown>;

/** An empty draft for a date with no record yet. */
export function blankDraft(date: string): RecordDraft {
  return {
    date,
    hasBleeding: false,
    classification: 'unclassified',
    startExact: false,
    startApproximate: false,
    endExact: false,
    endApproximate: false,
    moods: [],
    symptoms: [],
    customSymptoms: [],
    notes: '',
  };
}

/** The editor's draft for a stored record (or an empty draft when there is none). */
export function draftFromRecord(record: DayRecord | undefined, date: string): RecordDraft {
  if (!record) return blankDraft(date);
  const journal = record.journal ?? {};
  return {
    date: record.date,
    hasBleeding: record.bleeding !== undefined,
    classification: record.bleeding?.classification ?? 'unclassified',
    flow: record.bleeding?.flow,
    startExact: record.menstrualStart === true,
    startApproximate: record.menstrualStartApprox === true,
    endExact: record.menstrualEnd === true,
    endApproximate: record.menstrualEndApprox === true,
    moods: journal.moods ?? [],
    energy: journal.energy,
    pain: journal.pain,
    symptoms: journal.symptoms ?? [],
    customSymptoms: journal.customSymptoms ?? [],
    notes: journal.notes ?? '',
  };
}

/** Does the draft carry anything worth storing? */
export function draftHasContent(draft: RecordDraft): boolean {
  return (
    draft.hasBleeding ||
    draft.startExact ||
    draft.startApproximate ||
    draft.endExact ||
    draft.endApproximate ||
    draft.moods.length > 0 ||
    draft.energy !== undefined ||
    draft.pain !== undefined ||
    draft.symptoms.length > 0 ||
    draft.customSymptoms.length > 0 ||
    draft.notes.trim().length > 0
  );
}

/**
 * The candidate record for a draft.
 *
 * Empty optional fields are omitted rather than written as empty values, so
 * a saved record never carries a meaningless `''` or an empty array. The
 * result is still only a *candidate*: it must pass `validateDayRecord`
 * before it can be written.
 */
export function recordFromDraft(draft: RecordDraft): RecordCandidate {
  const candidate: RecordCandidate = { date: draft.date };

  if (draft.hasBleeding) {
    const bleeding: { classification: BleedingClassification; flow?: FlowIntensity } = {
      classification: draft.classification,
    };
    if (draft.flow !== undefined) bleeding.flow = draft.flow;
    candidate.bleeding = bleeding;
  }

  if (draft.startExact) candidate.menstrualStart = true;
  else if (draft.startApproximate) candidate.menstrualStartApprox = true;

  if (draft.endExact) candidate.menstrualEnd = true;
  else if (draft.endApproximate) candidate.menstrualEndApprox = true;

  const journal: {
    moods?: readonly Mood[];
    energy?: EnergyLevel;
    pain?: PainLevel;
    symptoms?: readonly Symptom[];
    customSymptoms?: readonly string[];
    notes?: string;
  } = {};
  if (draft.moods.length > 0) journal.moods = draft.moods;
  if (draft.energy !== undefined) journal.energy = draft.energy;
  if (draft.pain !== undefined) journal.pain = draft.pain;
  if (draft.symptoms.length > 0) journal.symptoms = draft.symptoms;
  if (draft.customSymptoms.length > 0) journal.customSymptoms = draft.customSymptoms;
  if (draft.notes.trim().length > 0) journal.notes = draft.notes;
  if (Object.keys(journal).length > 0) candidate.journal = journal;

  return candidate;
}

/**
 * Toggle a boundary assertion.
 *
 * Setting an exact assertion clears the approximate one and vice versa —
 * the D-19 mutual exclusion is a data-shape rule, so it is enforced at the
 * point of change rather than left to a later validation failure.
 */
export function toggleBoundary(
  draft: RecordDraft,
  boundary: 'start' | 'end',
  kind: 'exact' | 'approximate',
  on: boolean,
): RecordDraft {
  if (boundary === 'start') {
    return {
      ...draft,
      startExact: on ? true : kind === 'exact' ? false : draft.startExact,
      startApproximate:
        on ? false : kind === 'approximate' ? false : draft.startApproximate,
    };
  }
  return {
    ...draft,
    endExact: on ? true : kind === 'exact' ? false : draft.endExact,
    endApproximate: on ? false : kind === 'approximate' ? false : draft.endApproximate,
  };
}

/**
 * Compare the meaningful draft content regardless of object key order or
 * selection order, so reverting to the saved values is genuinely clean.
 * Shared by the editor, the session controller and the repository (WO-06).
 */
export function canonicalDraftSignature(draft: RecordDraft): string {
  const entries = Object.entries(draft)
    .filter(([, value]) => value !== undefined)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => [key, Array.isArray(value) ? [...value].sort() : value]);
  return JSON.stringify(entries);
}

/**
 * The content signature of a saved record: its draft projection, ignoring
 * `updatedAt` and selection order. No timestamp takes part in any comparison
 * (WO-06D R1 §7.6).
 */
export function savedRecordSignature(record: DayRecord): string {
  return canonicalDraftSignature(draftFromRecord(record, record.date));
}

/** Typed helpers used by the editor controls. */
export type { BleedingClassification, EnergyLevel, FlowIntensity, Mood, PainLevel, Symptom };
