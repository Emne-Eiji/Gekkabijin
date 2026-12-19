/**
 * Gekkabijin — local export and import format (Stage E, WO-04 / WO-03).
 *
 * The export file is a documented, versioned JSON document holding the
 * user's own records and preferences. It contains no internal caches,
 * diagnostics, derived values or secrets. Import validates the whole file
 * with the domain validator before anything is written; valid records are
 * kept and rejected ones are reported with their reason and position.
 */

import { localTodayOf, validateDayRecord, type DayRecord, type LocalDate } from '../domain';
import { DEFAULT_PREFERENCES, type StoredPreferences, type ThemePreference } from '../storage/contract';

export const EXPORT_FORMAT = 'gekkabijin-export';
export const EXPORT_FORMAT_VERSION = 1;

export interface ExportFile {
  readonly format: typeof EXPORT_FORMAT;
  readonly formatVersion: typeof EXPORT_FORMAT_VERSION;
  readonly exportedAt: string;
  readonly recordCount: number;
  readonly records: readonly DayRecord[];
  readonly preferences: StoredPreferences;
}

export interface RejectedRecord {
  readonly index: number;
  readonly date: string;
  readonly reason: string;
}

export interface ImportPreview {
  readonly records: readonly DayRecord[];
  readonly rejected: readonly RejectedRecord[];
  readonly preferences: StoredPreferences | null;
}

export type ImportParseResult =
  | { readonly ok: true; readonly value: ImportPreview }
  | { readonly ok: false; readonly error: string };

export type ImportMode = 'merge' | 'replace';

export interface MergePlan {
  /** Records to add (dates that do not exist yet). */
  readonly toWrite: readonly DayRecord[];
  /** Existing dates that were left untouched. */
  readonly skippedExistingDates: readonly string[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const THEMES: readonly ThemePreference[] = ['light', 'dark', 'system'];

function isPreferences(value: unknown): value is StoredPreferences {
  if (!isObject(value)) return false;
  if (!THEMES.includes(value.theme as ThemePreference)) return false;
  if (typeof value.showEstimates !== 'boolean') return false;
  if (!isObject(value.answers) || !isObject(value.presentations)) return false;
  if (!Array.isArray(value.reminderDismissals)) return false;
  return value.reminderDismissals.every((key) => typeof key === 'string');
}

/** Build the export document from the stored records and preferences. */
export function buildExportFile(
  records: readonly DayRecord[],
  preferences: StoredPreferences,
  exportedAt: Date,
): ExportFile {
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  return {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: exportedAt.toISOString(),
    recordCount: sorted.length,
    records: sorted,
    preferences,
  };
}

/** Serialize the export document as readable JSON. */
export function serializeExportFile(file: ExportFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** The suggested download file name: `gekkabijin-backup-YYYY-MM-DD.json`. */
export function exportFileName(now: Date): string {
  return `gekkabijin-backup-${localTodayOf(now)}.json`;
}

/**
 * Parse and validate an import file. Never writes anything. Structurally
 * invalid files, wrong formats and unsupported versions are rejected with
 * an actionable message; within a valid file, each record is validated on
 * its own so valid records are kept and invalid or duplicated ones are
 * reported.
 */
export function parseImportFile(text: string, today: LocalDate): ImportParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON. Choose a Gekkabijin export file.' };
  }
  if (!isObject(parsed)) {
    return { ok: false, error: 'This file is not a Gekkabijin export file.' };
  }
  if (parsed.format !== EXPORT_FORMAT) {
    return { ok: false, error: 'This file is not a Gekkabijin export file.' };
  }
  if (parsed.formatVersion !== EXPORT_FORMAT_VERSION) {
    const version = typeof parsed.formatVersion === 'number' ? parsed.formatVersion : 'unknown';
    return {
      ok: false,
      error: `This export uses format version ${String(version)}. This version of Gekkabijin reads format version ${EXPORT_FORMAT_VERSION} only.`,
    };
  }
  if (!Array.isArray(parsed.records)) {
    return { ok: false, error: 'The export file has no record list.' };
  }

  let preferences: StoredPreferences | null = null;
  if (parsed.preferences !== undefined) {
    if (!isPreferences(parsed.preferences)) {
      return { ok: false, error: 'The export file preferences are not in the expected shape.' };
    }
    preferences = parsed.preferences;
  }

  const records: DayRecord[] = [];
  const rejected: RejectedRecord[] = [];
  const seenDates = new Set<string>();

  parsed.records.forEach((candidate: unknown, index: number) => {
    const rawDate = isObject(candidate) && typeof candidate.date === 'string' ? candidate.date : '';
    const result = validateDayRecord(candidate, { today });
    if (!result.ok) {
      rejected.push({
        index,
        date: rawDate,
        reason: `${result.error.code}: ${result.error.message}`,
      });
      return;
    }
    if (seenDates.has(result.value.date)) {
      rejected.push({
        index,
        date: result.value.date,
        reason: `DUPLICATE_DATE: The file contains more than one record for ${result.value.date}.`,
      });
      return;
    }
    seenDates.add(result.value.date);
    records.push(result.value);
  });

  records.sort((a, b) => a.date.localeCompare(b.date));
  return { ok: true, value: { records, rejected, preferences } };
}

/**
 * Merge plan (add only missing dates): existing records are never overwritten
 * by an import, and duplicate dates from the file are left to the caller.
 */
export function planMergeImport(existing: readonly DayRecord[], incoming: readonly DayRecord[]): MergePlan {
  const existingDates = new Set(existing.map((record) => record.date));
  const toWrite: DayRecord[] = [];
  const skippedExistingDates: string[] = [];
  for (const record of incoming) {
    if (existingDates.has(record.date)) skippedExistingDates.push(record.date);
    else toWrite.push(record);
  }
  return { toWrite, skippedExistingDates };
}

/** Preferences fallback when an import file carries none. */
export function importedPreferences(preview: ImportPreview): StoredPreferences | null {
  return preview.preferences ?? (preview.records.length > 0 ? DEFAULT_PREFERENCES : null);
}
