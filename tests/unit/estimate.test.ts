import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import {
  ESTIMATE_WINDOW,
  MIN_COMPLETED_PERIODS_FOR_DURATIONS,
  MIN_INTERVALS_FOR_ESTIMATE,
  durationStatistics,
  estimate,
  percentileType7,
  roundCentreToWholeDays,
  windowStatus,
} from '../../src/domain/estimate';

// Independently authored expectations, transcribed from the worked examples
// of docs/CALCULATION-SPEC.md §7 (Examples A–E, H, I, J) and the rounding
// and threshold rules of §5.2–§5.4. Every expected date is hand-derived
// calendar arithmetic from the stated anchors.

const ANCHOR = parseLocalDate('2026-11-02');

describe('percentileType7 — linear interpolation', () => {
  it('interpolates at fractional positions (Example C: Q1 28.25, Q3 32.5)', () => {
    const sorted = [26, 28, 29, 31, 33, 34];
    expect(percentileType7(sorted, 0.25)).toBe(28.25);
    expect(percentileType7(sorted, 0.75)).toBe(32.5);
    expect(percentileType7(sorted, 0.5)).toBe(30);
  });

  it('returns the exact value at integer positions', () => {
    expect(percentileType7([27, 28, 29, 30, 31], 0.25)).toBe(28);
    expect(percentileType7([27, 28, 29, 30, 31], 0.5)).toBe(29);
    expect(percentileType7([27, 28, 29, 30, 31], 0.75)).toBe(30);
  });

  it('handles a single value and pairs', () => {
    expect(percentileType7([28], 0.25)).toBe(28);
    expect(percentileType7([28, 30], 0.5)).toBe(29);
    expect(percentileType7([28, 30], 0.25)).toBe(28.5);
  });
});

describe('roundCentreToWholeDays — half-day ties toward the later date', () => {
  it.each([
    [28, 28],
    [28.4, 28],
    [28.5, 29], // exact tie rounds up (Example D)
    [28.6, 29],
    [29.5, 30],
    [27.67, 28], // Example F mean
    [26.25, 26], // LC-16 mean
  ])('rounds %p to %i', (input, expected) => {
    expect(roundCentreToWholeDays(input)).toBe(expected);
  });
});

describe('estimate — Examples A–E of CALCULATION-SPEC §7', () => {
  it('Example A: four intervals use the arithmetic mean and min–max range', () => {
    const result = estimate([28, 30, 27, 31], ANCHOR);
    expect(result.status).toBe('estimate');
    if (result.status !== 'estimate') throw new Error('unreachable');
    expect(result.method).toBe('mean-and-min-max');
    expect(result.basedOn).toBe(4);
    expect(result.centreRaw).toBe(29);
    expect(result.centreDate).toBe('2026-12-01');
    expect(result.windowStart).toBe('2026-11-29');
    expect(result.windowEnd).toBe('2026-12-03');
  });

  it('Example B: five intervals use the median and the Type-7 IQR', () => {
    const result = estimate([27, 28, 29, 30, 31], ANCHOR);
    if (result.status !== 'estimate') throw new Error('unreachable');
    expect(result.method).toBe('median-and-type7-iqr');
    expect(result.basedOn).toBe(5);
    expect(result.centreDate).toBe('2026-12-01');
    expect(result.windowStart).toBe('2026-11-30');
    expect(result.windowEnd).toBe('2026-12-02');
  });

  it('Example C: six intervals — Q1 28.25 floors to 28, Q3 32.5 ceils to 33', () => {
    const result = estimate([26, 28, 29, 31, 33, 34], ANCHOR);
    if (result.status !== 'estimate') throw new Error('unreachable');
    expect(result.centreRaw).toBe(30);
    expect(result.lowerRaw).toBe(28.25);
    expect(result.upperRaw).toBe(32.5);
    expect(result.lowerDays).toBe(28);
    expect(result.upperDays).toBe(33);
    expect(result.centreDate).toBe('2026-12-02');
    expect(result.windowStart).toBe('2026-11-30');
    expect(result.windowEnd).toBe('2026-12-05');
  });

  it('Example D: exact half-day ties resolve toward the later date', () => {
    const medianCase = estimate([26, 28, 29, 30, 33, 34], ANCHOR);
    if (medianCase.status !== 'estimate') throw new Error('unreachable');
    expect(medianCase.centreRaw).toBe(29.5);
    expect(medianCase.centreDays).toBe(30);
    expect(medianCase.centreDate).toBe('2026-12-02');
    const meanCase = estimate([27, 28, 29, 30], ANCHOR);
    if (meanCase.status !== 'estimate') throw new Error('unreachable');
    expect(meanCase.centreRaw).toBe(28.5);
    expect(meanCase.centreDays).toBe(29);
    expect(meanCase.centreDate).toBe('2026-12-01');
  });

  it('Example E: more than six intervals — only the most recent six count', () => {
    const result = estimate([26, 27, 28, 29, 30, 31, 32, 33], ANCHOR);
    if (result.status !== 'estimate') throw new Error('unreachable');
    expect(result.basedOn).toBe(ESTIMATE_WINDOW);
    expect(result.centreDays).toBe(31); // median of [28..33] = 30.5 rounds up
    expect(result.lowerRaw).toBe(29.25);
    expect(result.upperRaw).toBe(31.75);
    expect(result.lowerDays).toBe(29);
    expect(result.upperDays).toBe(32);
    expect(result.centreDate).toBe('2026-12-03');
    expect(result.windowStart).toBe('2026-12-01');
    expect(result.windowEnd).toBe('2026-12-04');
  });

  it('Example J: below the three-interval threshold there is no estimate', () => {
    const two = estimate([28, 27], parseLocalDate('2026-10-06'));
    expect(two).toEqual({ provenance: 'estimate', status: 'insufficient-history', basedOn: 2 });
    expect(MIN_INTERVALS_FOR_ESTIMATE).toBe(3);
    const three = estimate([28, 27, 29], parseLocalDate('2026-10-06'));
    expect(three.status).toBe('estimate');
    expect(estimate([], ANCHOR)).toEqual({ provenance: 'estimate', status: 'insufficient-history', basedOn: 0 });
    expect(estimate([28], ANCHOR)).toEqual({ provenance: 'estimate', status: 'insufficient-history', basedOn: 1 });
  });

  it('unsorted interval arrays produce the same window (order independence of values)', () => {
    const sorted = estimate([26, 28, 29, 31, 33, 34], ANCHOR);
    const shuffled = estimate([33, 26, 31, 29, 34, 28], ANCHOR);
    expect(shuffled).toEqual(sorted);
  });
});

describe('windowStatus — Example H (D-08)', () => {
  const start = parseLocalDate('2026-11-30');
  const end = parseLocalDate('2026-12-05');

  it('upcoming before the window opens', () => {
    expect(windowStatus(start, end, parseLocalDate('2026-11-29'))).toBe('upcoming');
  });

  it('current while inside the window, including its final day', () => {
    expect(windowStatus(start, end, parseLocalDate('2026-12-03'))).toBe('current');
    expect(windowStatus(start, end, parseLocalDate('2026-12-05'))).toBe('current');
  });

  it('expired only after the final date has passed', () => {
    expect(windowStatus(start, end, parseLocalDate('2026-12-06'))).toBe('expired');
  });

  it('a still-current window is not hidden merely because its first date passed', () => {
    expect(windowStatus(start, end, parseLocalDate('2026-12-01'))).toBe('current');
  });
});

describe('durationStatistics — completed periods only (Example I, §5.7)', () => {
  it('mean 4.5 rounds to 5 (half-day ties round up); range 4–5', () => {
    const stats = durationStatistics([4, 5]);
    expect(stats.status).toBe('available');
    expect(stats.periodCount).toBe(2);
    expect(stats.rawMean).toBe(4.5);
    expect(stats.meanDays).toBe(5);
    expect(stats.minDays).toBe(4);
    expect(stats.maxDays).toBe(5);
  });

  it('insufficient below two completed periods', () => {
    expect(MIN_COMPLETED_PERIODS_FOR_DURATIONS).toBe(2);
    expect(durationStatistics([]).status).toBe('insufficient-history');
    expect(durationStatistics([4]).status).toBe('insufficient-history');
    expect(durationStatistics([4]).periodCount).toBe(1);
  });

  it('Example N: durations [4, 4, 3, 4, 4] — mean 3.8 rounds to 4; range 3–4', () => {
    const stats = durationStatistics([4, 4, 3, 4, 4]);
    expect(stats.meanDays).toBe(4);
    expect(stats.minDays).toBe(3);
    expect(stats.maxDays).toBe(4);
  });
});
