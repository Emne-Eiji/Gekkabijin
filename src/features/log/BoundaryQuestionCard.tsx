/**
 * The optional boundary question shown at a journal event (D-20, D-21,
 * D-22, D-25). It never blocks saving. Only an explicit confirmed answer
 * creates a boundary assertion, through the domain creation paths; the other
 * answers are interaction state only and never touch a record.
 */

import { useRef, useState } from 'react';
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
  const [saving, setSaving] = useState(false);
  const [sameDateConfirm, setSameDateConfirm] = useState(false);
  const actionInFlight = useRef(false);

  // Prevent duplicate activation from writing a second assertion while an
  // answer is being saved (WO-03C, IR-06).
  const runExclusive = async (action: () => Promise<void>) => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setSaving(true);
    try {
      await action();
    } finally {
      actionInFlight.current = false;
      setSaving(false);
    }
  };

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

    const persistRecoveredStart = async (date: LocalDate) => {
      const applied = applyRecoveredStart(records, date, recoveryPrecision, eventDate);
      if (!applied.ok) {
        setError(applied.error.message);
        return;
      }
      if (!(await saveAssertionRecord(applied.value.records, date))) return;
      await saveAnswer(period, 'recovery', { state: 'answered-terminal', date: todayISO });
      finish(
        applied.value.outcome.resolvesTo === 'earlier-date'
          ? `Recorded a start on ${formatLongDate(date)}.`
          : 'Start recorded for this day.',
      );
    };

    const startedEarlier = async () => {
      const parsed = fromInput(recoveryDate, todayISO);
      if (!parsed.ok) {
        setError(parsed.error.message);
        return;
      }
      // D-20 / BC-17: a recovery date equal to the recording date resolves to
      // the "started today" path only after an explicit confirmation. No
      // assertion and no interaction answer are written before confirmation.
      if (parsed.value === eventDate) {
        setError(null);
        setSameDateConfirm(true);
        return;
      }
      await persistRecoveredStart(parsed.value);
    };

    const confirmSameDate = async () => {
      const result = applyStartConfirmation(records, eventDate);
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      if (!(await saveAssertionRecord(result.value, eventDate))) return;
      await saveAnswer(period, 'start', { state: 'answered-terminal', date: todayISO });
      setSameDateConfirm(false);
      finish('Period start marked on this day.');
    };

    return (
      <Card className="question-card" padding="lg">
        <h2>One optional question</h2>
        <p className="muted-copy">Did your period start on this day?</p>
        <div className="question-card__actions">
          <Button disabled={saving} onClick={() => void runExclusive(startedToday)}>
            Yes, it started today
          </Button>
          <Button variant="secondary" disabled={saving} onClick={() => setRecoveryOpen(true)}>
            No, it started earlier
          </Button>
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() =>
              void runExclusive(async () => {
                await saveAnswer(period, 'start', { state: 'answered-unknown', date: todayISO });
                finish('No problem — we will not ask again for this period.');
              })
            }
          >
            I don’t remember
          </Button>
          <Button variant="ghost" onClick={onDismiss}>Not now</Button>
        </div>
        {recoveryOpen && (
          <div className="recovery-form">
            {sameDateConfirm ? (
              <div role="group" aria-label="Confirm same-day period start">
                <p className="muted-copy">
                  You entered {formatLongDate(eventDate)}, which is the day of this journal event. This answer
                  will be treated as the “the period started today” path and will mark an exact period start on
                  that day.
                </p>
                <div className="question-card__actions">
                  <Button disabled={saving} onClick={() => void runExclusive(confirmSameDate)}>
                    Yes, confirm it started today
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={saving}
                    onClick={() => {
                      // Cancel writes nothing and does not advance the workflow.
                      setSameDateConfirm(false);
                      setError(null);
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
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
                  An approximate date is recorded and shown with a qualifier. It is not used in calculations until you
                  correct it to an exact date.
                </p>
                <Button disabled={saving} onClick={() => void runExclusive(startedEarlier)}>
                  Save start date
                </Button>
              </>
            )}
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
