/**
 * Gekkabijin domain types — the schema-version-1 record concepts of
 * `docs/DOMAIN-MODEL.md` §3 and §6, with the enum domains and content limits
 * of `docs/VALIDATION-SPEC.md` §3.
 *
 * Work order: WO-02 work package 1 (date and domain primitives).
 *
 * Purity: this module defines types and constants only. It imports nothing
 * and performs no I/O. Enum sets are the documented domains (the known mood
 * and symptom sets are the accepted baseline content sets of the existing
 * interface; custom symptoms remain the user-defined channel).
 */

/** Machine-readable validation error codes (`docs/VALIDATION-SPEC.md` §7). */
export type ValidationErrorCode =
  | 'RECORD_TYPE'
  | 'FIELD_UNKNOWN'
  | 'FIELD_TYPE'
  | 'CLASSIFICATION_MISSING'
  | 'DATE_FORMAT'
  | 'DATE_CALENDAR'
  | 'DATE_YEAR_RANGE'
  | 'DATE_FUTURE'
  | 'DUPLICATE_DATE'
  | 'END_BEFORE_START'
  | 'START_AFTER_OBSERVATION'
  | 'BOUNDARY_PRECISION_CONFLICT'
  | 'ENUM_INVALID'
  | 'CONTENT_LIMIT'
  /** A question-answer creation path was invoked where its qualifying
   *  precondition does not hold (the question derivation is the gate;
   *  answers never overwrite existing assertions — D-20/D-21). */
  | 'ANSWER_INAPPLICABLE';

/** A typed, actionable validation failure. The code is the contract; the
 *  message is human-readable and names what to fix. */
export interface ValidationError {
  readonly code: ValidationErrorCode;
  readonly message: string;
  readonly field?: string;
}

/** The validating-constructor result shape: never a bare value, never a
 *  silent default (`docs/VALIDATION-SPEC.md` §1–§2). */
export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: ValidationError };

/** Content limits — engineering defaults, adjustable by the owner without a
 *  specification change other than this table (`docs/VALIDATION-SPEC.md` §3). */
export const CONTENT_LIMITS = {
  notesMaxCharacters: 2000,
  customSymptomNameMaxCharacters: 60,
  customSymptomNameMinCharacters: 1,
  customSymptomsMaxPerDay: 12,
  recordMaxSerializedCharacters: 16 * 1024,
} as const;

/** Bleeding flow intensity — an observation fact, never a boundary claim. */
export const FLOW_INTENSITIES = ['spotting', 'light', 'medium', 'heavy'] as const;
export type FlowIntensity = (typeof FLOW_INTENSITIES)[number];

/**
 * The explicit three-state bleeding classification (D-13). `unclassified`
 * (no classification made) is the default state and is distinct from an
 * explicit `non-menstrual` classification. Never coerced, never inferred.
 */
export const BLEEDING_CLASSIFICATIONS = ['unclassified', 'menstrual', 'non-menstrual'] as const;
export type BleedingClassification = (typeof BLEEDING_CLASSIFICATIONS)[number];

/** Known mood set (accepted baseline content; selections only). */
export const KNOWN_MOODS = [
  'calm',
  'happy',
  'focused',
  'quiet',
  'sensitive',
  'low',
  'anxious',
  'irritable',
  'hopeful',
  'relieved',
  'tired',
] as const;
export type Mood = (typeof KNOWN_MOODS)[number];

/** Known symptom set (accepted baseline content; user additions go to
 *  `customSymptoms`). */
export const KNOWN_SYMPTOMS = [
  'cramps',
  'headache',
  'bloating',
  'fatigue',
  'backache',
  'breast tenderness',
  'acne',
  'nausea',
  'sleep changes',
  'appetite changes',
] as const;
export type Symptom = (typeof KNOWN_SYMPTOMS)[number];

/** Energy level domain. */
export const ENERGY_LEVELS = ['low', 'steady', 'high'] as const;
export type EnergyLevel = (typeof ENERGY_LEVELS)[number];

/** Pain level domain. */
export const PAIN_LEVELS = [0, 1, 2, 3] as const;
export type PainLevel = (typeof PAIN_LEVELS)[number];

/** A dated bleeding observation (D-05: an observation, not a classification
 *  and not a period). The classification is required whenever bleeding
 *  exists and is never inferred. */
export interface BleedingObservation {
  readonly flow?: FlowIntensity;
  readonly classification: BleedingClassification;
}

/**
 * Daily journal content — facts tied to a date, independent of the bleeding
 * model (`docs/DOMAIN-MODEL.md` §3.5). No field is mandatory merely to save
 * a day. Medication context is not part of the active journal model (D-18
 * revised by the owner on 2026-12-22); a legacy `medicationContext` value in
 * old stored records or export files is accepted by validation, kept
 * untouched and never displayed or used.
 */
export interface JournalContent {
  readonly moods?: readonly Mood[];
  readonly energy?: EnergyLevel;
  readonly pain?: PainLevel;
  readonly symptoms?: readonly Symptom[];
  readonly customSymptoms?: readonly string[];
  readonly notes?: string;
}

/**
 * The day record — the only stored personal-record kind (schema version 1,
 * `docs/DOMAIN-MODEL.md` §6). One record per date (D-04). Boundary
 * assertion flags are presence flags: present means `true`, absent means no
 * assertion. Exact and approximate assertions of the same boundary are
 * mutually exclusive (`BOUNDARY_PRECISION_CONFLICT`, D-19).
 *
 * `date` is the local calendar date `YYYY-MM-DD` and the store key; it is
 * validated by the single validating constructor before any record enters
 * the domain (`src/domain/localDate.ts`). `updatedAt` is an RFC 3339 UTC
 * instant used for ordering and multi-tab last-write resolution; it is
 * never displayed as a calendar day. It is optional here because the
 * validated example record sets of the accepted specifications (and their
 * checker) omit it; the persistence stage stamps it on every write.
 */
export interface DayRecord {
  readonly date: string;
  readonly bleeding?: BleedingObservation;
  /** Explicit EXACT start assertion (D-20 paths). */
  readonly menstrualStart?: true;
  /** Explicit APPROXIMATE start assertion (D-19): retained, displayed, never
   *  a calculation input. */
  readonly menstrualStartApprox?: true;
  /** Explicit EXACT end assertion (D-21 paths). Never a cycle-start input (D-15). */
  readonly menstrualEnd?: true;
  /** Explicit APPROXIMATE end assertion (D-19): retained, displayed, never
   *  completes a period. */
  readonly menstrualEndApprox?: true;
  readonly journal?: JournalContent;
  readonly updatedAt?: string;
}

/** The provenance kinds a rendered value may carry (§6 of the architecture
 *  baseline): recorded facts, derived values and modelled estimates are
 *  never interchangeable. */
export type ProvenanceKind = 'recorded' | 'derived' | 'estimate';
