import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { LoadingSkeleton } from '../../components/layout/LoadingSkeleton';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EstimateIcon, JournalIcon } from '../../components/ui/Icons';
import { CycleComparisonChart } from './CycleComparisonChart';
import { SymptomPatternList } from './SymptomPatternList';
import { getInsightSummary, hasSufficientHistory } from '../../data/mockSelectors';

export function InsightsScreen() {
  const { cycles, entries, isLoading, openLog, todayISO } = useAppState();

  if (isLoading) return <LoadingSkeleton />;

  const summary = getInsightSummary(cycles, entries);
  const sufficient = hasSufficientHistory(cycles);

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
            message="Insights become useful after a few recorded cycles. There is no pressure to fill anything in — add records whenever it feels helpful."
            action={<Button onClick={() => openLog(todayISO, 'insights')}>Add a record</Button>}
          />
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

      <div className="insight-stats">
        <Card>
          <p className="stat-label">Average cycle length</p>
          <p className="stat-display numeric">{summary.averageCycleLength ?? '—'}<span className="stat-unit"> days</span></p>
          <StatusBadge tone="recorded" icon={<JournalIcon />}>Recorded history</StatusBadge>
        </Card>
        <Card>
          <p className="stat-label">Average period duration</p>
          <p className="stat-display numeric">{summary.averagePeriodDuration ?? '—'}<span className="stat-unit"> days</span></p>
          <StatusBadge tone="recorded" icon={<JournalIcon />}>Recorded history</StatusBadge>
        </Card>
        <Card>
          <p className="stat-label">Cycle variability</p>
          <p className="stat-display numeric">
            {summary.cycleRange ? `${summary.cycleRange.min}–${summary.cycleRange.max}` : '—'}
            <span className="stat-unit"> days</span>
          </p>
          <p className="muted-copy">Variation is common and does not by itself mean something is wrong.</p>
        </Card>
      </div>

      <div className="insights-grid">
        <Card padding="lg">
          <div className="card-heading">
            <JournalIcon />
            <h2>Historical cycle comparisons</h2>
          </div>
          <CycleComparisonChart cycles={cycles} />
        </Card>

        <Card padding="lg">
          <div className="card-heading">
            <JournalIcon />
            <h2>Recorded symptom patterns</h2>
          </div>
          <SymptomPatternList symptoms={summary.symptomCounts} />
        </Card>
      </div>

      <Card tone="sunken" className="insights-note">
        <div className="card-heading">
          <EstimateIcon />
          <h2>How to read this</h2>
        </div>
        <p className="muted-copy">
          These summaries describe only what you have recorded. They do not diagnose conditions,
          recommend treatment, detect pregnancy, or guarantee ovulation or fertility. If something
          feels concerning to you, a qualified health professional can help interpret it in context.
        </p>
      </Card>
    </section>
  );
}
