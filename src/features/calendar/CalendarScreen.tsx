import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { CalendarGrid } from './CalendarGrid';
import { DateDetailPanel } from './DateDetailPanel';
import { ChevronIcon, DropIcon, EstimateIcon, JournalIcon } from '../../components/ui/Icons';
import { formatMonthYear } from '../../lib/dateUtils';
import { MARKERS } from '../../data/calendarStates';
import { FORECAST_DISCLOSURE } from '../../content/disclosures';

export function CalendarScreen() {
  const { calendarMonth, setCalendarMonth, todayISO } = useAppState();
  const { year, monthIndex } = calendarMonth;

  const goMonth = (delta: number) => {
    const total = year * 12 + monthIndex + delta;
    setCalendarMonth({ year: Math.floor(total / 12), monthIndex: ((total % 12) + 12) % 12 });
  };

  const goToday = () => {
    setCalendarMonth({ year: Number(todayISO.slice(0, 4)), monthIndex: Number(todayISO.slice(5, 7)) - 1 });
  };

  return (
    <section aria-labelledby="calendar-title">
      <SectionHeader
        eyebrow="Records and estimates"
        title="Calendar"
        subtitle="Recorded days use solid marks. Estimated days use dashed outlines and are never presented as facts. Missing days mean nothing was recorded."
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
            {(Object.keys(MARKERS) as Array<keyof typeof MARKERS>).map((key) => (
              <li key={key}>
                <span className={`legend-swatch legend-swatch--${key}`} aria-hidden="true">
                  <span className={`marker ${MARKERS[key].className}`} />
                </span>
                {MARKERS[key].legend}
              </li>
            ))}
            <li>
              <span className="legend-swatch legend-swatch--predicted" aria-hidden="true" />
              <EstimateIcon /> Estimated period day (not recorded)
            </li>
            <li>
              <span className="legend-swatch legend-swatch--journal" aria-hidden="true" />
              <JournalIcon /> Journal entry
            </li>
            <li>
              <span className="legend-swatch legend-swatch--approx" aria-hidden="true">~</span>
              <DropIcon /> Approximate boundary
            </li>
          </ul>
          <p className="field-hint">{FORECAST_DISCLOSURE}</p>
          <p className="field-hint">Marker shapes and labels are a provisional treatment pending owner approval (O-06).</p>
        </Card>

        <DateDetailPanel />
      </div>
    </section>
  );
}
