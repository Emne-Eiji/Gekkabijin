/**
 * The optional boundary question shown at a journal event (D-20, D-21,
 * D-22, D-25). It never blocks saving. Only an explicit confirmed answer
 * creates a boundary assertion, through the domain creation paths; the other
 * answers are interaction state only and never touch a record.
 */

import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import {
  addDays,
  applyEndConfirmation,
  applyRecoveredStart,
  applyStartConfirmation,
  fromInput,
  type DayRecord,
  type EventQuestion,
  type LocalDate,
} from '../../domain';
import { formatLongDate, formatShortDate } from '../../lib/dateUtils';

interface BoundaryQuestionCardProps {
  question: EventQuestion;
  eventDate: LocalDate;
  onDismiss: () => void;
}

export function BoundaryQuestionCard({ question, eventDate, onDismiss }: BoundaryQuestionCardProps) {
  const { records, todayISO, saveRecord, saveAnswer } = useAppState();
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryDate, setRecoveryDate] = useState<string>(addDays(eventDate, -1));
  const [recoveryPrecision, setRecoveryPrecision] = useState<'exact' | 'approximate'>('exact');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const periodOf = (key: string): LocalDate => key.split(':')[0] as LocalDate;

  const finish = (message: string) => {
    setError(null);
    setDone(message);
    setRecoveryOpen(false);
  };

  const recordFor = (date: LocalDate) => records.find((record) => record.date === date);

  const saveAssertionRecord = async (updated: readonly DayRecord[], date: LocalDate): Promise<boolean> => {
    const next = updated.find((record) => record.date === date);
    if (!next) return false;
    const existing = recordFor(date);
    const result = await saveRecord(next, existing ? 'update' : 'create');
    if (!result.ok) {
      setError(result.error.message);
      return false;
    }
    return true;
  };

  if (done) {
    return (
      <Card className="question-card" padding="lg">
        <h2>Thank you</h2>
        <p className="muted-copy" role="status">{done}</p>
        <Button variant="secondary" onClick={onDismiss}>Close</Button>
      </Card>
    );
  }

  if (question.type === 'conflict-resolution') {
    return (
      <Card className="question-card" padding="lg">
        <h2>Some boundary records overlap</h2>
        <p className="muted-copy">
          Two records claim a start or end that does not fit together. Nothing was changed or moved. Open the
          flagged days in the Calendar and correct or remove the boundary that is not right.
        </p>
        <Button variant="secondary" onClick={onDismiss}>OK</Button>
      </Card>
    );
  }

  if (question.type === 'open-period-resolution') {
    return (
      <Card className="question-card" padding="lg">
        <h2>One earlier period has no recorded end</h2>
        <p className="muted-copy">
          Your period that started on {formatLongDate(question.openStart)} has no recorded end. It stays open
          until you add one — you can record the last day in that day’s record whenever you like.
        </p>
        <Button variant="secondary" onClick={onDismiss}>OK</Button>
      </Card>
    );
  }

  if (question.type === 'start-question') {
    const period = periodOf(question.key);

    const startedToday = async () => {
      const result = applyStartConfirmation(records, eventDate);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      if (!(await saveAssertionRecord(result.value, eventDate))) return;
      await saveAnswer(period, 'start', { state: 'answered-terminal', date: todayISO });
      finish('Period start marked on this day.');
    };

    const startedEarlier = async () => {
      const parsed = fromInput(recoveryDate, todayISO);
      if (!parsed.ok) {
        setError(parsed.error.message);
        return;
      }
      const applied = applyRecoveredStart(records, parsed.value, recoveryPrecision, eventDate);
      if (!applied.ok) {
        setError(applied.error.message);
        return;
      }
      if (!(await saveAssertionRecord(applied.value.records, parsed.value))) return;
      await saveAnswer(period, 'recovery', { state: 'answered-terminal', date: todayISO });
      finish(
        applied.value.outcome.resolvesTo === 'earlier-date'
          ? `Recorded a start on ${formatLongDate(parsed.value)}.`
          : 'Start recorded for this day.',
      );
    };

    return (
      <Card className="question-card" padding="lg">
        <h2>One optional question</h2>
        <p className="muted-copy">Did your period start on this day?</p>
        <div className="question-card__actions">
          <Button onClick={() => void startedToday()}>Yes, it started today</Button>
          <Button variant="secondary" onClick={() => setRecoveryOpen(true)}>No, it started earlier</Button>
          <Button
            variant="ghost"
            onClick={() => {
              void saveAnswer(period, 'start', { state: 'answered-unknown', date: todayISO });
              finish('No problem — we will not ask again for this period.');
            }}
          >
            I don’t remember
          </Button>
          <Button variant="ghost" onClick={onDismiss}>Not now</Button>
        </div>
        {recoveryOpen && (
          <div className="recovery-form">
            <label className="field" htmlFor="recovery-date">
              <span className="field-label">When did it start?</span>
              <input
                id="recovery-date"
                className="input"
                type="date"
                value={recoveryDate}
                max={eventDate}
                onChange={(e) => setRecoveryDate(e.target.value)}
              />
            </label>
            <SegmentedControl
              label="Date precision"
              name="recovery-precision"
              options={[
                { value: 'exact', label: 'Exact' },
                { value: 'approximate', label: 'Approximate' },
              ]}
              value={recoveryPrecision}
              onChange={(value) => setRecoveryPrecision(value as 'exact' | 'approximate')}
            />
            <p className="field-hint">
              An approximate date is kept and shown with a qualifier, but it is never used in calculations.
            </p>
            <Button onClick={() => void startedEarlier()}>Save start date</Button>
          </div>
        )}
        {error && <p role="alert" className="field-error">{error}</p>}
      </Card>
    );
  }

  if (question.type !== 'end-question') return null;

  // end-question
  const period = periodOf(question.key);

  const endToday = async () => {
    const result = applyEndConfirmation(records, eventDate);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    if (!(await saveAssertionRecord(result.value, eventDate))) return;
    await saveAnswer(period, 'end', { state: 'answered-terminal', date: todayISO });
    finish('Period end marked on this day.');
  };

  const answerWithoutRecord = async (
    state: 'answered-continuing' | 'answered-unsure',
    message: string,
  ) => {
    await saveAnswer(period, 'end', { state, date: todayISO });
    finish(message);
  };

  return (
    <Card className="question-card" padding="lg">
      <h2>One optional question</h2>
      <p className="muted-copy">
        Is {formatShortDate(eventDate)} the last day of this period? You can skip this — nothing changes in
        your record.
      </p>
      <div className="question-card__actions">
        <Button onClick={() => void endToday()}>Yes, today is the last day</Button>
        <Button
          variant="secondary"
          onClick={() => void answerWithoutRecord('answered-continuing', 'Thank you. Nothing was changed.')}
        >
          No, my period is continuing
        </Button>
        <Button
          variant="ghost"
          onClick={() => void answerWithoutRecord('answered-unsure', 'Thank you. Nothing was changed.')}
        >
          I’m not sure
        </Button>
        <Button variant="ghost" onClick={onDismiss}>Not now</Button>
      </div>
      {error && <p role="alert" className="field-error">{error}</p>}
    </Card>
  );
}
