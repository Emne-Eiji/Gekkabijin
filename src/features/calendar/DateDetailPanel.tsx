import { Fragment, useMemo } from 'react';
import { useAppState } from '../../app/AppState';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { DropIcon, EstimateIcon, JournalIcon } from '../../components/ui/Icons';
import { MARKERS, buildDayStates } from '../../data/calendarStates';
import { formatLongDate } from '../../lib/dateUtils';

const flowLabels: Record<string, string> = {
  spotting: 'Spotting',
  light: 'Light',
  medium: 'Medium',
  heavy: 'Heavy',
};

const classificationLabels: Record<string, string> = {
  unclassified: 'Not classified',
  menstrual: 'Menstrual period',
  'non-menstrual': 'Not menstrual',
};

export function DateDetailPanel() {
  const { selectedDate, todayISO, records, view, preferences, openLog } = useAppState();
  const record = records.find((item) => item.date === selectedDate);
  const dayStates = useMemo(() => buildDayStates(records, view), [records, view]);
  const state = dayStates.get(selectedDate);
  const marker = state?.marker ?? null;
  const isEstimate = (state?.estimate ?? false) && preferences.showEstimates && marker === null;
  const isFuture = selectedDate > todayISO;
  const symptomItems = [
    ...(record?.journal?.symptoms ?? []).map((text) => ({ text, userText: false })),
    ...(record?.journal?.customSymptoms ?? []).map((text) => ({ text, userText: true })),
  ];

  return (
    <Card className="date-detail" padding="lg">
      <p className="date-detail__eyebrow">Selected date</p>
      <h2 className="date-detail__title">{formatLongDate(selectedDate)}</h2>
      <div className="date-detail__badges">
        {marker && <StatusBadge tone="recorded" icon={<DropIcon />}>{MARKERS[marker].label}</StatusBadge>}
        {state?.approximateStart && <StatusBadge tone="warning">Approximate start</StatusBadge>}
        {state?.approximateEnd && <StatusBadge tone="warning">Approximate end</StatusBadge>}
        {state?.journal && <StatusBadge tone="journal" icon={<JournalIcon />}>Journal entry</StatusBadge>}
        {isEstimate && <StatusBadge tone="predicted" icon={<EstimateIcon />}>Estimated period day</StatusBadge>}
        {state?.conflict && <StatusBadge tone="warning">Boundary conflict — needs review</StatusBadge>}
        {!state?.conflict && state?.pendingAssertion && (
          <StatusBadge tone="warning">Boundary kept — not yet classified as menstrual</StatusBadge>
        )}
        {!state?.conflict && state?.conflictedAssertion && (
          <StatusBadge tone="warning">Boundary on a non-menstrual day — conflict</StatusBadge>
        )}
        {!marker && !isEstimate && !state?.journal && !state?.pendingAssertion && !state?.conflictedAssertion && (
          <StatusBadge tone="neutral">No record</StatusBadge>
        )}
      </div>

      {record ? (
        <dl className="detail-list">
          {record.bleeding && (
            <div>
              <dt>Bleeding</dt>
              <dd className="detail-list__value">
                {classificationLabels[record.bleeding.classification] ?? record.bleeding.classification}
                {record.bleeding.flow ? ` · ${flowLabels[record.bleeding.flow] ?? record.bleeding.flow} flow` : ''}
              </dd>
            </div>
          )}
          {(record.menstrualStart || record.menstrualStartApprox) && (
            <div>
              <dt>Period start</dt>
              <dd className="detail-list__value">{record.menstrualStartApprox ? 'Approximate date — recorded, not used in calculations until corrected to an exact date' : 'Exact date'}</dd>
            </div>
          )}
          {(record.menstrualEnd || record.menstrualEndApprox) && (
            <div>
              <dt>Period end</dt>
              <dd className="detail-list__value">{record.menstrualEndApprox ? 'Approximate date — recorded, not used in calculations until corrected to an exact date' : 'Exact date'}</dd>
            </div>
          )}
          {record.journal?.pain !== undefined && (
            <div><dt>Cramps / pain</dt><dd className="detail-list__value">{['None', 'Mild', 'Moderate', 'Strong'][record.journal.pain]}</dd></div>
          )}
          {(record.journal?.moods?.length ?? 0) > 0 && (
            <div><dt>Mood</dt><dd className="detail-list__value">{record.journal?.moods?.join(', ')}</dd></div>
          )}
          {record.journal?.energy && (
            <div><dt>Energy</dt><dd className="detail-list__value">{record.journal.energy}</dd></div>
          )}
          {symptomItems.length > 0 && (
            <div>
              <dt>Symptoms</dt>
              <dd>
                {symptomItems.map((item, index) => (
                  <Fragment key={`${item.userText ? 'user' : 'known'}-${item.text}`}>
                    {index > 0 && ', '}
                    <span className={item.userText ? 'detail-list__user-text' : 'detail-list__value'}>
                      {item.text}
                    </span>
                  </Fragment>
                ))}
              </dd>
            </div>
          )}
          {record.journal?.notes && (
            <div><dt>Notes</dt><dd className="detail-list__user-text">{record.journal.notes}</dd></div>
          )}
        </dl>
      ) : (
        <EmptyState
          title={isEstimate ? 'Estimated period day' : 'No record for this day'}
          message={
            isEstimate
              ? 'This day is only an estimate from your recorded history. It is not a record, and nothing was assumed about it.'
              : 'A day without a record means only that nothing was recorded. It does not mean bleeding did or did not happen.'
          }
        />
      )}

      {isEstimate && (
        <p className="field-hint">
          This day falls in the current estimate window. It is a mathematical forecast from your recorded history,
          not a record, medical advice or a clinical prediction. The estimate is separate from your record.
        </p>
      )}

      <Button onClick={() => openLog(selectedDate, 'calendar')} disabled={isFuture}>
        {record ? 'Edit this day' : 'Record this day'}
      </Button>
      {isFuture && <p className="field-hint">Future dates can’t be recorded — the journal records what happened.</p>}
    </Card>
  );
}
