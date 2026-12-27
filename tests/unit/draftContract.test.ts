import { describe, expect, it } from 'vitest';
import type { DayRecord } from '../../src/domain';
import type { RecordDraft } from '../../src/data/types';
import {
  blankDraft,
  canonicalDraftSignature,
  draftFromRecord,
  recordFromDraft,
  savedRecordSignature,
} from '../../src/data/recordDraft';
import {
  DRAFT_FORMAT_VERSION,
  DRAFT_META_KEY,
  draftBaseMatchesRecord,
  draftBaseSnapshot,
  invalidDraftFingerprint,
  normalizeDraftMetaRow,
  normalizeDraftRow,
  normalizeRecordDraft,
  rawDraftRevision,
  stableStringify,
} from '../../src/storage/draftContract';

const DATE = '2026-12-14';

function activeRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    date: DATE,
    formatVersion: DRAFT_FORMAT_VERSION,
    state: 'active',
    draft: { ...blankDraft(DATE), notes: 'draft note' },
    base: { recordExists: false, recordUpdatedAt: null, recordSignature: null },
    revision: 1,
    ownerToken: 'token-a',
    ownerSessionId: 'session-a',
    createdAt: '2026-12-14T10:00:00.000Z',
    updatedAt: '2026-12-14T10:00:01.000Z',
    ...overrides,
  };
}

function clearedRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    date: DATE,
    formatVersion: DRAFT_FORMAT_VERSION,
    state: 'cleared',
    revision: 4,
    clearedAt: '2026-12-14T10:05:00.000Z',
    ...overrides,
  };
}

const META = { key: DRAFT_META_KEY, formatVersion: DRAFT_FORMAT_VERSION, epoch: 'epoch-1' };

describe('draft contract — meta rows', () => {
  it('accepts a valid meta row and rejects every malformed shape', () => {
    expect(normalizeDraftMetaRow(META)).toEqual(META);
    expect(normalizeDraftMetaRow({ ...META, key: 'other' })).toBeNull();
    expect(normalizeDraftMetaRow({ ...META, formatVersion: 2 })).toBeNull();
    expect(normalizeDraftMetaRow({ ...META, epoch: '' })).toBeNull();
    expect(normalizeDraftMetaRow({ ...META, epoch: 5 })).toBeNull();
    expect(normalizeDraftMetaRow(null)).toBeNull();
    expect(normalizeDraftMetaRow({ key: DRAFT_META_KEY, formatVersion: DRAFT_FORMAT_VERSION })).toBeNull();
  });
});

describe('draft contract — active and cleared rows', () => {
  it('accepts valid active and cleared rows', () => {
    const active = normalizeDraftRow(activeRow());
    expect(active.ok).toBe(true);
    if (active.ok) {
      expect(active.value.state).toBe('active');
      if (active.value.state === 'active') {
        expect(active.value.draft.notes).toBe('draft note');
        expect(active.value.revision).toBe(1);
      }
    }
    const cleared = normalizeDraftRow(clearedRow());
    expect(cleared.ok).toBe(true);
    if (cleared.ok && cleared.value.state === 'cleared') {
      expect(cleared.value.revision).toBe(4);
    }
  });

  it('a cleared row drops any stray draft content from the raw row', () => {
    const raw = { ...clearedRow(), draft: { date: DATE, notes: 'secret' }, ownerToken: 'leak' };
    const normalized = normalizeDraftRow(raw);
    expect(normalized.ok).toBe(true);
    if (normalized.ok) {
      expect(Object.keys(normalized.value).sort()).toEqual(
        ['clearedAt', 'date', 'formatVersion', 'revision', 'state'].sort(),
      );
    }
  });

  it('rejects malformed rows, invalid dates and unknown format versions', () => {
    const bad: unknown[] = [
      null,
      'row',
      activeRow({ date: '2026-02-30' }),
      activeRow({ date: 5 }),
      activeRow({ formatVersion: 99 }),
      activeRow({ state: 'other' }),
      activeRow({ revision: 0 }),
      activeRow({ revision: 1.5 }),
      activeRow({ ownerToken: '' }),
      activeRow({ ownerSessionId: '' }),
      activeRow({ createdAt: '' }),
      activeRow({ updatedAt: 7 }),
      clearedRow({ revision: 0 }),
      clearedRow({ clearedAt: '' }),
      clearedRow({ formatVersion: 2 }),
      activeRow({ base: { recordExists: false, recordUpdatedAt: null, recordSignature: 'x' } }),
      activeRow({ base: { recordExists: true, recordUpdatedAt: null, recordSignature: '' } }),
      activeRow({ base: { recordExists: true, recordUpdatedAt: 4, recordSignature: 'x' } }),
    ];
    for (const row of bad) {
      const result = normalizeDraftRow(row);
      expect(result.ok, JSON.stringify(row)).toBe(false);
    }
  });

  it('enforces draft structural rules: boundaries, enums, limits and unknown keys', () => {
    const base = { ...blankDraft(DATE), notes: 'ok' };
    expect(normalizeRecordDraft(base, DATE)).toEqual(base);
    expect(normalizeRecordDraft({ ...base, date: '2026-12-15' }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, startExact: true, startApproximate: true }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, endExact: true, endApproximate: true }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, classification: 'maybe' }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, flow: 'flood' }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, moods: ['calm', 'unknown'] }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, symptoms: ['cramps', 'nope'] }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, energy: 'max' }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, pain: 9 }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, notes: 'x'.repeat(2001) }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, notes: 'x'.repeat(2000) }, DATE)).not.toBeNull();
    expect(normalizeRecordDraft({ ...base, customSymptoms: ['x'.repeat(61)] }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, customSymptoms: [''] }, DATE)).toBeNull();
    expect(
      normalizeRecordDraft({ ...base, customSymptoms: Array.from({ length: 13 }, (_, i) => `s${i}`) }, DATE),
    ).toBeNull();
    expect(normalizeRecordDraft({ ...base, extra: true }, DATE)).toBeNull();
    expect(normalizeRecordDraft({ ...base, hasBleeding: 'yes' }, DATE)).toBeNull();
  });

  it('keeps boundary precision flags that are individually valid, including approximate-only drafts', () => {
    const draft: RecordDraft = {
      ...blankDraft(DATE),
      startApproximate: true,
      endApproximate: true,
      hasBleeding: true,
      classification: 'menstrual',
      flow: 'light',
    };
    const result = normalizeDraftRow(activeRow({ draft }));
    expect(result.ok).toBe(true);
    if (result.ok && result.value.state === 'active') {
      expect(result.value.draft.startApproximate).toBe(true);
      expect(result.value.draft.startExact).toBe(false);
      expect(result.value.draft.endApproximate).toBe(true);
    }
  });

  it('does not validate drafts as DayRecords: an incomplete draft is valid', () => {
    const draft = { ...blankDraft(DATE), startExact: true };
    const result = normalizeDraftRow(activeRow({ draft }));
    expect(result.ok).toBe(true);
  });
});

describe('draft contract — fingerprints and base snapshots', () => {
  it('produces a stable fingerprint independent of key order and changes with any value', () => {
    const a = activeRow();
    const b: Record<string, unknown> = {};
    for (const key of Object.keys(a).reverse()) b[key] = a[key];
    expect(stableStringify(a)).toBe(stableStringify(b));
    expect(invalidDraftFingerprint(a)).toBe(invalidDraftFingerprint({ ...a }));
    expect(invalidDraftFingerprint(a)).not.toBe(invalidDraftFingerprint({ ...a, revision: 2 }));
    expect(invalidDraftFingerprint({ ...a, draft: { ...(a.draft as object), notes: 'changed' } })).not.toBe(
      invalidDraftFingerprint(a),
    );
  });

  it('represents a missing record unambiguously and never equals an existing blank record', () => {
    const missing = draftBaseSnapshot(undefined);
    expect(missing).toEqual({ recordExists: false, recordUpdatedAt: null, recordSignature: null });

    const blankRecord: DayRecord = { date: DATE, updatedAt: '2026-12-14T10:00:00.000Z' };
    const existing = draftBaseSnapshot(blankRecord);
    expect(existing.recordExists).toBe(true);
    expect(existing.recordSignature).toBe(canonicalDraftSignature(blankDraft(DATE)));
    expect(existing).not.toEqual(missing);

    expect(draftBaseMatchesRecord(missing, undefined)).toBe(true);
    expect(draftBaseMatchesRecord(missing, blankRecord)).toBe(false);
    expect(draftBaseMatchesRecord(existing, blankRecord)).toBe(true);
    expect(draftBaseMatchesRecord(existing, undefined)).toBe(false);

    const changed: DayRecord = { ...blankRecord, journal: { notes: 'changed' } };
    expect(draftBaseMatchesRecord(existing, changed)).toBe(false);
  });

  it('savedRecordSignature equals the old draft signature for the draft projection and ignores updatedAt', () => {
    const record: DayRecord = {
      date: DATE,
      bleeding: { classification: 'menstrual', flow: 'medium' },
      menstrualStart: true,
      journal: { moods: ['calm', 'tired'], symptoms: ['cramps'], customSymptoms: ['custom'], notes: 'hello' },
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    const signature = savedRecordSignature(record);
    expect(signature).toBe(canonicalDraftSignature(draftFromRecord(record, DATE)));
    expect(signature).toBe(savedRecordSignature({ ...record, updatedAt: '2026-01-01T00:00:00.000Z' }));
    expect(savedRecordSignature({ ...record, updatedAt: undefined })).toBe(signature);

    // Selection order is irrelevant to the signature.
    const reordered: DayRecord = {
      ...record,
      journal: { ...record.journal, moods: ['tired', 'calm'], symptoms: ['cramps'] },
    };
    expect(savedRecordSignature(reordered)).toBe(signature);

    // The old LogScreen draftSignature formula compared against draft content
    // directly; a record projected to a draft must compare clean.
    const projected = draftFromRecord(record, DATE);
    expect(canonicalDraftSignature(projected)).toBe(canonicalDraftSignature(draftFromRecord(record, DATE)));

    // Record equality against a draft uses the same signature.
    const edited: RecordDraft = { ...projected, notes: 'changed' };
    expect(canonicalDraftSignature(edited)).not.toBe(signature);
    expect(canonicalDraftSignature({ ...projected })).toBe(signature);
  });

  it('recordFromDraft and draftFromRecord survive the draft validation used at storage boundaries', () => {
    const draft: RecordDraft = {
      ...blankDraft(DATE),
      hasBleeding: true,
      classification: 'unclassified',
      flow: 'spotting',
      startExact: false,
      startApproximate: true,
      endExact: true,
      moods: ['hopeful'],
      energy: 'steady',
      pain: 1,
      symptoms: ['bloating'],
      customSymptoms: ['custom one'],
      notes: 'note',
    };
    expect(normalizeRecordDraft(draft, DATE)).toEqual(draft);
    const record = recordFromDraft(draft) as unknown as DayRecord;
    expect(canonicalDraftSignature(draftFromRecord(record, DATE))).toBe(canonicalDraftSignature(draft));
    // Approximate-boundary flags are retained in the record projection.
    const normalized = normalizeRecordDraft(draftFromRecord(record, DATE), DATE);
    expect(normalized?.startApproximate).toBe(true);
    expect(normalized?.endExact).toBe(true);
  });

  it('reads the numeric revision of a raw row safely', () => {
    expect(rawDraftRevision(undefined)).toBe(0);
    expect(rawDraftRevision({ revision: 3 })).toBe(3);
    expect(rawDraftRevision({ revision: 'x' })).toBe(0);
    expect(rawDraftRevision({ revision: 2.5 })).toBe(0);
  });
});
