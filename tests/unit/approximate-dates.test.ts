import { describe, expect, it } from 'vitest';
import { deriveCycleView } from '../../src/domain/cycle';
import { parseLocalDate } from '../../src/domain/localDate';
import { validateDayRecord } from '../../src/domain/validation';
import type { DayRecord } from '../../src/domain/types';
import {
  buildExportFile,
  parseImportFile,
  serializeExportFile,
} from '../../src/data/transfer';
import { DEFAULT_PREFERENCES } from '../../src/storage/contract';

// O-07 approved policy (implemented and verified 2026-12-22): exact dates keep
// their existing eligibility; approximate dates are retained as approximate
// observations, never silently converted, and never anchor intervals, the
// cycle day, forecasts or completed-duration statistics.

const TODAY = parseLocalDate('2026-12-20');

function menstrual(date: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date, bleeding: { classification: 'menstrual', flow: 'medium' }, ...extra };
}

const EXACT_STARTS: readonly DayRecord[] = [
  menstrual('2026-09-01', { menstrualStart: true }),
  menstrual('2026-09-29', { menstrualStart: true }),
  menstrual('2026-10-27', { menstrualStart: true }),
  menstrual('2026-11-24', { menstrualStart: true }),
];

describe('O-07 — approximate boundary dates are retained but calculation-inert', () => {
  it('keeps exact eligible behaviour unchanged', () => {
    const view = deriveCycleView(EXACT_STARTS, { today: TODAY });
    expect(view.eligibleStarts).toEqual(['2026-09-01', '2026-09-29', '2026-10-27', '2026-11-24']);
    expect(view.intervals).toEqual([28, 28, 28]);
    expect(view.estimate.status).toBe('estimate');
    if (view.estimate.status === 'estimate') {
      expect(view.estimate.anchor).toBe('2026-11-24');
      expect(view.estimate.centreDays).toBe(28);
    }
  });

  it('does not let an approximate start anchor intervals, cycle day or a forecast', () => {
    const records: readonly DayRecord[] = [
      ...EXACT_STARTS.slice(0, 3),
      menstrual('2026-11-24', { menstrualStartApprox: true }),
    ];
    const view = deriveCycleView(records, { today: TODAY });
    expect(view.eligibleStarts).toEqual(['2026-09-01', '2026-09-29', '2026-10-27']);
    expect(view.intervals).toEqual([28, 28]);
    expect(view.approximateStarts).toEqual(['2026-11-24']);
    // Only two intervals remain, so no estimate exists.
    expect(view.estimate.status).toBe('insufficient-history');
    // Cycle day is counted from the most recent EXACT start, not the approximate one.
    expect(view.cycleDay).toBe(55);
    // The approximate assertion is retained, not converted to exact.
    expect(records[3].menstrualStart).toBeUndefined();
    expect(records[3].menstrualStartApprox).toBe(true);
  });

  it('does not let an approximate end complete a period or enter duration statistics', () => {
    const completed: readonly DayRecord[] = [
      menstrual('2026-09-01', { menstrualStart: true, menstrualEnd: true }),
      menstrual('2026-09-29', { menstrualStart: true, menstrualEnd: true }),
      menstrual('2026-10-27', { menstrualStart: true }),
      menstrual('2026-10-29', { menstrualEndApprox: true }),
    ];
    const view = deriveCycleView(completed, { today: TODAY });
    expect(view.completedPeriods.map((period) => period.start)).toEqual(['2026-09-01', '2026-09-29']);
    expect(view.durationStatistics.periodCount).toBe(2);
    expect(view.openPeriods).toEqual(['2026-10-27']);
    expect(view.approximateEnds).toEqual(['2026-10-29']);
    expect(completed[3].menstrualEnd).toBeUndefined();
  });

  it('keeps unknown dates unknown (no boundary is invented)', () => {
    const records: readonly DayRecord[] = [menstrual('2026-11-10'), menstrual('2026-11-11')];
    const view = deriveCycleView(records, { today: TODAY });
    expect(view.eligibleStarts).toEqual([]);
    expect(view.approximateStarts).toEqual([]);
    expect(view.cycleDay).toBeNull();
    expect(view.lifecycle[0].state).toBe('no-boundaries');
    expect(view.lifecycle[0].start).toBeNull();
    expect(view.lifecycle[0].end).toBeNull();
  });

  it('restores eligibility only after an explicit correction to an exact date', () => {
    const approximate = [
      ...EXACT_STARTS.slice(0, 3),
      menstrual('2026-11-24', { menstrualStartApprox: true }),
    ];
    const before = deriveCycleView(approximate, { today: TODAY });
    expect(before.intervals).toEqual([28, 28]);

    const corrected: readonly DayRecord[] = [
      ...EXACT_STARTS.slice(0, 3),
      menstrual('2026-11-24', { menstrualStart: true }),
    ];
    const after = deriveCycleView(corrected, { today: TODAY });
    expect(after.eligibleStarts).toContain('2026-11-24');
    expect(after.intervals).toEqual([28, 28, 28]);
    expect(after.estimate.status).toBe('estimate');
    expect(after.estimate.status === 'estimate' && after.estimate.anchor).toBe('2026-11-24');
    expect(validateDayRecord(corrected[3], { today: TODAY }).ok).toBe(true);
  });

  it('preserves approximate precision through export and import', () => {
    const records: readonly DayRecord[] = [
      menstrual('2026-11-10', { menstrualStartApprox: true }),
      menstrual('2026-11-12', { menstrualEndApprox: true }),
      menstrual('2026-11-20', { menstrualStart: true }),
    ];
    const text = serializeExportFile(buildExportFile(records, DEFAULT_PREFERENCES, new Date('2026-12-20T12:00:00Z')));
    const parsed = parseImportFile(text, TODAY);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.rejected).toEqual([]);
    const byDate = new Map(parsed.value.records.map((record) => [record.date, record]));
    expect(byDate.get('2026-11-10')?.menstrualStartApprox).toBe(true);
    expect(byDate.get('2026-11-10')?.menstrualStart).toBeUndefined();
    expect(byDate.get('2026-11-12')?.menstrualEndApprox).toBe(true);
    expect(byDate.get('2026-11-12')?.menstrualEnd).toBeUndefined();
    expect(byDate.get('2026-11-20')?.menstrualStart).toBe(true);
  });
});
