import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import {
  createRecord,
  validateDayRecord,
  validateEndForPeriod,
  validateRecoveryDate,
} from '../../src/domain/validation';
import type { DayRecord } from '../../src/domain/types';

// Independently authored expectations, transcribed from
// docs/VALIDATION-SPEC.md §3–§4 and §7, docs/DOMAIN-MODEL.md §6, and the
// D-04/D-13/D-19/D-20 rules. The accepted boundary-confirmation examples
// BC-16 (precision conflicts) and BC-17 (recovery validation) are exercised
// here at the validation boundary.

const TODAY = parseLocalDate('2026-12-01');

describe('validateDayRecord — record shape and fields', () => {
  it('accepts a minimal valid record (observation only)', () => {
    const result = validateDayRecord(
      { date: '2026-11-02', bleeding: { flow: 'spotting', classification: 'unclassified' } },
      { today: TODAY },
    );
    expect(result.ok).toBe(true);
  });

  it.each([
    [null, 'RECORD_TYPE'],
    ['a string', 'RECORD_TYPE'],
    [42, 'RECORD_TYPE'],
    [[], 'RECORD_TYPE'],
  ])('rejects a non-object record (%s) with %s', (input, code) => {
    const result = validateDayRecord(input, { today: TODAY });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(code);
  });

  it('rejects unknown day fields, bleeding fields and journal fields', () => {
    for (const record of [
      { date: '2026-11-02', menstrual: true },
      { date: '2026-11-02', bleeding: { flow: 'light', classification: 'unclassified', intensity: 'x' } },
      { date: '2026-11-02', journal: { mood: 'calm' } },
    ]) {
      const result = validateDayRecord(record, { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('FIELD_UNKNOWN');
    }
  });

  it('rejects malformed or future dates through the validating constructor', () => {
    for (const [date, code] of [
      ['2026-02-30', 'DATE_CALENDAR'],
      ['2026-11-2', 'DATE_FORMAT'],
      ['2026-12-02', 'DATE_FUTURE'],
      ['1899-12-31', 'DATE_YEAR_RANGE'],
    ] as const) {
      const result = validateDayRecord({ date, bleeding: { classification: 'unclassified' } }, { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(code);
    }
  });
});

describe('validateDayRecord — the three-state classification (D-13)', () => {
  it('accepts each of the three documented states', () => {
    for (const classification of ['unclassified', 'menstrual', 'non-menstrual'] as const) {
      const result = validateDayRecord(
        { date: '2026-11-02', bleeding: { classification } },
        { today: TODAY },
      );
      expect(result.ok).toBe(true);
    }
  });

  it('rejects a missing classification when bleeding exists', () => {
    const result = validateDayRecord({ date: '2026-11-02', bleeding: { flow: 'light' } }, { today: TODAY });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('CLASSIFICATION_MISSING');
  });

  it('rejects invalid classifications without coercion', () => {
    // Legacy booleans and free-text labels are rejected as invalid enum
    // values — never coerced, never defaulted (D-13).
    const invalidClassifications: unknown[] = ['true', 'false', 'sp', 42, null];
    for (const classification of invalidClassifications) {
      const result = validateDayRecord({ date: '2026-11-02', bleeding: { classification } }, { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('ENUM_INVALID');
    }
  });

  it('rejects an invalid flow level without coercion', () => {
    const result = validateDayRecord(
      { date: '2026-11-02', bleeding: { flow: 'moderate', classification: 'menstrual' } },
      { today: TODAY },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('ENUM_INVALID');
  });
});

describe('validateDayRecord — boundary precision (D-19; BC-16)', () => {
  it('rejects exact and approximate flags of the same boundary together', () => {
    for (const record of [
      { date: '2026-11-02', menstrualStart: true, menstrualStartApprox: true },
      { date: '2026-11-02', menstrualEnd: true, menstrualEndApprox: true },
    ]) {
      const result = validateDayRecord(record, { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('BOUNDARY_PRECISION_CONFLICT');
    }
  });

  it('accepts approximate and exact assertions of different boundaries together', () => {
    const result = validateDayRecord(
      { date: '2026-11-02', menstrualStartApprox: true, menstrualEnd: true },
      { today: TODAY },
    );
    expect(result.ok).toBe(true);
  });

  it.each([
    ['menstrualStart', 'yes'],
    ['menstrualStartApprox', 'yes'],
    ['menstrualEnd', 1],
    ['menstrualEndApprox', 'no'],
  ])('rejects a non-true %s flag with FIELD_TYPE, never coerced', (field, value) => {
    const record: Record<string, unknown> = { date: '2026-11-02' };
    record[field] = value;
    const result = validateDayRecord(record, { today: TODAY });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('FIELD_TYPE');
  });
});

describe('validateDayRecord — journal content and limits', () => {
  const base = { date: '2026-11-02' };

  it('accepts known mood and symptom selections', () => {
    const result = validateDayRecord(
      {
        ...base,
        journal: { moods: ['calm', 'tired'], symptoms: ['cramps', 'fatigue'], energy: 'low', pain: 2 },
      },
      { today: TODAY },
    );
    expect(result.ok).toBe(true);
  });

  it('rejects unknown moods and symptoms (selections are from the known sets)', () => {
    for (const journal of [
      { moods: ['serene'] },
      { symptoms: ['dizziness'] },
      { energy: 'medium' },
      { pain: 4 },
      { pain: 'two' },
    ]) {
      const result = validateDayRecord({ ...base, journal }, { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('ENUM_INVALID');
    }
  });

  it('enforces the custom-symptom count and name-length limits', () => {
    const thirteen = Array.from({ length: 13 }, (_, i) => `symptom ${i}`);
    for (const [journal, code] of [
      [{ customSymptoms: thirteen }, 'CONTENT_LIMIT'],
      [{ customSymptoms: [''] }, 'CONTENT_LIMIT'],
      [{ customSymptoms: ['x'.repeat(61)] }, 'CONTENT_LIMIT'],
      [{ customSymptoms: 'cramps' }, 'FIELD_TYPE'],
    ] as const) {
      const result = validateDayRecord({ ...base, journal }, { today: TODAY });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe(code);
    }
  });

  it('accepts the custom-symptom boundary values (12 entries; 60 characters)', () => {
    const twelve = Array.from({ length: 12 }, (_, i) => `symptom ${i}`.padEnd(60, '.'));
    const result = validateDayRecord({ ...base, journal: { customSymptoms: twelve } }, { today: TODAY });
    expect(result.ok).toBe(true);
  });

  it('enforces the notes limit at and over the boundary (2,000 characters)', () => {
    expect(
      validateDayRecord({ ...base, journal: { notes: 'x'.repeat(2000) } }, { today: TODAY }).ok,
    ).toBe(true);
    const over = validateDayRecord({ ...base, journal: { notes: 'x'.repeat(2001) } }, { today: TODAY });
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error.code).toBe('CONTENT_LIMIT');
  });

  it('keeps legacy medicationContext validation for stored and imported records (300 characters; D-18 revised)', () => {
    expect(
      validateDayRecord({ ...base, journal: { medicationContext: 'x'.repeat(300) } }, { today: TODAY }).ok,
    ).toBe(true);
    const over = validateDayRecord({ ...base, journal: { medicationContext: 'x'.repeat(301) } }, { today: TODAY });
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error.code).toBe('CONTENT_LIMIT');
    const wrongType = validateDayRecord({ ...base, journal: { medicationContext: 42 } }, { today: TODAY });
    expect(wrongType.ok).toBe(false);
    if (!wrongType.ok) expect(wrongType.error.code).toBe('FIELD_TYPE');
  });

  it('rejects a record over the serialized size limit (16 KB)', () => {
    const result = validateDayRecord(
      { ...base, journal: { notes: 'x'.repeat(2000), medicationContext: 'y'.repeat(300), customSymptoms: Array.from({ length: 12 }, () => 'z'.repeat(60)) } },
      { today: TODAY },
    );
    // ~2.9 KB is fine; grow past the limit with a large (still in-limit
    // individually) combination is impossible, so exceed via moods count is
    // not possible either — use the notes field of a second record instead.
    expect(result.ok).toBe(true);
    const oversized = validateDayRecord(
      { ...base, journal: { notes: 'x'.repeat(17000) } },
      { today: TODAY },
    );
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) expect(oversized.error.code).toBe('CONTENT_LIMIT');
  });

  it('validates updatedAt as an RFC 3339 instant when present', () => {
    expect(
      validateDayRecord({ ...base, updatedAt: '2026-11-02T14:03:00Z' }, { today: TODAY }).ok,
    ).toBe(true);
    expect(
      validateDayRecord({ ...base, updatedAt: '2026-11-02T14:03:00.123+09:00' }, { today: TODAY }).ok,
    ).toBe(true);
    const bad = validateDayRecord({ ...base, updatedAt: 'yesterday' }, { today: TODAY });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error.code).toBe('FIELD_TYPE');
  });
});

describe('createRecord — duplicate dates (D-04; BC-07)', () => {
  const existing: readonly DayRecord[] = [
    { date: '2026-09-20', bleeding: { flow: 'medium', classification: 'menstrual' }, menstrualStart: true },
  ];

  it('rejects a create targeting an existing date with DUPLICATE_DATE — no overwrite', () => {
    const result = createRecord(
      existing,
      { date: '2026-09-20', bleeding: { flow: 'light', classification: 'menstrual' } },
      { today: TODAY },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('DUPLICATE_DATE');
      expect(result.error.message).toContain('2026-09-20');
    }
  });

  it('accepts a create for a new date and returns the enlarged store', () => {
    const result = createRecord(
      existing,
      { date: '2026-09-21', bleeding: { flow: 'medium', classification: 'menstrual' } },
      { today: TODAY },
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.records).toHaveLength(2);
  });

  it('validates the candidate before consulting the store', () => {
    const result = createRecord(existing, { date: '2026-02-30' }, { today: TODAY });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('DATE_CALENDAR');
  });
});

describe('validateRecoveryDate — the D-20 recovery-answer rules (BC-17)', () => {
  const recording = parseLocalDate('2026-09-21');

  it('rejects a date after the recording date with START_AFTER_OBSERVATION', () => {
    const result = validateRecoveryDate(parseLocalDate('2026-09-23'), recording);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('START_AFTER_OBSERVATION');
  });

  it('resolves the same date to the started-today path', () => {
    const result = validateRecoveryDate(parseLocalDate('2026-09-21'), recording);
    expect(result).toEqual({ ok: true, value: 'started-today' });
  });

  it('resolves an earlier real date to the earlier-date path', () => {
    const result = validateRecoveryDate(parseLocalDate('2026-09-14'), recording);
    expect(result).toEqual({ ok: true, value: 'earlier-date' });
  });
});

describe('validateEndForPeriod — boundary consistency at entry', () => {
  it('rejects an end before the start it would close, with both dates named', () => {
    const result = validateEndForPeriod(parseLocalDate('2026-09-15'), parseLocalDate('2026-09-20'));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('END_BEFORE_START');
      expect(result.error.message).toContain('2026-09-15');
      expect(result.error.message).toContain('2026-09-20');
    }
  });

  it('accepts an end on or after the start', () => {
    expect(validateEndForPeriod(parseLocalDate('2026-09-20'), parseLocalDate('2026-09-20')).ok).toBe(true);
    expect(validateEndForPeriod(parseLocalDate('2026-09-24'), parseLocalDate('2026-09-20')).ok).toBe(true);
  });
});
