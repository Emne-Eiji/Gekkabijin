import { useMemo } from 'react';
import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EstimateIcon, JournalIcon } from '../../components/ui/Icons';
import { CycleComparisonChart } from './CycleComparisonChart';
import { SymptomPatternList } from './SymptomPatternList';
import { getIntervalSummary, getSymptomCounts, hasSufficientHistory } from '../../data/selectors';
import { formatRange, formatShortDate } from '../../lib/dateUtils';
import { FORECAST_DISCLOSURE, GENERAL_DISCLOSURE } from '../../content/disclosures';

export function InsightsScreen() {
  const { records, view, openLog, todayISO, preferences } = useAppState();

  const intervalSummary = useMemo(() => getIntervalSummary(view), [view]);
  const symptomCounts = useMemo(() => getSymptomCounts(records), [records]);
  const durations = view.durationStatistics;
  const sufficient = hasSufficientHistory(view);
  const estimate = view.estimate;
  const showForecast =
    estimate.status === 'estimate' && view.windowStatus !== 'expired' && preferences.showEstimates;

  const bars = useMemo(() => {
    const aligned = view.eligibleStarts.length === view.intervals.length + 1;
    return view.intervals.map((days, index) => ({
      days,
      label: aligned ? formatShortDate(view.eligibleStarts[index]) : `#${index + 1}`,
    }));
  }, [view.intervals, view.eligibleStarts]);

  const forecastCard = (
    <Card padding="lg" className="insights-forecast" id="forecast">
      <div className="card-heading">
        <EstimateIcon />
        <h2>Next period forecast</h2>
      </div>
      {showForecast && estimate.status === 'estimate' ? (
        <>
          <p className="stat-display numeric">{formatRange(estimate.windowStart, estimate.windowEnd)}</p>
          <StatusBadge tone="predicted" icon={<EstimateIcon />}>Estimate only</StatusBadge>
          <p className="muted-copy">
            Calculated from your {estimate.basedOn} most recent eligible recorded interval
            {estimate.basedOn === 1 ? '' : 's'}. The range reflects the variation in those intervals.
          </p>
        </>
      ) : (
        <p className="muted-copy">
          {estimate.status !== 'estimate'
            ? 'Not enough recorded history yet. A forecast appears after at least three eligible recorded cycle intervals.'
            : !preferences.showEstimates
              ? 'Forecasts are turned off in Settings.'
              : 'The last forecast window has passed. A new forecast appears after your next recorded period start.'}
        </p>
      )}
      <p className="field-hint">{FORECAST_DISCLOSURE}</p>
    </Card>
  );

  if (!sufficient) {
    return (
      <section aria-labelledby="insights-title">
        <SectionHeader
          eyebrow="Personal patterns"
          title="Insights"
          subtitle="Gentle summaries from your recorded history. Never a diagnosis."
        />
        <Card padding="lg">
          <EmptyState
            title="Not enough history yet"
            message="Insights appear after you record at least one cycle interval (two recorded period starts) or two completed periods. There is no pressure to fill anything in."
            action={<Button onClick={() => openLog(todayISO, 'insights')}>Add a record</Button>}
          />
        </Card>
        {forecastCard}
        <Card tone="sunken" className="insights-note">
          <div className="card-heading">
            <JournalIcon />
            <h2>How to read this</h2>
          </div>
          <p className="muted-copy">{GENERAL_DISCLOSURE}</p>
        </Card>
      </section>
    );
  }

  return (
    <section aria-labelledby="insights-title">
      <SectionHeader
        eyebrow="Personal patterns"
        title="Insights"
        subtitle="Summaries from your recorded history. Estimates are labeled separately and are not medical conclusions."
      />

      {forecastCard}

      <div className="insight-stats">
        <Card>
          <p className="stat-label">Recorded cycle intervals</p>
          <p className="stat-display numeric">
            {intervalSummary.count}<span className="stat-unit"> {intervalSummary.count === 1 ? 'interval' : 'intervals'}</span>
          </p>
          <StatusBadge tone="recorded" icon={<JournalIcon />}>Recorded history</StatusBadge>
        </Card>
        <Card>
          <p className="stat-label">Average recorded interval</p>
          <p className="stat-display numeric">
            {intervalSummary.meanDays ?? '—'}<span className="stat-unit"> days</span>
          </p>
          <p className="muted-copy">Mean of the start-to-start intervals you recorded. Not a typical cycle length.</p>
        </Card>
        <Card>
          <p className="stat-label">Recorded interval range</p>
          <p className="stat-display numeric">
            {intervalSummary.count > 0 ? `${intervalSummary.minDays}–${intervalSummary.maxDays}` : '—'}
            <span className="stat-unit"> days</span>
          </p>
          <p className="muted-copy">Shortest and longest start-to-start intervals in your recorded history.</p>
        </Card>
        <Card>
          <p className="stat-label">Period duration (completed periods)</p>
          {durations.status === 'available' ? (
            <>
              <p className="stat-display numeric">
                {durations.meanDays}<span className="stat-unit"> days</span>
              </p>
              <p className="muted-copy">
                Range {durations.minDays}–{durations.maxDays} days, from {durations.periodCount} completed periods.
                Open and incomplete periods are excluded.
              </p>
            </>
          ) : (
            <p className="muted-copy">
              Not enough completed periods yet. At least two completed periods are needed; open or incomplete
              observations are not counted.
            </p>
          )}
        </Card>
      </div>

      <div className="insights-grid">
        <Card padding="lg">
          <div className="card-heading">
            <JournalIcon />
            <h2>Historical cycle comparisons</h2>
          </div>
          {bars.length > 0 ? (
            <CycleComparisonChart bars={bars} />
          ) : (
            <p className="muted-copy">No cycle intervals recorded yet.</p>
          )}
        </Card>

        <Card padding="lg">
          <div className="card-heading">
            <JournalIcon />
            <h2>Recorded symptom patterns</h2>
          </div>
          <SymptomPatternList symptoms={symptomCounts} />
        </Card>
      </div>

      <Card tone="sunken" className="insights-note">
        <div className="card-heading">
          <EstimateIcon />
          <h2>How to read this</h2>
        </div>
        <p className="muted-copy">{GENERAL_DISCLOSURE}</p>
        <p className="muted-copy">
          These summaries describe only what you have recorded. Approximate dates are never used in these
          calculations. For questions about your health, speak with a qualified healthcare professional.
        </p>
      </Card>
    </section>
  );
}
