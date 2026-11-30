import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { LoadingSkeleton } from '../../components/layout/LoadingSkeleton';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { CalendarGrid } from './CalendarGrid';
import { DateDetailPanel } from './DateDetailPanel';
import { ChevronIcon, DropIcon, EstimateIcon, JournalIcon } from '../../components/ui/Icons';
import { formatMonthYear } from '../../lib/dateUtils';

export function CalendarScreen() {
  const { calendarMonth, setCalendarMonth, todayISO, isLoading } = useAppState();
  const { year, monthIndex } = calendarMonth;

  if (isLoading) return <LoadingSkeleton />;

  const goMonth = (delta: number) => {
    const date = new Date(year, monthIndex + delta, 1);
    setCalendarMonth({ year: date.getFullYear(), monthIndex: date.getMonth() });
  };

  const goToday = () => {
    const [y, m] = todayISO.split('-').map(Number);
    setCalendarMonth({ year: y, monthIndex: m - 1 });
  };

  return (
    <section aria-labelledby="calendar-title">
      <SectionHeader
        eyebrow="Records and estimates"
        title="Calendar"
        subtitle="Recorded days are shown with solid marks. Estimated days use dashed outlines and are never presented as facts."
      />

      <div className="calendar-layout">
        <Card padding="lg" className="calendar-card">
          <div className="calendar-toolbar">
            <Button variant="ghost" size="sm" onClick={() => goMonth(-1)} aria-label="Previous month">
              <ChevronIcon direction="left" />
            </Button>
            <h2 className="calendar-toolbar__title">{formatMonthYear(year, monthIndex)}</h2>
            <Button variant="ghost" size="sm" onClick={() => goMonth(1)} aria-label="Next month">
              <ChevronIcon direction="right" />
            </Button>
            <Button variant="secondary" size="sm" onClick={goToday}>Today</Button>
          </div>

          <CalendarGrid />

          <ul className="calendar-legend" aria-label="Calendar legend">
            <li><span className="legend-swatch legend-swatch--recorded" aria-hidden="true" /><DropIcon /> Recorded period</li>
            <li><span className="legend-swatch legend-swatch--predicted" aria-hidden="true" /><EstimateIcon /> Estimated period</li>
            <li><span className="legend-swatch legend-swatch--journal" aria-hidden="true" /><JournalIcon /> Journal entry</li>
          </ul>
        </Card>

        <DateDetailPanel />
      </div>
    </section>
  );
}
