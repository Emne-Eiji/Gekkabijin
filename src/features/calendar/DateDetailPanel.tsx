import { useAppState } from '../../app/AppState';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { DropIcon, EstimateIcon, JournalIcon } from '../../components/ui/Icons';
import { getPredictedPeriodDates, getRecordedPeriodDates } from '../../data/mockSelectors';
import { formatLongDate } from '../../lib/dateUtils';

export function DateDetailPanel() {
  const { selectedDate, entries, cycles, preferences, openLog } = useAppState();
  const entry = entries[selectedDate];
  const recorded = getRecordedPeriodDates(entries).has(selectedDate);
  const predicted = getPredictedPeriodDates(cycles, preferences).has(selectedDate) && !recorded;

  return (
    <Card className="date-detail" padding="lg" aria-live="polite">
      <p className="date-detail__eyebrow">Selected date</p>
      <h2 className="date-detail__title">{formatLongDate(selectedDate)}</h2>
      <div className="date-detail__badges">
        {recorded && <StatusBadge tone="recorded" icon={<DropIcon />}>Recorded period</StatusBadge>}
        {predicted && <StatusBadge tone="predicted" icon={<EstimateIcon />}>Estimated period</StatusBadge>}
        {entry && <StatusBadge tone="journal" icon={<JournalIcon />}>Journal entry</StatusBadge>}
        {!recorded && !predicted && !entry && <StatusBadge tone="neutral">No record</StatusBadge>}
      </div>

      {entry ? (
        <dl className="detail-list">
          {entry.periodState !== 'none' && (
            <div><dt>Period</dt><dd>{labelPeriod(entry.periodState)}{entry.flow ? ` · ${entry.flow} flow` : ''}</dd></div>
          )}
          {entry.pain !== undefined && <div><dt>Cramps / pain</dt><dd>{['None', 'Mild', 'Moderate', 'Strong'][entry.pain]}</dd></div>}
          {entry.moods.length > 0 && <div><dt>Mood</dt><dd>{entry.moods.join(', ')}</dd></div>}
          {entry.energy && <div><dt>Energy</dt><dd>{entry.energy}</dd></div>}
          {(entry.symptoms.length > 0 || entry.customSymptoms.length > 0) && (
            <div><dt>Symptoms</dt><dd>{[...entry.symptoms, ...entry.customSymptoms].join(', ')}</dd></div>
          )}
          {entry.notes && <div><dt>Notes</dt><dd>{entry.notes}</dd></div>}
        </dl>
      ) : (
        <EmptyState
          title="No journal entry"
          message={predicted ? 'This date is shown as an estimate. You can add a record when the day arrives.' : 'You can record how this day felt, whenever you are ready.'}
        />
      )}

      <Button onClick={() => openLog(selectedDate, 'calendar')}>
        {entry ? 'Edit this day' : 'Record this day'}
      </Button>
    </Card>
  );
}

function labelPeriod(state: string): string {
  switch (state) {
    case 'start': return 'Start';
    case 'ongoing': return 'Period day';
    case 'end': return 'End';
    default: return 'None';
  }
}
