import { useAppState } from '../../app/AppState';
import { daysInMonth, formatLongDate, parseISODate, toISODate } from '../../lib/dateUtils';
import { getJournalDates, getPredictedPeriodDates, getRecordedPeriodDates } from '../../data/mockSelectors';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarGrid() {
  const {
    calendarMonth,
    selectedDate,
    setSelectedDate,
    todayISO,
    entries,
    cycles,
    preferences,
  } = useAppState();

  const { year, monthIndex } = calendarMonth;
  const totalDays = daysInMonth(year, monthIndex);
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const recorded = getRecordedPeriodDates(entries);
  const predicted = getPredictedPeriodDates(cycles, preferences);
  const journal = getJournalDates(entries);

  const cells: Array<{ iso: string; day: number } | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= totalDays; day++) {
    cells.push({ iso: toISODate(new Date(year, monthIndex, day)), day });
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
          const isRecorded = recorded.has(cell.iso);
          const isPredicted = predicted.has(cell.iso) && !isRecorded;
          const hasJournal = journal.has(cell.iso);
          const isToday = cell.iso === todayISO;
          const isSelected = cell.iso === selectedDate;
          const classes = [
            'calendar-day',
            isRecorded ? 'calendar-day--recorded' : '',
            isPredicted ? 'calendar-day--predicted' : '',
            hasJournal ? 'calendar-day--journal' : '',
            isToday ? 'calendar-day--today' : '',
            isSelected ? 'is-selected' : '',
          ].filter(Boolean).join(' ');
          const labelParts = [formatLongDate(cell.iso)];
          if (isRecorded) labelParts.push('recorded period day');
          if (isPredicted) labelParts.push('estimated period day');
          if (hasJournal) labelParts.push('journal entry');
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
                {isRecorded && <span className="marker marker--recorded" />}
                {isPredicted && <span className="marker marker--predicted" />}
                {hasJournal && <span className="marker marker--journal" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function getSelectedDateLabel(iso: string): string {
  return formatLongDate(iso);
}

export function isoFromParts(year: number, monthIndex: number, day: number): string {
  return toISODate(parseISODate(`${year}-${monthIndex + 1}-${day}`));
}
