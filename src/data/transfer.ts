/**
 * Gekkabijin — local export and import format (Stage E, WO-03 / WO-03A).
 *
 * The export file is a documented, versioned JSON document holding the
 * user's own records and preferences. It contains no internal caches,
 * diagnostics, derived values or secrets. Import validates the whole file
 * with the domain validator before anything is written; valid records are
 * kept and rejected ones are reported with their reason and position.
 *
 * O-01 (approved in WO-03A): merge is the default mode. Merge adds missing
 * dates, keeps identical existing records untouched, and surfaces differing
 * existing records as conflicts for explicit user resolution. Replace is an
 * explicitly selected destructive action. Both plans are pure functions.
 */

import { localTodayOf, validateDayRecord, type DayRecord, type LocalDate } from '../domain';
import {
  DEFAULT_PREFERENCES,
  normalizePreferences,
  type StoredPreferences,
} from '../storage/contract';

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

/**
 * The documented maximum import file size (WO-03C, IR-02;
 * `docs/VALIDATION-SPEC.md` §5 step 1): 10 MB, defined as 10 × 1024 × 1024
 * bytes (10,485,760 bytes). The limit is enforced before the file is read or
 * parsed; a file at the limit is accepted, one byte over is rejected.
 */
export const IMPORT_MAX_FILE_BYTES = 10 * 1024 * 1024;

export const IMPORT_FILE_TOO_LARGE_MESSAGE =
  'This file is larger than the 10 MB import limit. Choose a smaller Gekkabijin export file. Nothing was changed.';

export type ImportSizeResult = { readonly ok: true } | { readonly ok: false; readonly error: string };

/** UTF-8 byte length of a text value, without reading a file from disk. */
export function textByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Reject an oversized import file before its text is read or parsed. */
export function validateImportFileSize(byteLength: number): ImportSizeResult {
  if (!Number.isFinite(byteLength) || byteLength > IMPORT_MAX_FILE_BYTES) {
    return { ok: false, error: IMPORT_FILE_TOO_LARGE_MESSAGE };
  }
  return { ok: true };
}

export type ImportMode = 'merge' | 'replace';

/** How the user chooses to resolve one same-date conflict in merge mode. */
export type ConflictResolution = 'keep-existing' | 'use-imported';

export interface ImportConflict {
  readonly date: string;
  readonly existing: DayRecord;
  readonly incoming: DayRecord;
}

export interface MergePlan {
  readonly mode: 'merge';
  /** Records that will be written: missing dates plus chosen conflict overrides. */
  readonly toWrite: readonly DayRecord[];
  /** Incoming records whose date does not exist yet. */
  readonly additions: readonly DayRecord[];
  /** Incoming records identical to the stored record (kept unchanged). */
  readonly existingUnchanged: readonly DayRecord[];
  /** Same-date records whose content differs (kept existing by default). */
  readonly conflicts: readonly ImportConflict[];
  /** Conflicts the user chose to keep as the existing record. */
  readonly keptConflicts: readonly ImportConflict[];
  /** Conflicts the user explicitly chose to replace with the imported record. */
  readonly overwrittenConflicts: readonly ImportConflict[];
  /** Existing dates that are left untouched (unchanged + kept conflicts). */
  readonly skippedExistingDates: readonly string[];
  readonly removedDates: readonly string[];
  readonly replacedDates: readonly string[];
}

export interface ReplacePlan {
  readonly mode: 'replace';
  /** The complete incoming valid record set, written as the new journal. */
  readonly toWrite: readonly DayRecord[];
  readonly additions: readonly DayRecord[];
  readonly existingUnchanged: readonly DayRecord[];
  readonly conflicts: readonly ImportConflict[];
  readonly skippedExistingDates: readonly string[];
  /** Existing dates that are not in the import and will be removed. */
  readonly removedDates: readonly string[];
  /** Existing dates whose content differs from the imported record. */
  readonly replacedDates: readonly string[];
  /** Existing dates identical to the imported record. */
  readonly unchangedDates: readonly string[];
}

export type ImportPlan = MergePlan | ReplacePlan;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (isObject(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const item = value[key];
      if (item !== undefined) out[key] = canonical(item);
    }
    return out;
  }
  return value;
}

function contentKey(record: DayRecord): string {
  const out: Record<string, unknown> = {};
  const raw = record as unknown as Record<string, unknown>;
  for (const key of Object.keys(raw).sort()) {
    if (key === 'updatedAt') continue;
    out[key] = canonical(raw[key]);
  }
  return JSON.stringify(out);
}

/** Compare two records by user content, ignoring the storage timestamp. */
export function recordsEqual(a: DayRecord, b: DayRecord): boolean {
  return contentKey(a) === contentKey(b);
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
  // File-level size validation runs first, before JSON parsing or any record
  // validation: an oversized malformed file is rejected for its size only.
  const sizeCheck = validateImportFileSize(textByteLength(text));
  if (!sizeCheck.ok) return sizeCheck;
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
    const normalized = normalizePreferences(parsed.preferences);
    if (normalized === null) {
      return { ok: false, error: 'The export file preferences are not in the expected shape.' };
    }
    preferences = normalized;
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
 * silently. An identical existing record is listed as unchanged; a differing
 * existing record is a conflict, kept unless the user explicitly chooses
 * `use-imported` for that date.
 */
export function planMergeImport(
  existing: readonly DayRecord[],
  incoming: readonly DayRecord[],
  resolutions: Readonly<Record<string, ConflictResolution>> = {},
): MergePlan {
  const existingByDate = new Map(existing.map((record) => [record.date, record]));
  const additions: DayRecord[] = [];
  const existingUnchanged: DayRecord[] = [];
  const conflicts: ImportConflict[] = [];
  const keptConflicts: ImportConflict[] = [];
  const overwrittenConflicts: ImportConflict[] = [];
  const toWrite: DayRecord[] = [];
  const skippedExistingDates: string[] = [];

  for (const record of incoming) {
    const current = existingByDate.get(record.date);
    if (!current) {
      additions.push(record);
      toWrite.push(record);
      continue;
    }
    if (recordsEqual(current, record)) {
      existingUnchanged.push(current);
      skippedExistingDates.push(record.date);
      continue;
    }
    const conflict: ImportConflict = { date: record.date, existing: current, incoming: record };
    conflicts.push(conflict);
    if (resolutions[record.date] === 'use-imported') {
      overwrittenConflicts.push(conflict);
      toWrite.push(record);
    } else {
      keptConflicts.push(conflict);
      skippedExistingDates.push(record.date);
    }
  }

  toWrite.sort((a, b) => a.date.localeCompare(b.date));
  return {
    mode: 'merge',
    toWrite,
    additions,
    existingUnchanged,
    conflicts,
    keptConflicts,
    overwrittenConflicts,
    skippedExistingDates,
    removedDates: [],
    replacedDates: [],
  };
}

/** Replace plan: the complete valid incoming set replaces the journal. */
export function planReplaceImport(existing: readonly DayRecord[], incoming: readonly DayRecord[]): ReplacePlan {
  const existingByDate = new Map(existing.map((record) => [record.date, record]));
  const incomingDates = new Set(incoming.map((record) => record.date));
  const additions = incoming.filter((record) => !existingByDate.has(record.date));
  const removedDates = existing
    .filter((record) => !incomingDates.has(record.date))
    .map((record) => record.date);
  const replacedDates: string[] = [];
  const unchangedDates: string[] = [];
  for (const record of incoming) {
    const current = existingByDate.get(record.date);
    if (!current) continue;
    if (recordsEqual(current, record)) unchangedDates.push(record.date);
    else replacedDates.push(record.date);
  }
  return {
    mode: 'replace',
    toWrite: [...incoming].sort((a, b) => a.date.localeCompare(b.date)),
    additions,
    existingUnchanged: [],
    conflicts: [],
    skippedExistingDates: [],
    removedDates,
    replacedDates,
    unchangedDates,
  };
}

/** Choose the O-01 plan for the selected mode. */
export function planImport(
  existing: readonly DayRecord[],
  incoming: readonly DayRecord[],
  mode: ImportMode,
  resolutions: Readonly<Record<string, ConflictResolution>> = {},
): ImportPlan {
  return mode === 'replace'
    ? planReplaceImport(existing, incoming)
    : planMergeImport(existing, incoming, resolutions);
}

/** Preferences fallback when an import file carries none. */
export function importedPreferences(preview: ImportPreview): StoredPreferences | null {
  return preview.preferences ?? (preview.records.length > 0 ? DEFAULT_PREFERENCES : null);
}
