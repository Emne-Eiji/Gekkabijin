import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { CycleRing } from '../../components/botanical/CycleRing';
import { MoonBotanicalHeader } from '../../components/botanical/MoonBotanicalHeader';
import { DropIcon, EstimateIcon, JournalIcon, PlusIcon } from '../../components/ui/Icons';
import { getRecentActivity } from '../../data/selectors';
import { formatLongDate, formatRange, formatShortDate } from '../../lib/dateUtils';
import type { DayRecord } from '../../domain';
import type { Reminder } from '../../domain';
import { FORECAST_DISCLOSURE } from '../../content/disclosures';

function todayStatus(record: DayRecord | undefined): { label: string; tone: 'recorded' | 'neutral' } {
  if (!record) return { label: 'Nothing recorded today', tone: 'neutral' };
  const classification = record.bleeding?.classification;
  if (classification === 'menstrual') return { label: 'Period recorded today', tone: 'recorded' };
  if (classification === 'non-menstrual') {
    return { label: 'Bleeding recorded today — not classified as menstrual', tone: 'neutral' };
  }
  if (record.bleeding !== undefined) {
    return { label: 'Bleeding recorded today — not yet classified', tone: 'neutral' };
  }
  return { label: 'Journal entry recorded today', tone: 'neutral' };
}

function reminderText(reminder: Reminder): string {
  switch (reminder.type) {
    case 'incomplete-observation':
      return 'You recorded a menstrual observation with no start or end yet. You can add a boundary whenever you like. Nothing is required.';
    case 'end-only':
      return 'You recorded the end of a period, but no start date. You can add when it began in that day’s record.';
    case 'open-period':
      return `Your period that started on ${formatShortDate(reminder.key.replace('open:', ''))} is still open. Has the bleeding ended? You can record the end day if it has.`;
  }
}

function reminderLabel(reminder: Reminder): string {
  switch (reminder.type) {
    case 'incomplete-observation':
      return 'Incomplete observation';
    case 'end-only':
      return 'Period end without a start';
    case 'open-period':
      return 'Open period check-in';
  }
}

export function TodayScreen() {
  const { todayISO, records, view, reminders, preferences, openLog, navigate, dismissReminder } = useAppState();

  const todayRecord = records.find((record) => record.date === todayISO);
  const recent = getRecentActivity(records, 5);
  const status = todayStatus(todayRecord);
  const estimate = view.estimate;
  const showEstimateCard = estimate.status === 'estimate' && view.windowStatus !== 'expired' && preferences.showEstimates;

  const estimateCopy = (() => {
    if (estimate.status !== 'estimate') {
      return 'Not enough recorded history yet. An estimate appears after at least three recorded cycle intervals.';
    }
    if (!preferences.showEstimates) return 'Estimates are turned off in Settings.';
    if (view.windowStatus === 'expired') {
      return 'The last estimate window has passed. A new estimate appears after your next recorded period start.';
    }
    return null;
  })();

  return (
    <section aria-labelledby="today-title">
      <SectionHeader
        eyebrow={formatLongDate(todayISO)}
        title="Today"
        subtitle="A quiet place to notice how you feel. Record as much or as little as you like."
        action={
          <Button size="lg" onClick={() => openLog(todayISO, 'today')}>
            <PlusIcon /> Record today
          </Button>
        }
      />

      {reminders.length > 0 && (
        <Card className="reminder-card" padding="lg" id="follow-ups">
          <div className="card-heading">
            <JournalIcon />
            <h2>Gentle follow-ups</h2>
          </div>
          <p className="muted-copy">
            Optional reminders from your own records. They never change a record, and you can dismiss them
            at any time.
          </p>
          <ul className="reminder-list">
            {reminders.map((reminder) => (
              <li key={reminder.key} className="reminder-item">
                <div>
                  <p className="activity-item__title">{reminderLabel(reminder)}</p>
                  <p className="activity-item__detail">{reminderText(reminder)}</p>
                </div>
                <div className="reminder-item__actions">
                  {reminder.type === 'open-period' && (
                    <Button variant="secondary" size="sm" onClick={() => openLog(todayISO, 'today')}>
                      Record today
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void dismissReminder(reminder.key)}
                    aria-label={`Dismiss follow-up: ${reminderLabel(reminder)}`}
                  >
                    Dismiss
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="today-hero">
        <Card className="today-hero__main" padding="lg">
          <MoonBotanicalHeader />
          <div className="today-hero__content">
            <div>
              <StatusBadge tone={status.tone} icon={<DropIcon />}>
                {status.label}
              </StatusBadge>
              <h2 className="today-hero__headline">
                {view.cycleDay !== null ? (
                  <>Day <span className="numeric">{view.cycleDay}</span> since your last recorded start</>
                ) : (
                  'Your cycle, at your pace'
                )}
              </h2>
              <p className="today-hero__copy">
                {view.cycleDay !== null
                  ? 'Counted from your most recent recorded period start. Cycles can vary.'
                  : 'Record a period start and Gekkabijin will show your cycle day from your own records.'}
              </p>
            </div>
            <CycleRing cycleDay={view.cycleDay} />
          </div>
        </Card>

        <div className="today-hero__side">
          <Card>
            <div className="card-heading">
              <EstimateIcon />
              <h2>Next period estimate</h2>
            </div>
            {showEstimateCard && estimate.status === 'estimate' ? (
              <>
                <p className="stat-display numeric">{formatRange(estimate.windowStart, estimate.windowEnd)}</p>
                <StatusBadge tone="predicted" icon={<EstimateIcon />}>Estimate only</StatusBadge>
                <p className="muted-copy">
                  Based on your {estimate.basedOn} most recent eligible recorded interval
                  {estimate.basedOn === 1 ? '' : 's'}.
                </p>
                <p className="field-hint">{FORECAST_DISCLOSURE}</p>
              </>
            ) : (
              <p className="muted-copy">{estimateCopy}</p>
            )}
          </Card>

          <Card tone="sunken">
            <div className="card-heading">
              <JournalIcon />
              <h2>Today’s journal</h2>
            </div>
            {todayRecord ? (
              <p className="muted-copy">
                {todayRecord.journal?.notes?.trim()
                  ? todayRecord.journal.notes
                  : 'You have a record for today. Open it to review or update.'}
              </p>
            ) : (
              <p className="muted-copy">Nothing recorded yet today. A quick check-in takes only a moment.</p>
            )}
            <Button variant="secondary" onClick={() => openLog(todayISO, 'today')}>
              {todayRecord ? 'Open today’s record' : 'Start a quick check-in'}
            </Button>
          </Card>
        </div>
      </div>

      <Card className="recent-card" padding="lg">
        <div className="card-heading card-heading--between">
          <div className="card-heading__group">
            <JournalIcon />
            <h2>Recent activity</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('calendar')}>View calendar</Button>
        </div>
        {recent.length > 0 ? (
          <ul className="activity-list">
            {recent.map((item) => (
              <li key={item.date} className="activity-item">
                <span className={`activity-item__dot activity-item__dot--${item.kind}`} aria-hidden="true" />
                <div className="activity-item__body">
                  <p className="activity-item__title">{item.title}</p>
                  <p
                    className={`activity-item__detail${item.kind === 'note' ? ' activity-item__detail--note' : ''}${item.kind === 'note' || item.kind === 'symptom' ? ' activity-item__detail--user-text' : ''}`}
                  >
                    {item.detail}
                  </p>
                </div>
                <time className="activity-item__date numeric" dateTime={item.date}>{formatShortDate(item.date)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No activity yet"
            message="When you record days, bleeding, symptoms or notes, they will appear here as a gentle history."
            action={<Button onClick={() => openLog(todayISO, 'today')}>Record your first day</Button>}
          />
        )}
      </Card>
    </section>
  );
}
