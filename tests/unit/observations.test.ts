import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../src/domain/localDate';
import {
  approximateEnds,
  approximateStarts,
  conflictedBoundaryAssertions,
  deriveEpisodes,
  deriveLifecycleObservations,
  episodeContaining,
  isMenstrual,
  menstrualDaysInRange,
  pendingBoundaryAssertions,
} from '../../src/domain/observations';
import type { DayRecord } from '../../src/domain/types';

// Independently authored expectations, transcribed from
// docs/DOMAIN-MODEL.md §3.6 (lifecycle states), §4.1 (episodes), §4.3 and
// the D-13/D-14 association states, and from the lifecycle examples LC-01,
// LC-02, LC-03, LC-04, LC-05, LC-06, LC-07, LC-08, LC-20 of
// docs/LIFECYCLE-EXAMPLES.md.

function day(date: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date, ...extra };
}

function menstrual(date: string, extra: Partial<DayRecord> = {}): DayRecord {
  return { date, bleeding: { classification: 'menstrual' }, ...extra };
}

describe('isMenstrual — the classification gate (D-13)', () => {
  it('is true only for an explicit menstrual classification', () => {
    expect(isMenstrual(menstrual('2026-09-20'))).toBe(true);
    expect(isMenstrual(day('2026-09-20', { bleeding: { classification: 'unclassified' } }))).toBe(false);
    expect(isMenstrual(day('2026-09-20', { bleeding: { classification: 'non-menstrual' } }))).toBe(false);
    expect(isMenstrual(day('2026-09-20'))).toBe(false);
  });
});

describe('deriveEpisodes — maximal runs of consecutive menstrual days', () => {
  it('derives one episode for a contiguous run (LC-01)', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ];
    expect(deriveEpisodes(records)).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-23' },
    ]);
  });

  it('breaks the run at a missing day — never bridges a gap (LC-20)', () => {
    const records = [
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24'),
    ];
    expect(deriveEpisodes(records)).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-21' },
      { provenance: 'derived', start: '2026-09-23', end: '2026-09-24' },
    ]);
  });

  it('treats a single day as a singleton episode (scenario 4 / LC-12)', () => {
    expect(deriveEpisodes([menstrual('2026-10-05')])).toEqual([
      { provenance: 'derived', start: '2026-10-05', end: '2026-10-05' },
    ]);
  });

  it('ignores unclassified and non-menstrual days entirely', () => {
    const records = [
      menstrual('2026-09-20'),
      day('2026-09-21', { bleeding: { flow: 'spotting', classification: 'unclassified' } }),
      day('2026-09-22', { bleeding: { flow: 'spotting', classification: 'non-menstrual' } }),
      menstrual('2026-09-23'),
    ];
    expect(deriveEpisodes(records)).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-20' },
      { provenance: 'derived', start: '2026-09-23', end: '2026-09-23' },
    ]);
  });

  it('is order-independent: input array order never matters', () => {
    const records = [
      menstrual('2026-09-23'),
      menstrual('2026-09-20'),
      menstrual('2026-09-22'),
      menstrual('2026-09-21'),
    ];
    expect(deriveEpisodes(records)).toEqual([
      { provenance: 'derived', start: '2026-09-20', end: '2026-09-23' },
    ]);
  });

  it('returns no episode for an empty store or a journal-only store', () => {
    expect(deriveEpisodes([])).toEqual([]);
    expect(deriveEpisodes([day('2026-09-20', { journal: { notes: 'felt fine' } })])).toEqual([]);
  });

  it('splits runs across a month boundary correctly', () => {
    expect(deriveEpisodes([menstrual('2026-09-30'), menstrual('2026-10-01')])).toEqual([
      { provenance: 'derived', start: '2026-09-30', end: '2026-10-01' },
    ]);
    expect(deriveEpisodes([menstrual('2026-09-30'), menstrual('2026-10-02')])).toEqual([
      { provenance: 'derived', start: '2026-09-30', end: '2026-09-30' },
      { provenance: 'derived', start: '2026-10-02', end: '2026-10-02' },
    ]);
  });
});

describe('deriveLifecycleObservations — the four D-15 states', () => {
  it('state A: no start and no end (LC-01)', () => {
    const observations = deriveLifecycleObservations([
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
      menstrual('2026-09-23'),
    ]);
    expect(observations).toEqual([
      {
        provenance: 'derived',
        episodeStart: '2026-09-20',
        episodeEnd: '2026-09-23',
        start: null,
        end: null,
        state: 'no-boundaries',
      },
    ]);
  });

  it('state B: end known, start unknown (LC-02)', () => {
    const observations = deriveLifecycleObservations([
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-22', { menstrualEnd: true }),
    ]);
    expect(observations).toEqual([
      {
        provenance: 'derived',
        episodeStart: '2026-09-20',
        episodeEnd: '2026-09-22',
        start: null,
        end: '2026-09-22',
        state: 'end-only',
      },
    ]);
  });

  it('state C: start known, end unknown — the open period (LC-03)', () => {
    const observations = deriveLifecycleObservations([
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22'),
    ]);
    expect(observations).toEqual([
      {
        provenance: 'derived',
        episodeStart: '2026-09-20',
        episodeEnd: '2026-09-22',
        start: '2026-09-20',
        end: null,
        state: 'start-only',
      },
    ]);
  });

  it('state D: start and end known — the completed period (LC-04)', () => {
    const observations = deriveLifecycleObservations([
      menstrual('2026-09-20', { menstrualStart: true }),
      menstrual('2026-09-21'),
      menstrual('2026-09-22', { menstrualEnd: true }),
    ]);
    expect(observations).toEqual([
      {
        provenance: 'derived',
        episodeStart: '2026-09-20',
        episodeEnd: '2026-09-22',
        start: '2026-09-20',
        end: '2026-09-22',
        state: 'completed',
      },
    ]);
  });

  it('uses only assertions associated with a menstrual classification (D-14)', () => {
    // A start assertion on an unclassified day does not create a state-C
    // observation: the day is not even part of a menstrual episode.
    const observations = deriveLifecycleObservations([
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      day('2026-10-05', { bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true }),
    ]);
    expect(observations).toHaveLength(1);
    expect(observations[0].state).toBe('no-boundaries');
  });

  it('derives each episode on its own assertions across a gap (LC-20)', () => {
    const observations = deriveLifecycleObservations([
      menstrual('2026-09-20'),
      menstrual('2026-09-21'),
      menstrual('2026-09-23'),
      menstrual('2026-09-24', { menstrualEnd: true }),
    ]);
    expect(observations.map((o) => o.state)).toEqual(['no-boundaries', 'end-only']);
    expect(observations[1].end).toBe('2026-09-24');
  });
});

describe('pending and conflicted boundary assertions (D-14; LC-05..LC-08)', () => {
  it('pending: a start assertion on an unclassified observation (LC-05)', () => {
    expect(
      pendingBoundaryAssertions([
        day('2026-10-05', { bleeding: { flow: 'spotting', classification: 'unclassified' }, menstrualStart: true }),
      ]),
    ).toEqual(['2026-10-05']);
  });

  it('conflicted: a start assertion on a non-menstrual observation (LC-06)', () => {
    expect(
      conflictedBoundaryAssertions([
        day('2026-10-06', { bleeding: { flow: 'spotting', classification: 'non-menstrual' }, menstrualStart: true }),
      ]),
    ).toEqual(['2026-10-06']);
  });

  it('pending: an assertion on an observation-less date (LC-07, LC-08)', () => {
    expect(
      pendingBoundaryAssertions([
        day('2026-10-07', { journal: { notes: 'a note' }, menstrualStart: true }),
        day('2026-10-08', { journal: { notes: 'another' }, menstrualEnd: true }),
      ]),
    ).toEqual(['2026-10-07', '2026-10-08']);
  });

  it('associated assertions on menstrual days are neither pending nor conflicted', () => {
    const records = [menstrual('2026-09-20', { menstrualStart: true }), menstrual('2026-09-22', { menstrualEnd: true })];
    expect(pendingBoundaryAssertions(records)).toEqual([]);
    expect(conflictedBoundaryAssertions(records)).toEqual([]);
  });
});

describe('approximate boundary assertions (D-19; BC-03)', () => {
  it('collects approximate starts and ends associated with menstrual observations', () => {
    const records = [
      menstrual('2026-09-14', { menstrualStartApprox: true }),
      menstrual('2026-09-15'),
      menstrual('2026-09-16', { menstrualEndApprox: true }),
      day('2026-10-01', { menstrualStartApprox: true, bleeding: { classification: 'unclassified', flow: 'spotting' } }),
    ];
    expect(approximateStarts(records)).toEqual(['2026-09-14']);
    expect(approximateEnds(records)).toEqual(['2026-09-16']);
  });
});

describe('episodeContaining and menstrualDaysInRange', () => {
  const records = [
    menstrual('2026-09-20'),
    menstrual('2026-09-21'),
    menstrual('2026-09-22'),
  ];

  it('finds the episode containing a date', () => {
    expect(episodeContaining(records, parseLocalDate('2026-09-21'))).toEqual({
      provenance: 'derived',
      start: '2026-09-20',
      end: '2026-09-22',
    });
    expect(episodeContaining(records, parseLocalDate('2026-09-19'))).toBeNull();
    expect(episodeContaining(records, parseLocalDate('2026-09-23'))).toBeNull();
  });

  it('counts recorded menstrual days in an inclusive range (recording history)', () => {
    expect(menstrualDaysInRange(records, parseLocalDate('2026-09-20'), parseLocalDate('2026-09-22'))).toBe(3);
    expect(menstrualDaysInRange(records, parseLocalDate('2026-09-21'), parseLocalDate('2026-09-21'))).toBe(1);
    expect(menstrualDaysInRange(records, parseLocalDate('2026-09-23'), parseLocalDate('2026-09-30'))).toBe(0);
  });
});
