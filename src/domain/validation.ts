/**
 * Gekkabijin record validation — the single definition of a valid record,
 * applied at every input boundary (UI, import, migration, repository).
 *
 * Work order: WO-02 work package 1 (content and field validation; typed,
 * machine-readable validation errors).
 * Governing rules: `docs/VALIDATION-SPEC.md` §1–§4 and §7; `docs/DOMAIN-MODEL.md`
 * §6 (schema); D-04 (duplicates), D-13 (classification), D-19 (precision),
 * D-20/D-21 (creation-path validations).
 *
 * Principles (§1): rejection is explicit; no silent last-write-wins, discard
 * or repair; a genuine observation is never blocked merely because a
 * relationship is unresolved (validation errors and unresolved relationships
 * are different categories, §6); errors are for people — every rejection
 * names the field, the offending value and what to do about it.
 *
 * The `today` date is always passed explicitly, so validation is a pure,
 * deterministic function of its inputs.
 */

import { type LocalDate, fromInput, parseLocalDate } from './localDate';
import {
  type Result,
  BLEEDING_CLASSIFICATIONS,
  CONTENT_LIMITS,
  ENERGY_LEVELS,
  FLOW_INTENSITIES,
  KNOWN_MOODS,
  KNOWN_SYMPTOMS,
  PAIN_LEVELS,
  type DayRecord,
  type ValidationError,
} from './types';

/** The context every validating entry point requires: the device-local
 *  today, supplied explicitly (never read from the clock inside the domain). */
export interface ValidationContext {
  readonly today: LocalDate;
}

const DAY_FIELDS = new Set([
  'date',
  'bleeding',
  'menstrualStart',
  'menstrualStartApprox',
  'menstrualEnd',
  'menstrualEndApprox',
  'journal',
  'updatedAt',
]);
const BLEEDING_FIELDS = new Set(['flow', 'classification']);
/**
 * Active journal fields. `medicationContext` is NOT an active field (D-18
 * revised by the owner on 2026-12-22: no medication functionality). It is
 * still accepted as a legacy field so records already stored on a device or
 * present in older export files stay valid and are never destroyed, but it
 * is never displayed, editable or used anywhere in the application.
 */
const JOURNAL_FIELDS = new Set([
  'moods',
  'energy',
  'pain',
  'symptoms',
  'customSymptoms',
  'notes',
]);
const LEGACY_JOURNAL_FIELDS = new Set(['medicationContext']);
/** Length limit for the legacy, read-only field (was 300 characters). */
const LEGACY_MEDICATION_CONTEXT_MAX_CHARACTERS = 300;
const ASSERTION_FIELDS = ['menstrualStart', 'menstrualStartApprox', 'menstrualEnd', 'menstrualEndApprox'] as const;

function error(code: ValidationError['code'], message: string, field?: string): Result<never> {
  return { ok: false, error: { code, message, field } };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Structural and content validation of one day record
 * (`docs/VALIDATION-SPEC.md` §2–§3, `docs/DOMAIN-MODEL.md` §6). The record
 * is validated exactly as given: no field is coerced, defaulted, truncated
 * or stripped. On success the same record value is returned (dates were
 * already checked), making this the typed gate into the domain.
 *
 * Checks, in order: record shape and known fields; the date (format, real
 * calendar date, year range, not in the future — the last two relative to
 * the explicitly passed `today`); the bleeding observation (flow and the
 * required three-state classification); the boundary-assertion presence
 * flags (must be `true`) and their precision exclusivity; journal content
 * (enum domains, content limits); the record's serialized size limit.
 */
export function validateDayRecord(record: unknown, context: ValidationContext): Result<DayRecord> {
  if (!isObject(record)) {
    return error('RECORD_TYPE', 'A day record must be an object.');
  }
  for (const key of Object.keys(record)) {
    if (!DAY_FIELDS.has(key)) {
      return error('FIELD_UNKNOWN', `Unknown day-record field "${key}".`, key);
    }
  }

  // Date — the single validating constructor path (VALIDATION-SPEC §2).
  const dateResult = fromInput(record.date, context.today);
  if (!dateResult.ok) {
    return dateResult;
  }

  // Bleeding observation (D-05, D-13).
  if (record.bleeding !== undefined) {
    if (!isObject(record.bleeding)) {
      return error('FIELD_TYPE', '"bleeding" must be an object.', 'bleeding');
    }
    for (const key of Object.keys(record.bleeding)) {
      if (!BLEEDING_FIELDS.has(key)) {
        return error('FIELD_UNKNOWN', `Unknown bleeding field "${key}".`, `bleeding.${key}`);
      }
    }
    const { flow, classification } = record.bleeding;
    if (flow !== undefined && (typeof flow !== 'string' || !FLOW_INTENSITIES.includes(flow as never))) {
      return error('ENUM_INVALID', `"${String(flow)}" is not a valid flow level — expected spotting, light, medium or heavy.`, 'bleeding.flow');
    }
    if (classification === undefined) {
      return error(
        'CLASSIFICATION_MISSING',
        'A bleeding observation requires an explicit classification state (unclassified, menstrual or non-menstrual).',
        'bleeding.classification',
      );
    }
    if (
      typeof classification !== 'string' ||
      !BLEEDING_CLASSIFICATIONS.includes(classification as never)
    ) {
      return error(
        'ENUM_INVALID',
        `"${String(classification)}" is not a valid classification — expected unclassified, menstrual or non-menstrual.`,
        'bleeding.classification',
      );
    }
  }

  // Boundary-assertion presence flags: present must mean `true` (D-19 shape).
  for (const key of ASSERTION_FIELDS) {
    const value = record[key];
    if (value !== undefined && value !== true) {
      return error('FIELD_TYPE', `"${key}" must be true when present.`, key);
    }
  }
  // Precision exclusivity (D-19): exact and approximate of the SAME boundary
  // never coexist on one record. Different boundaries coexist legitimately.
  if (record.menstrualStart === true && record.menstrualStartApprox === true) {
    return error(
      'BOUNDARY_PRECISION_CONFLICT',
      'This day has both an exact and an approximate period-start claim — choose one.',
    );
  }
  if (record.menstrualEnd === true && record.menstrualEndApprox === true) {
    return error(
      'BOUNDARY_PRECISION_CONFLICT',
      'This day has both an exact and an approximate period-end claim — choose one.',
    );
  }

  // Journal content (VALIDATION-SPEC §3 limits; HEALTH-GUIDANCE §3).
  if (record.journal !== undefined) {
    if (!isObject(record.journal)) {
      return error('FIELD_TYPE', '"journal" must be an object.', 'journal');
    }
    for (const key of Object.keys(record.journal)) {
      if (!JOURNAL_FIELDS.has(key) && !LEGACY_JOURNAL_FIELDS.has(key)) {
        return error('FIELD_UNKNOWN', `Unknown journal field "${key}".`, `journal.${key}`);
      }
    }
    const journal = record.journal;
    if (journal.moods !== undefined) {
      if (!Array.isArray(journal.moods)) {
        return error('FIELD_TYPE', '"moods" must be an array.', 'journal.moods');
      }
      for (const mood of journal.moods) {
        if (typeof mood !== 'string' || !KNOWN_MOODS.includes(mood as never)) {
          return error(
            'ENUM_INVALID',
            `"${String(mood)}" is not a known mood. Moods are selections from the known set.`,
            'journal.moods',
          );
        }
      }
    }
    if (journal.symptoms !== undefined) {
      if (!Array.isArray(journal.symptoms)) {
        return error('FIELD_TYPE', '"symptoms" must be an array.', 'journal.symptoms');
      }
      for (const symptom of journal.symptoms) {
        if (typeof symptom !== 'string' || !KNOWN_SYMPTOMS.includes(symptom as never)) {
          return error(
            'ENUM_INVALID',
            `"${String(symptom)}" is not a known symptom. Known symptoms are selections; user additions belong in customSymptoms.`,
            'journal.symptoms',
          );
        }
      }
    }
    if (journal.customSymptoms !== undefined) {
      if (!Array.isArray(journal.customSymptoms)) {
        return error('FIELD_TYPE', '"customSymptoms" must be an array.', 'journal.customSymptoms');
      }
      if (journal.customSymptoms.length > CONTENT_LIMITS.customSymptomsMaxPerDay) {
        return error(
          'CONTENT_LIMIT',
          `At most ${CONTENT_LIMITS.customSymptomsMaxPerDay} custom symptoms per day are supported (got ${journal.customSymptoms.length}).`,
          'journal.customSymptoms',
        );
      }
      for (const name of journal.customSymptoms) {
        if (typeof name !== 'string') {
          return error('FIELD_TYPE', 'A custom symptom name must be a string.', 'journal.customSymptoms');
        }
        if (name.length < CONTENT_LIMITS.customSymptomNameMinCharacters) {
          return error('CONTENT_LIMIT', 'A custom symptom name cannot be empty.', 'journal.customSymptoms');
        }
        if (name.length > CONTENT_LIMITS.customSymptomNameMaxCharacters) {
          return error(
            'CONTENT_LIMIT',
            `A custom symptom name is limited to ${CONTENT_LIMITS.customSymptomNameMaxCharacters} characters (got ${name.length}).`,
            'journal.customSymptoms',
          );
        }
      }
    }
    if (journal.energy !== undefined && (typeof journal.energy !== 'string' || !ENERGY_LEVELS.includes(journal.energy as never))) {
      return error('ENUM_INVALID', `"${String(journal.energy)}" is not a valid energy level — expected low, steady or high.`, 'journal.energy');
    }
    if (journal.pain !== undefined && (typeof journal.pain !== 'number' || !PAIN_LEVELS.includes(journal.pain as never))) {
      return error('ENUM_INVALID', `"${String(journal.pain)}" is not a valid pain level — expected 0, 1, 2 or 3.`, 'journal.pain');
    }
    if (journal.notes !== undefined && typeof journal.notes !== 'string') {
      return error('FIELD_TYPE', '"notes" must be a string.', 'journal.notes');
    }
    if (typeof journal.notes === 'string' && journal.notes.length > CONTENT_LIMITS.notesMaxCharacters) {
      return error(
        'CONTENT_LIMIT',
        `Notes are limited to ${CONTENT_LIMITS.notesMaxCharacters} characters (got ${journal.notes.length}).`,
        'journal.notes',
      );
    }
    // Legacy compatibility only (D-18 revised, 2026-12-22): an existing
    // medicationContext value is validated and preserved unchanged, never
    // truncated, but is not part of the active journal model and is never
    // displayed, edited or used by any calculation.
    const legacyMedication = journal.medicationContext;
    if (legacyMedication !== undefined) {
      if (typeof legacyMedication !== 'string') {
        return error('FIELD_TYPE', '"medicationContext" must be a string when present.', 'journal.medicationContext');
      }
      if (legacyMedication.length > LEGACY_MEDICATION_CONTEXT_MAX_CHARACTERS) {
        return error(
          'CONTENT_LIMIT',
          `"medicationContext" is limited to ${LEGACY_MEDICATION_CONTEXT_MAX_CHARACTERS} characters (got ${legacyMedication.length}).`,
          'journal.medicationContext',
        );
      }
    }
  }

  // `updatedAt`, when present, is an RFC 3339 instant (schema §6); it is
  // never displayed as a calendar day and never parsed for calculations.
  if (record.updatedAt !== undefined) {
    if (typeof record.updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(record.updatedAt)) {
      return error('FIELD_TYPE', '"updatedAt" must be an RFC 3339 UTC instant.', 'updatedAt');
    }
  }

  // A day's record total size (engineering default, §3).
  const serialized = JSON.stringify(record);
  if (serialized.length > CONTENT_LIMITS.recordMaxSerializedCharacters) {
    return error(
      'CONTENT_LIMIT',
      `A day record is limited to ${CONTENT_LIMITS.recordMaxSerializedCharacters} serialized characters (got ${serialized.length}).`,
    );
  }

  return { ok: true, value: record as unknown as DayRecord };
}

/**
 * Store-level create (D-04): the record store is keyed by date. A create
 * targeting an existing date is rejected with `DUPLICATE_DATE` — a
 * validation error, not a question, and never a silent overwrite. Recording
 * more information for a day is an edit of the same record, performed by
 * the caller on the returned store. The candidate is fully validated before
 * the duplicate check.
 */
export function createRecord(
  existing: readonly DayRecord[],
  candidate: unknown,
  context: ValidationContext,
): Result<{ readonly records: readonly DayRecord[] }> {
  const validated = validateDayRecord(candidate, context);
  if (!validated.ok) {
    return validated;
  }
  const date = parseLocalDate(validated.value.date);
  if (existing.some((record) => record.date === date)) {
    return error('DUPLICATE_DATE', `A record for ${date} already exists. Open it to edit it, or choose another date.`);
  }
  return { ok: true, value: { records: [...existing, validated.value] } };
}

/**
 * Recovery-answer validation (`docs/REMINDER-SPEC.md` §3.2,
 * `docs/VALIDATION-SPEC.md` §3, D-20): a recovered start date must be a
 * real calendar date on or before the recording date that triggered the
 * question. A later date is rejected `START_AFTER_OBSERVATION`; a date equal
 * to the recording date resolves, after an explicit user confirmation, to
 * the "started today" path; an earlier date is the recovered-start path.
 */
export function validateRecoveryDate(
  recovered: LocalDate,
  recordingDate: LocalDate,
): Result<'started-today' | 'earlier-date'> {
  if (recovered > recordingDate) {
    return error(
      'START_AFTER_OBSERVATION',
      "The start can't be after the day you recorded the observation.",
    );
  }
  if (recovered === recordingDate) {
    return { ok: true, value: 'started-today' };
  }
  return { ok: true, value: 'earlier-date' };
}

/**
 * Boundary consistency at entry (VALIDATION-SPEC §3): an end assertion must
 * not precede the start it closes. When the user supplies an end for a
 * specific open period (directly or through a resolution prompt), both
 * dates are named in the rejection.
 */
export function validateEndForPeriod(end: LocalDate, periodStart: LocalDate): Result<true> {
  if (end < periodStart) {
    return error('END_BEFORE_START', `The end ${end} is before the start ${periodStart}.`);
  }
  return { ok: true, value: true };
}
