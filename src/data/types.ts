/**
 * Gekkabijin — the production UI types (Stage D, WO-03).
 *
 * These replace the demo-era types of the previous `src/data/types.ts`.
 * The demo `DailyEntry` and `CycleRecord` shapes are gone: a day record is
 * now the domain's `DayRecord` (`docs/DOMAIN-MODEL.md` §6), and cycles are
 * projections derived from records — never a second source of truth
 * (`docs/ARCHITECTURE.md` §5, rule 4).
 *
 * `RecordDraft` is the **editor's** working shape: what the Log screen
 * holds while the user is typing. It is a presentation concern and is never
 * stored; `src/data/recordDraft.ts` converts it to and from a `DayRecord`.
 */

import type {
  BleedingClassification,
  EnergyLevel,
  FlowIntensity,
  LocalDate,
  Mood,
  PainLevel,
  Symptom,
} from '../domain';
import type { ThemePreference } from '../storage/contract';

export type { ThemePreference };

// Temporary demo compatibility shim (WP0). Removed with the demo path in WP3.
export type {
  CycleRecord,
  DailyEntry,
  EnergyLevel,
  FlowIntensity,
  InsightSummary,
  NextPeriodEstimate,
  PainLevel,
  PeriodState,
  Preferences,
} from './legacyDemo';

/** The five sections of the application (D-07 — the only thing a URL carries). */
export type Section = 'today' | 'calendar' | 'log' | 'insights' | 'settings';

/** The month a calendar screen is showing. */
export interface CalendarMonth {
  readonly year: number;
  readonly monthIndex: number;
}

/**
 * The editor's working shape for one day.
 *
 * The four boundary flags are the D-19 precision pair for each boundary:
 * `startExact` and `startApproximate` are mutually exclusive, and so are
 * `endExact` and `endApproximate`. An approximate assertion is retained
 * and displayed but never enters the arithmetic.
 */
export interface RecordDraft {
  readonly date: string;
  /** Whether a bleeding observation was recorded at all. */
  readonly hasBleeding: boolean;
  /** The explicit three-state classification (D-13). Never inferred. */
  readonly classification: BleedingClassification;
  readonly flow?: FlowIntensity;
  readonly startExact: boolean;
  readonly startApproximate: boolean;
  readonly endExact: boolean;
  readonly endApproximate: boolean;
  readonly moods: readonly Mood[];
  readonly energy?: EnergyLevel;
  readonly pain?: PainLevel;
  readonly symptoms: readonly Symptom[];
  readonly customSymptoms: readonly string[];
  readonly notes: string;
  readonly medicationContext: string;
}

/** The kind of a recent-activity row. */
export type RecentActivityKind = 'period' | 'symptom' | 'note' | 'mood' | 'boundary';

/** One row of the Today screen's recent-activity list. */
export interface RecentActivityItem {
  readonly date: LocalDate;
  readonly title: string;
  readonly detail: string;
  readonly kind: RecentActivityKind;
}
