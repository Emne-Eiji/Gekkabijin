import type { CycleRecord, DailyEntry, Preferences } from './types';

/**
 * FICTIONAL DEMO DATA ONLY.
 * These records are invented for UI demonstration. They are not real user data,
 * are not persisted, and must be replaced by IndexedDB-backed records in the
 * production phase owned by GLM 5.4.
 */

export const DEMO_TODAY = '2026-11-29';

export const demoPreferences: Preferences = {
  theme: 'light',
  showPredictions: true,
  typicalCycleLength: 28,
  typicalPeriodLength: 5,
};

function entry(partial: Partial<DailyEntry> & { date: string }): DailyEntry {
  return {
    periodState: 'none',
    moods: [],
    symptoms: [],
    customSymptoms: [],
    notes: '',
    updatedAt: `${partial.date}T18:00:00`,
    ...partial,
  };
}

export const demoEntries: Record<string, DailyEntry> = {
  '2026-11-02': entry({
    date: '2026-11-02',
    periodState: 'start',
    flow: 'heavy',
    pain: 2,
    moods: ['tired'],
    energy: 'low',
    symptoms: ['cramps', 'fatigue'],
    notes: 'First day. Resting more today.',
  }),
  '2026-11-03': entry({
    date: '2026-11-03',
    periodState: 'ongoing',
    flow: 'heavy',
    pain: 2,
    moods: ['quiet'],
    energy: 'low',
    symptoms: ['cramps', 'backache'],
  }),
  '2026-11-04': entry({
    date: '2026-11-04',
    periodState: 'ongoing',
    flow: 'medium',
    pain: 1,
    moods: ['calm'],
    energy: 'steady',
    symptoms: ['bloating'],
  }),
  '2026-11-05': entry({
    date: '2026-11-05',
    periodState: 'ongoing',
    flow: 'light',
    pain: 0,
    moods: ['hopeful'],
    energy: 'steady',
    symptoms: [],
  }),
  '2026-11-06': entry({
    date: '2026-11-06',
    periodState: 'end',
    flow: 'spotting',
    pain: 0,
    moods: ['relieved'],
    energy: 'high',
    symptoms: [],
    notes: 'Last day, feeling lighter.',
  }),
  '2026-11-10': entry({
    date: '2026-11-10',
    moods: ['focused'],
    energy: 'high',
    symptoms: [],
    notes: 'Good energy. Short walk after work.',
  }),
  '2026-11-18': entry({
    date: '2026-11-18',
    moods: ['sensitive'],
    energy: 'steady',
    symptoms: ['headache', 'bloating'],
  }),
  '2026-11-24': entry({
    date: '2026-11-24',
    moods: ['calm'],
    energy: 'steady',
    symptoms: ['breast tenderness'],
  }),
  '2026-11-28': entry({
    date: '2026-11-28',
    moods: ['quiet'],
    energy: 'low',
    symptoms: ['fatigue'],
    notes: 'Taking it slow this evening.',
  }),
};

export const demoCycles: CycleRecord[] = [
  {
    id: 'cycle-2026-07',
    startDate: '2026-07-15',
    endDate: '2026-08-11',
    lengthDays: 28,
    periodDurationDays: 5,
    isRecorded: true,
  },
  {
    id: 'cycle-2026-08',
    startDate: '2026-08-12',
    endDate: '2026-09-08',
    lengthDays: 28,
    periodDurationDays: 4,
    isRecorded: true,
  },
  {
    id: 'cycle-2026-09',
    startDate: '2026-09-09',
    endDate: '2026-10-05',
    lengthDays: 27,
    periodDurationDays: 5,
    isRecorded: true,
  },
  {
    id: 'cycle-2026-10',
    startDate: '2026-10-06',
    endDate: '2026-11-01',
    lengthDays: 27,
    periodDurationDays: 4,
    isRecorded: true,
  },
  {
    id: 'cycle-2026-11-current',
    startDate: '2026-11-02',
    lengthDays: null,
    periodDurationDays: 5,
    isRecorded: true,
  },
];

export const symptomOptions = [
  'cramps',
  'headache',
  'bloating',
  'fatigue',
  'backache',
  'breast tenderness',
  'acne',
  'nausea',
  'sleep changes',
  'appetite changes',
];

export const moodOptions = [
  'calm',
  'happy',
  'focused',
  'quiet',
  'sensitive',
  'low',
  'anxious',
  'irritable',
  'hopeful',
  'relieved',
  'tired',
];

export const flowOptions: Array<{ value: 'spotting' | 'light' | 'medium' | 'heavy'; label: string }> = [
  { value: 'spotting', label: 'Spotting' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'heavy', label: 'Heavy' },
];

export const painOptions = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Mild' },
  { value: 2, label: 'Moderate' },
  { value: 3, label: 'Strong' },
] as const;

export const energyOptions = [
  { value: 'low', label: 'Low' },
  { value: 'steady', label: 'Steady' },
  { value: 'high', label: 'High' },
] as const;
