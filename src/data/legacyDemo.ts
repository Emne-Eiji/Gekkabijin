/**
 * TEMPORARY COMPATIBILITY SHIM — WO-03 WP0.
 *
 * The demo-era types that the preview screens and `mockData`/`mockSelectors`
 * still import. They are kept only so the tree builds while the Stage D
 * interface integration (WP2/WP3) replaces the demo path. Nothing here is
 * stored and nothing new may import it. This file is deleted in WP3.
 */

export type ThemePreference = 'light' | 'dark' | 'system';
export type PeriodState = 'none' | 'start' | 'ongoing' | 'end';
export type FlowIntensity = 'spotting' | 'light' | 'medium' | 'heavy';
export type PainLevel = 0 | 1 | 2 | 3;
export type EnergyLevel = 'low' | 'steady' | 'high';

export interface DailyEntry {
  date: string;
  periodState: PeriodState;
  flow?: FlowIntensity;
  pain?: PainLevel;
  moods: string[];
  energy?: EnergyLevel;
  symptoms: string[];
  customSymptoms: string[];
  notes: string;
  updatedAt: string;
}

export interface CycleRecord {
  id: string;
  startDate: string;
  endDate?: string;
  lengthDays: number | null;
  periodDurationDays: number;
  isRecorded: true;
}

export interface Preferences {
  theme: ThemePreference;
  showPredictions: boolean;
  typicalCycleLength: number;
  typicalPeriodLength: number;
}

export interface InsightSummary {
  averageCycleLength: number | null;
  averagePeriodDuration: number | null;
  cycleRange: { min: number; max: number } | null;
  completedCycles: number;
  symptomCounts: Array<{ name: string; count: number }>;
}

export interface NextPeriodEstimate {
  startDate: string;
  endDate: string;
  basedOnCycles: number;
  isEstimate: true;
}

export interface RecentActivityItem {
  date: string;
  title: string;
  detail: string;
  kind: 'period' | 'symptom' | 'note' | 'mood';
}
