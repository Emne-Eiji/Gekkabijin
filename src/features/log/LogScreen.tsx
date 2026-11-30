import { useEffect, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { FlowSelector } from './FlowSelector';
import { SymptomSelector } from './SymptomSelector';
import { MoodEnergySelector } from './MoodEnergySelector';
import { ChevronIcon } from '../../components/ui/Icons';
import { painOptions } from '../../data/mockData';
import type { DailyEntry, EnergyLevel, FlowIntensity, PainLevel, PeriodState } from '../../data/types';
import { addDays, formatLongDate } from '../../lib/dateUtils';

const periodOptions = [
  { value: 'none', label: 'No period' },
  { value: 'start', label: 'Start' },
  { value: 'ongoing', label: 'Period day' },
  { value: 'end', label: 'End' },
] as const;

function blankEntry(date: string): DailyEntry {
  return {
    date,
    periodState: 'none',
    moods: [],
    symptoms: [],
    customSymptoms: [],
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

export function LogScreen() {
  const { logDate, logReturnTo, entries, saveEntry, closeLog, openLog, isLoading } = useAppState();
  const existing = entries[logDate];
  const [draft, setDraft] = useState<DailyEntry>(() => existing ?? blankEntry(logDate));
  const [saved, setSaved] = useState(false);

  // Reset draft when the selected log date changes.
  useEffect(() => {
    setDraft(entries[logDate] ?? blankEntry(logDate));
    setSaved(false);
  }, [logDate]);

  if (isLoading) return <div className="loading-skeleton" aria-busy="true"><span className="sr-only">Loading…</span></div>;

  const patch = (changes: Partial<DailyEntry>) => {
    setDraft((prev) => ({ ...prev, ...changes }));
    setSaved(false);
  };

  const toggleInList = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const handleSave = () => {
    saveEntry({ ...draft, updatedAt: new Date().toISOString() });
    setSaved(true);
  };

  const showFlow = draft.periodState !== 'none';

  return (
    <section aria-labelledby="log-title">
      <SectionHeader
        eyebrow="Daily record"
        title="Log"
        subtitle="Record only what feels useful. Every field is optional."
        showDemoNotice={false}
        action={
          <Button variant="ghost" onClick={closeLog}>Close</Button>
        }
      />

      <Card className="log-date-card" padding="sm">
        <Button variant="ghost" size="sm" onClick={() => openLog(addDays(logDate, -1), logReturnTo)} aria-label="Previous day">
          <ChevronIcon direction="left" />
        </Button>
        <div className="log-date-card__center">
          <p className="log-date-card__label">Recording for</p>
          <p className="log-date-card__date numeric">{formatLongDate(logDate)}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => openLog(addDays(logDate, 1), logReturnTo)} aria-label="Next day">
          <ChevronIcon direction="right" />
        </Button>
      </Card>

      <div className="log-grid">
        <Card padding="lg">
          <h2 className="log-section-title">Period</h2>
          <SegmentedControl
            label="Period status"
            name="period-state"
            options={periodOptions}
            value={draft.periodState}
            onChange={(value) => patch({ periodState: value as PeriodState, flow: value === 'none' ? undefined : draft.flow })}
          />
          {showFlow && (
            <div className="log-field">
              <p className="field-label">Flow intensity</p>
              <FlowSelector value={draft.flow} onChange={(flow: FlowIntensity) => patch({ flow })} />
            </div>
          )}
          <div className="log-field">
            <SegmentedControl
              label="Cramps / pain"
              name="pain"
              options={painOptions}
              value={draft.pain}
              onChange={(pain) => patch({ pain: pain as PainLevel })}
            />
          </div>
        </Card>

        <Card padding="lg">
          <h2 className="log-section-title">Mood & energy</h2>
          <MoodEnergySelector
            moods={draft.moods}
            energy={draft.energy}
            onToggleMood={(mood) => patch({ moods: toggleInList(draft.moods, mood) })}
            onEnergyChange={(energy: EnergyLevel) => patch({ energy })}
          />
        </Card>

        <Card padding="lg">
          <h2 className="log-section-title">Physical symptoms</h2>
          <SymptomSelector
            symptoms={draft.symptoms}
            customSymptoms={draft.customSymptoms}
            onToggleSymptom={(symptom) => patch({ symptoms: toggleInList(draft.symptoms, symptom) })}
            onAddCustom={(symptom) => patch({ customSymptoms: toggleInList(draft.customSymptoms, symptom) })}
          />
        </Card>

        <Card padding="lg">
          <h2 className="log-section-title">Personal notes</h2>
          <label className="sr-only" htmlFor="log-notes">Personal notes</label>
          <textarea
            id="log-notes"
            className="textarea"
            rows={5}
            value={draft.notes}
            placeholder="Anything you want to remember about this day…"
            onChange={(e) => patch({ notes: e.target.value })}
          />
          <p className="field-hint">Notes stay in temporary demo memory in this preview.</p>
        </Card>
      </div>

      <div className="log-actions">
        <p className="log-actions__hint" role="status">
          {saved ? 'Saved to temporary demo state. Not stored on this device.' : 'You can save a partial entry at any time.'}
        </p>
        <div className="log-actions__buttons">
          <Button variant="secondary" onClick={closeLog}>Cancel</Button>
          <Button onClick={handleSave}>Save demo entry</Button>
        </div>
      </div>
    </section>
  );
}
