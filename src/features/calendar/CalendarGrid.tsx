import { useMemo } from 'react';
import { useAppState } from '../../app/AppState';
import { daysInMonth, formatLongDate } from '../../lib/dateUtils';
import { MARKERS, buildDayStates } from '../../data/calendarStates';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarGrid() {
  const { calendarMonth, selectedDate, setSelectedDate, todayISO, records, view, preferences } = useAppState();
  const { year, monthIndex } = calendarMonth;
  const totalDays = daysInMonth(year, monthIndex);

  const dayStates = useMemo(() => buildDayStates(records, view), [records, view]);
  const firstWeekday = new Date(year, monthIndex, 1).getDay();

  const cells: Array<{ iso: string; day: number } | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= totalDays; day++) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ iso, day });
  }
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="calendar-grid" role="group" aria-label="Monthly calendar">
      <div className="calendar-grid__weekdays" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <span key={d} className="calendar-grid__weekday">{d}</span>
        ))}
      </div>
      <div className="calendar-grid__body">
        {cells.map((cell, index) => {
          if (!cell) return <span key={`blank-${index}`} className="calendar-day calendar-day--blank" aria-hidden="true" />;
          const state = dayStates.get(cell.iso);
          const marker = state?.marker ?? null;
          const isEstimate = (state?.estimate ?? false) && preferences.showEstimates && marker === null;
          const isToday = cell.iso === todayISO;
          const isSelected = cell.iso === selectedDate;
          const isFuture = cell.iso > todayISO;
          const classes = [
            'calendar-day',
            marker ? `calendar-day--state-${marker}` : '',
            isEstimate ? 'calendar-day--predicted' : '',
            state?.journal ? 'calendar-day--journal' : '',
            isToday ? 'calendar-day--today' : '',
            isFuture ? 'calendar-day--future' : '',
            isSelected ? 'is-selected' : '',
          ].filter(Boolean).join(' ');
          const labelParts = [formatLongDate(cell.iso)];
          if (marker) labelParts.push(MARKERS[marker].label);
          if (state?.approximateStart) labelParts.push('approximate period start');
          if (state?.approximateEnd) labelParts.push('approximate period end');
          if (isEstimate) labelParts.push('estimated period day, not recorded');
          if (state?.journal) labelParts.push('journal entry');
          if (state?.conflict) labelParts.push('boundary conflict flagged');
          else if (state?.pendingAssertion) labelParts.push('boundary awaiting a menstrual classification');
          else if (state?.conflictedAssertion) labelParts.push('boundary on a non-menstrual day');
          if (isToday) labelParts.push('today');
          return (
            <button
              key={cell.iso}
              type="button"
              aria-pressed={isSelected}
              aria-label={labelParts.join(', ')}
              className={classes}
              onClick={() => setSelectedDate(cell.iso)}
            >
              <span className="calendar-day__number numeric">{cell.day}</span>
              <span className="calendar-day__markers" aria-hidden="true">
                {marker && <span className={`marker ${MARKERS[marker].className}`} />}
                {isEstimate && <span className="marker marker--predicted" />}
                {state?.journal && <span className="marker marker--journal" />}
                {(state?.conflict || state?.conflictedAssertion) && <span className="marker marker--conflict" />}
                {state?.approximateStart || state?.approximateEnd ? <span className="marker marker--approx" /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
