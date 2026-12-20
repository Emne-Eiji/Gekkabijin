import { describe, expect, it } from 'vitest';
import { fromInput, type DayRecord, type LocalDate } from '../../src/domain';
import { DEFAULT_PREFERENCES, type StoredPreferences } from '../../src/storage/contract';
import {
  EXPORT_FORMAT,
  EXPORT_FORMAT_VERSION,
  IMPORT_FILE_TOO_LARGE_MESSAGE,
  IMPORT_MAX_FILE_BYTES,
  buildExportFile,
  exportFileName,
  parseImportFile,
  textByteLength,
  validateImportFileSize,
  planImport,
  planMergeImport,
  planReplaceImport,
  recordsEqual,
  serializeExportFile,
} from '../../src/data/transfer';

const TODAY = '2026-12-19' as LocalDate;

function localDate(value: string): LocalDate {
  const parsed = fromInput(value, TODAY);
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.value;
}

function record(date: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date: localDate(date), ...extra } as DayRecord;
}

const preferences: StoredPreferences = {
  ...DEFAULT_PREFERENCES,
  theme: 'dark',
  showEstimates: false,
  reminderDismissals: ['open:2026-12-01'],
};

describe('export format', () => {
  it('builds a versioned export document with sorted records and preferences', () => {
    const file = buildExportFile(
      [record('2026-12-02', { journal: { notes: 'b' } }), record('2026-12-01', { journal: { notes: 'a' } })],
      preferences,
      new Date(2026, 11, 19, 12, 0, 0),
    );
    expect(file.format).toBe(EXPORT_FORMAT);
    expect(file.formatVersion).toBe(EXPORT_FORMAT_VERSION);
    expect(file.recordCount).toBe(2);
    expect(file.records.map((item) => item.date)).toEqual(['2026-12-01', '2026-12-02']);
    expect(file.preferences).toEqual(preferences);
  });

  it('names the file by the device-local date', () => {
    expect(exportFileName(new Date(2026, 11, 19, 12, 0, 0))).toBe('gekkabijin-backup-2026-12-19.json');
  });

  it('round-trips an export through parseImportFile without losing valid records', () => {
    const records = [
      record('2026-12-01', { bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true }),
      record('2026-12-02', { bleeding: { classification: 'unclassified' }, journal: { notes: 'note' } }),
      record('2026-12-03', { menstrualStartApprox: true, journal: { customSymptoms: ['my symptom'] } }),
    ];
    const text = serializeExportFile(buildExportFile(records, preferences, new Date(2026, 11, 19, 12, 0, 0)));
    const parsed = parseImportFile(text, TODAY);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.records).toHaveLength(3);
      expect(parsed.value.rejected).toEqual([]);
      expect(parsed.value.records[0]).toEqual(records[0]);
      expect(parsed.value.preferences).toEqual(preferences);
    }
  });
});

describe('import validation', () => {
  it('rejects a file that is not JSON', () => {
    const result = parseImportFile('not json {', TODAY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not valid JSON/);
  });

  it('rejects a JSON file that is not a Gekkabijin export', () => {
    const result = parseImportFile(JSON.stringify({ format: 'something-else', formatVersion: 1, records: [] }), TODAY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not a Gekkabijin export/);
  });

  it('rejects an unsupported format version', () => {
    const result = parseImportFile(
      JSON.stringify({ format: EXPORT_FORMAT, formatVersion: 99, records: [] }),
      TODAY,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/version 99/);
  });

  it('keeps valid records and reports invalid and duplicated ones with their reason', () => {
    const text = JSON.stringify({
      format: EXPORT_FORMAT,
      formatVersion: EXPORT_FORMAT_VERSION,
      records: [
        { date: '2026-12-01', journal: { notes: 'valid' } },
        { date: '2026-12-01', journal: { notes: 'duplicate date' } },
        { date: '2026-12-02', bleeding: { classification: 'maybe' } },
        { date: '2026-12-25', journal: { notes: 'future' } },
        { date: '2026-12-03', menstrualStart: true, menstrualStartApprox: true },
      ],
    });
    const result = parseImportFile(text, TODAY);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.records.map((item) => item.date)).toEqual(['2026-12-01']);
      expect(result.value.rejected).toHaveLength(4);
      expect(result.value.rejected.map((item) => item.index)).toEqual([1, 2, 3, 4]);
      expect(result.value.rejected[0]?.reason).toMatch(/DUPLICATE_DATE/);
      expect(result.value.rejected[1]?.reason).toMatch(/ENUM_INVALID/);
      expect(result.value.rejected[2]?.reason).toMatch(/DATE_FUTURE/);
      expect(result.value.rejected[3]?.reason).toMatch(/BOUNDARY_PRECISION_CONFLICT/);
    }
  });

  it('rejects a file whose preferences are malformed', () => {
    const text = JSON.stringify({
      format: EXPORT_FORMAT,
      formatVersion: EXPORT_FORMAT_VERSION,
      records: [],
      preferences: { theme: 'neon' },
    });
    const result = parseImportFile(text, TODAY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/preferences/);
  });
});

describe('import file-size limit (WO-03C, IR-02)', () => {
  const minimalValidFile = JSON.stringify({
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    records: [],
  });

  function paddedValidFile(targetBytes: number): string {
    const baseBytes = textByteLength(minimalValidFile);
    return minimalValidFile + ' '.repeat(targetBytes - baseBytes);
  }

  it('accepts a file below the 10 MB limit', () => {
    expect(IMPORT_MAX_FILE_BYTES).toBe(10 * 1024 * 1024);
    expect(parseImportFile(minimalValidFile, TODAY).ok).toBe(true);
    expect(validateImportFileSize(IMPORT_MAX_FILE_BYTES - 1)).toEqual({ ok: true });
  });

  it('accepts a valid file exactly at the 10 MB limit', () => {
    const text = paddedValidFile(IMPORT_MAX_FILE_BYTES);
    expect(textByteLength(text)).toBe(IMPORT_MAX_FILE_BYTES);
    expect(validateImportFileSize(IMPORT_MAX_FILE_BYTES)).toEqual({ ok: true });
    const result = parseImportFile(text, TODAY);
    expect(result.ok).toBe(true);
  });

  it('rejects a file one byte above the limit with a typed size error', () => {
    const size = validateImportFileSize(IMPORT_MAX_FILE_BYTES + 1);
    expect(size.ok).toBe(false);
    if (!size.ok) expect(size.error).toBe(IMPORT_FILE_TOO_LARGE_MESSAGE);
    const text = paddedValidFile(IMPORT_MAX_FILE_BYTES + 1);
    expect(textByteLength(text)).toBe(IMPORT_MAX_FILE_BYTES + 1);
    const result = parseImportFile(text, TODAY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe(IMPORT_FILE_TOO_LARGE_MESSAGE);
  });

  it('rejects an oversized malformed file for its size before parsing', () => {
    const malformed = '{' + 'x'.repeat(IMPORT_MAX_FILE_BYTES);
    expect(textByteLength(malformed)).toBeGreaterThan(IMPORT_MAX_FILE_BYTES);
    const result = parseImportFile(malformed, TODAY);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe(IMPORT_FILE_TOO_LARGE_MESSAGE);
      expect(result.error).not.toMatch(/not valid JSON/);
    }
  });
});

describe('merge and replace plans (O-01)', () => {
  it('adds only missing dates and never overwrites existing records silently', () => {
    const existing = [record('2026-12-01', { journal: { notes: 'mine' } })];
    const incoming = [
      record('2026-12-01', { journal: { notes: 'theirs' } }),
      record('2026-12-02', { journal: { notes: 'new' } }),
    ];
    const plan = planMergeImport(existing, incoming);
    expect(plan.mode).toBe('merge');
    expect(plan.toWrite.map((item) => item.date)).toEqual(['2026-12-02']);
    expect(plan.additions.map((item) => item.date)).toEqual(['2026-12-02']);
    expect(plan.conflicts.map((item) => item.date)).toEqual(['2026-12-01']);
    expect(plan.keptConflicts.map((item) => item.date)).toEqual(['2026-12-01']);
    expect(plan.overwrittenConflicts).toEqual([]);
    expect(plan.skippedExistingDates).toEqual(['2026-12-01']);
  });

  it('distinguishes identical existing records from conflicts and ignores updatedAt', () => {
    const existing = [
      record('2026-12-01', { journal: { notes: 'same' }, updatedAt: '2026-12-01T10:00:00.000Z' }),
      record('2026-12-02', { journal: { notes: 'mine' } }),
    ];
    const incoming = [
      record('2026-12-01', { journal: { notes: 'same' }, updatedAt: '2026-12-19T10:00:00.000Z' }),
      record('2026-12-02', { journal: { notes: 'theirs' } }),
    ];
    const plan = planMergeImport(existing, incoming);
    expect(plan.existingUnchanged.map((item) => item.date)).toEqual(['2026-12-01']);
    expect(plan.conflicts.map((item) => item.date)).toEqual(['2026-12-02']);
    expect(plan.toWrite).toEqual([]);
  });

  it('overwrites a conflict only after an explicit use-imported resolution', () => {
    const existing = [record('2026-12-01', { journal: { notes: 'mine' } })];
    const incoming = [record('2026-12-01', { journal: { notes: 'theirs' } })];
    const plan = planMergeImport(existing, incoming, { '2026-12-01': 'use-imported' });
    expect(plan.toWrite).toEqual(incoming);
    expect(plan.overwrittenConflicts.map((item) => item.date)).toEqual(['2026-12-01']);
    expect(plan.keptConflicts).toEqual([]);
    expect(plan.skippedExistingDates).toEqual([]);
  });

  it('is idempotent: a repeated identical merge adds nothing and reports unchanged', () => {
    const existing = [record('2026-12-01', { journal: { notes: 'a' } })];
    const incoming = [
      record('2026-12-01', { journal: { notes: 'a' } }),
      record('2026-12-02', { journal: { notes: 'b' } }),
    ];
    const first = planMergeImport(existing, incoming);
    expect(first.toWrite.map((item) => item.date)).toEqual(['2026-12-02']);
    const after = [...existing, ...first.toWrite];
    const second = planMergeImport(after, incoming);
    expect(second.toWrite).toEqual([]);
    expect(second.existingUnchanged.map((item) => item.date)).toEqual(['2026-12-01', '2026-12-02']);
    expect(second.conflicts).toEqual([]);
  });

  it('plans a replace with removed, replaced and unchanged dates', () => {
    const existing = [
      record('2026-12-01', { journal: { notes: 'same' } }),
      record('2026-12-02', { journal: { notes: 'mine' } }),
      record('2026-12-03', { journal: { notes: 'only mine' } }),
    ];
    const incoming = [
      record('2026-12-01', { journal: { notes: 'same' } }),
      record('2026-12-02', { journal: { notes: 'theirs' } }),
      record('2026-12-04', { journal: { notes: 'new' } }),
    ];
    const plan = planReplaceImport(existing, incoming);
    expect(plan.toWrite.map((item) => item.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-04']);
    expect(plan.removedDates).toEqual(['2026-12-03']);
    expect(plan.replacedDates).toEqual(['2026-12-02']);
    expect(plan.unchangedDates).toEqual(['2026-12-01']);
    expect(plan.additions.map((item) => item.date)).toEqual(['2026-12-04']);
  });

  it('selects merge by default and replace only when asked', () => {
    const existing = [record('2026-12-01', { journal: { notes: 'mine' } })];
    const incoming = [record('2026-12-01', { journal: { notes: 'theirs' } })];
    expect(planImport(existing, incoming, 'merge').mode).toBe('merge');
    expect(planImport(existing, incoming, 'merge').toWrite).toEqual([]);
    expect(planImport(existing, incoming, 'replace').mode).toBe('replace');
    expect(planImport(existing, incoming, 'replace').toWrite).toEqual(incoming);
  });

  it('compares records by content and ignores updatedAt', () => {
    const a = record('2026-12-01', { journal: { notes: 'x' }, updatedAt: '2026-12-01T00:00:00.000Z' });
    const b = record('2026-12-01', { journal: { notes: 'x' }, updatedAt: '2026-12-19T00:00:00.000Z' });
    const c = record('2026-12-01', { journal: { notes: 'y' } });
    expect(recordsEqual(a, b)).toBe(true);
    expect(recordsEqual(a, c)).toBe(false);
  });

  it('normalizes legacy preferences without onboardingAcknowledged to false', () => {
    const text = JSON.stringify({
      format: EXPORT_FORMAT,
      formatVersion: EXPORT_FORMAT_VERSION,
      records: [],
      preferences: {
        theme: 'dark',
        showEstimates: false,
        answers: {},
        presentations: {},
        reminderDismissals: [],
      },
    });
    const result = parseImportFile(text, TODAY);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.preferences?.theme).toBe('dark');
      expect(result.value.preferences?.onboardingAcknowledged).toBe(false);
    }
  });

  it('rejects a malformed onboardingAcknowledged preference value', () => {
    const text = JSON.stringify({
      format: EXPORT_FORMAT,
      formatVersion: EXPORT_FORMAT_VERSION,
      records: [],
      preferences: { ...DEFAULT_PREFERENCES, onboardingAcknowledged: 'yes' },
    });
    const result = parseImportFile(text, TODAY);
    expect(result.ok).toBe(false);
  });
});
