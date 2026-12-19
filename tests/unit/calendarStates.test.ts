import { describe, expect, it } from 'vitest';
import { fromInput, deriveCycleView, type DayRecord, type LocalDate } from '../../src/domain';
import { buildDayStates } from '../../src/data/calendarStates';

const TODAY = '2026-12-19' as LocalDate;

function date(value: string): LocalDate {
  const parsed = fromInput(value, TODAY);
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.value;
}

function record(value: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date: date(value), ...extra } as DayRecord;
}

const records: DayRecord[] = [
  // Completed period: start 2026-11-01, end 2026-11-03
  record('2026-11-01', { bleeding: { classification: 'menstrual', flow: 'heavy' }, menstrualStart: true }),
  record('2026-11-02', { bleeding: { classification: 'menstrual' } }),
  record('2026-11-03', { bleeding: { classification: 'menstrual' }, menstrualEnd: true }),
  // Open period: start 2026-12-15
  record('2026-12-15', { bleeding: { classification: 'menstrual' }, menstrualStart: true }),
  // Incomplete menstrual observation without boundaries
  record('2026-12-10', { bleeding: { classification: 'menstrual' } }),
  // Unclassified and non-menstrual bleeding
  record('2026-12-05', { bleeding: { classification: 'unclassified' } }),
  record('2026-12-06', { bleeding: { classification: 'non-menstrual' } }),
  // Approximate start on a menstrual day
  record('2026-10-20', { bleeding: { classification: 'menstrual' }, menstrualStartApprox: true }),
  // Journal-only day
  record('2026-12-08', { journal: { notes: 'calm day' } }),
];

const view = deriveCycleView(records, { today: TODAY });
const states = buildDayStates(records, view);

describe('calendar day states', () => {
  const cases: ReadonlyArray<{ date: string; marker: string | null }> = [
    { date: '2026-11-01', marker: 'completed-period' },
    { date: '2026-11-02', marker: 'completed-period' },
    { date: '2026-11-03', marker: 'completed-period' },
    { date: '2026-12-15', marker: 'open-period' },
    { date: '2026-12-10', marker: 'incomplete-menstrual' },
    { date: '2026-10-20', marker: 'incomplete-menstrual' },
    { date: '2026-12-05', marker: 'unclassified-bleeding' },
    { date: '2026-12-06', marker: 'non-menstrual-bleeding' },
    { date: '2026-12-08', marker: null },
  ];

  for (const { date: day, marker } of cases) {
    it(`derives the marker for ${day} as ${String(marker)}`, () => {
      expect(states.get(day)?.marker ?? null).toBe(marker);
    });
  }

  it('flags approximate starts and never treats them as exact boundaries', () => {
    expect(states.get('2026-10-20')?.approximateStart).toBe(true);
    expect(view.approximateStarts).toContain('2026-10-20');
    expect(view.eligibleStarts).not.toContain('2026-10-20');
  });

  it('marks journal days and leaves unrecorded days without a state', () => {
    expect(states.get('2026-12-08')?.journal).toBe(true);
    expect(states.get('2026-12-09')).toBeUndefined();
  });

  it('shows no estimate dates while history is insufficient', () => {
    const hasEstimateDate = Array.from(states.values()).some((state) => state.estimate);
    expect(view.estimate.status).toBe('insufficient-history');
    expect(hasEstimateDate).toBe(false);
  });

  it('shows estimate dates only when an estimate window exists and has not expired', () => {
    const starts = ['2026-08-01', '2026-08-29', '2026-09-26', '2026-10-24'];
    const longRecords = starts.map((day) =>
      record(day, { bleeding: { classification: 'menstrual' }, menstrualStart: true }),
    );
    const longView = deriveCycleView(longRecords, { today: TODAY });
    expect(longView.estimate.status).toBe('estimate');
    const longStates = buildDayStates(longRecords, longView);
    const estimateDates = Array.from(longStates.entries())
      .filter(([, state]) => state.estimate)
      .map(([day]) => day);
    if (longView.windowStatus === 'expired') {
      expect(estimateDates).toEqual([]);
    } else {
      expect(estimateDates.length).toBeGreaterThan(0);
    }
  });
});
