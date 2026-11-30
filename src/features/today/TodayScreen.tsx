import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { LoadingSkeleton } from '../../components/layout/LoadingSkeleton';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { CycleRing } from '../../components/botanical/CycleRing';
import { MoonBotanicalHeader } from '../../components/botanical/MoonBotanicalHeader';
import { DropIcon, EstimateIcon, JournalIcon, PlusIcon } from '../../components/ui/Icons';
import {
  getCycleDay,
  getNextPeriodEstimate,
  getRecentActivity,
  hasSufficientHistory,
} from '../../data/mockSelectors';
import { formatLongDate, formatRange, formatShortDate } from '../../lib/dateUtils';

export function TodayScreen() {
  const { todayISO, cycles, entries, preferences, isLoading, openLog, navigate } = useAppState();

  if (isLoading) return <LoadingSkeleton />;

  const cycleDay = getCycleDay(cycles, todayISO);
  const estimate = getNextPeriodEstimate(cycles, preferences);
  const recent = getRecentActivity(entries);
  const todayEntry = entries[todayISO];
  const sufficient = hasSufficientHistory(cycles);
  const avgCycle = preferences.typicalCycleLength;
  const avgPeriod = preferences.typicalPeriodLength;

  const periodStatus = todayEntry?.periodState && todayEntry.periodState !== 'none'
    ? 'Period recorded today'
    : 'No period recorded today';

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

      <div className="today-hero">
        <Card className="today-hero__main" padding="lg">
          <MoonBotanicalHeader />
          <div className="today-hero__content">
            <div>
              <StatusBadge tone={todayEntry?.periodState && todayEntry.periodState !== 'none' ? 'recorded' : 'neutral'} icon={<DropIcon />}>
                {periodStatus}
              </StatusBadge>
              <h2 className="today-hero__headline">
                {cycleDay ? <>Day <span className="numeric">{cycleDay}</span> of your cycle</> : 'Your cycle, at your pace'}
              </h2>
              <p className="today-hero__copy">
                {cycleDay
                  ? 'Based on your recorded history. Cycles can vary, and that is okay.'
                  : 'Add a few records and Gekkabijin will begin to show your personal patterns.'}
              </p>
            </div>
            <CycleRing cycleDay={cycleDay} cycleLength={avgCycle} periodLength={avgPeriod} />
          </div>
        </Card>

        <div className="today-hero__side">
          <Card>
            <div className="card-heading">
              <EstimateIcon />
              <h2>Next period estimate</h2>
            </div>
            {estimate ? (
              <>
                <p className="stat-display numeric">{formatRange(estimate.startDate, estimate.endDate)}</p>
                <StatusBadge tone="predicted" icon={<EstimateIcon />}>Estimate only</StatusBadge>
                <p className="muted-copy">
                  Based on {estimate.basedOnCycles} recorded cycles. This is an estimate, not a
                  certainty, and not a medical or fertility indicator.
                </p>
              </>
            ) : (
              <p className="muted-copy">
                {sufficient
                  ? 'Estimates are turned off in Settings.'
                  : 'Not enough recorded history yet. Estimates appear after more cycles are recorded.'}
              </p>
            )}
          </Card>

          <Card tone="sunken">
            <div className="card-heading">
              <JournalIcon />
              <h2>Today’s journal</h2>
            </div>
            {todayEntry ? (
              <p className="muted-copy">
                {todayEntry.notes || 'You have a demo entry for today. Open it to review or update.'}
              </p>
            ) : (
              <p className="muted-copy">Nothing recorded yet today. A quick check-in takes only a moment.</p>
            )}
            <Button variant="secondary" onClick={() => openLog(todayISO, 'today')}>
              {todayEntry ? 'Open today’s record' : 'Start a quick check-in'}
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
                  <p className="activity-item__detail">{item.detail}</p>
                </div>
                <time className="activity-item__date numeric" dateTime={item.date}>{formatShortDate(item.date)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No activity yet"
            message="When you record days, symptoms or notes, they will appear here as a gentle history."
            action={<Button onClick={() => openLog(todayISO, 'today')}>Record your first day</Button>}
          />
        )}
      </Card>
    </section>
  );
}
