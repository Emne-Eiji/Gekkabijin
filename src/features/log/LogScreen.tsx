import { useEffect, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { Toggle } from '../../components/ui/Toggle';
import { Chip } from '../../components/ui/Chip';
import { Dialog } from '../../components/ui/Dialog';
import { FlowSelector } from './FlowSelector';
import { SymptomSelector } from './SymptomSelector';
import { MoodEnergySelector } from './MoodEnergySelector';
import { BoundaryQuestionCard } from './BoundaryQuestionCard';
import { ChevronIcon } from '../../components/ui/Icons';
import {
  CONTENT_LIMITS,
  questionAtEvent,
  validateDayRecord,
  type BleedingClassification,
  type DayRecord,
  type EnergyLevel,
  type EventQuestion,
  type FlowIntensity,
  type LocalDate,
  type Mood,
  type PainLevel,
  type Symptom,
} from '../../domain';
import {
  blankDraft,
  draftFromRecord,
  draftHasContent,
  recordFromDraft,
  toggleBoundary,
} from '../../data/recordDraft';
import type { RecordDraft } from '../../data/types';
import { addDays, formatLongDate } from '../../lib/dateUtils';

const classificationOptions: ReadonlyArray<{ value: BleedingClassification; label: string }> = [
  { value: 'unclassified', label: 'Not classified' },
  { value: 'menstrual', label: 'Menstrual period' },
  { value: 'non-menstrual', label: 'Not menstrual' },
];

const painOptions: ReadonlyArray<{ value: PainLevel; label: string }> = [
  { value: 0, label: 'None' },
  { value: 1, label: 'Mild' },
  { value: 2, label: 'Moderate' },
  { value: 3, label: 'Strong' },
];

function toggleInList<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function LogScreen() {
  const {
    logDate,
    logReturnTo,
    todayISO,
    records,
    interaction,
    openLog,
    closeLog,
    saveRecord,
    deleteRecord,
    noteQuestionPresented,
  } = useAppState();

  const existing = records.find((record) => record.date === logDate);
  const [draft, setDraft] = useState<RecordDraft>(() => draftFromRecord(existing, logDate));
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [question, setQuestion] = useState<EventQuestion | null>(null);

  // Reset the editor when the selected day changes.
  useEffect(() => {
    setDraft(draftFromRecord(records.find((record) => record.date === logDate), logDate));
    setError(null);
    setStatusMsg(null);
    setQuestion(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logDate]);

  const patch = (changes: Partial<RecordDraft>) => {
    setDraft((previous) => ({ ...previous, ...changes }));
    setError(null);
    setStatusMsg(null);
  };

  const handleSave = async () => {
    setError(null);
    setStatusMsg(null);
    if (!draftHasContent(draft)) {
      setError('Add at least one observation, boundary or note before saving. To remove this day, use Delete record.');
      return;
    }
    const validated = validateDayRecord(recordFromDraft(draft), { today: todayISO });
    if (!validated.ok) {
      setError(validated.error.message);
      return;
    }
    const mode = existing ? 'update' : 'create';
    const result = await saveRecord(validated.value, mode);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setStatusMsg('Saved on this device.');
    const nextRecords: readonly DayRecord[] = existing
      ? records.map((record) => (record.date === logDate ? result.value : record))
      : [...records, result.value];
    const nextQuestion = questionAtEvent(nextRecords, logDate, interaction);
    setQuestion(nextQuestion.type === 'none' ? null : nextQuestion);
    if (nextQuestion.type === 'start-question') {
      void noteQuestionPresented(nextQuestion.key.split(':')[0] as LocalDate, 'start');
    } else if (nextQuestion.type === 'end-question') {
      void noteQuestionPresented(nextQuestion.key.split(':')[0] as LocalDate, 'end');
    }
  };

  const handleDelete = async () => {
    const result = await deleteRecord(logDate);
    setConfirmDelete(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setDraft(blankDraft(logDate));
    setQuestion(null);
    setStatusMsg('Record deleted from this device.');
  };

  const hasBleeding = draft.hasBleeding;

  return (
    <section aria-labelledby="log-title">
      <SectionHeader
        eyebrow="Daily record"
        title="Log"
        subtitle="Record only what feels useful. Every field is optional."
        action={
          <Button variant="ghost" onClick={closeLog}>Close</Button>
        }
      />

      <Card className="log-date-card" padding="sm">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => openLog(addDays(logDate, -1), logReturnTo)}
          aria-label="Previous day"
        >
          <ChevronIcon direction="left" />
        </Button>
        <div className="log-date-card__center">
          <p className="log-date-card__label">Recording for</p>
          <p className="log-date-card__date numeric">{formatLongDate(logDate)}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => openLog(addDays(logDate, 1), logReturnTo)}
          aria-label="Next day"
          disabled={logDate >= todayISO}
        >
          <ChevronIcon direction="right" />
        </Button>
      </Card>

      {error && (
        <Card className="log-message log-message--error" padding="sm">
          <p role="alert">{error}</p>
        </Card>
      )}

      <div className="log-grid">
        <Card padding="lg">
          <h2 className="log-section-title">Bleeding</h2>
          <Toggle
            id="has-bleeding"
            label="Bleeding observed on this day"
            description="An observation only. Classifying it as a period is a separate, explicit choice."
            checked={draft.hasBleeding}
            onChange={(on) =>
              patch(
                on
                  ? { hasBleeding: true }
                  : { hasBleeding: false, flow: undefined, classification: 'unclassified' },
              )
            }
          />
          {hasBleeding && (
            <>
              <div className="log-field">
                <SegmentedControl
                  label="Classification"
                  name="classification"
                  options={classificationOptions}
                  value={draft.classification}
                  onChange={(value) => patch({ classification: value as BleedingClassification })}
                />
                <p className="field-hint">
                  Only days classified as a menstrual period day are used for cycle calculations. Unclassified
                  and non-menstrual bleeding are kept as recorded and never counted as a period.
                </p>
              </div>
              <div className="log-field">
                <p className="field-label" id="flow-label">Flow intensity</p>
                <FlowSelector
                  value={draft.flow}
                  onChange={(flow?: FlowIntensity) => patch({ flow })}
                />
              </div>
            </>
          )}
          <div className="log-field">
            <SegmentedControl
              label="Cramps / pain"
              name="pain"
              options={painOptions}
              value={draft.pain}
              onChange={(pain) => patch({ pain: pain as PainLevel })}
            />
          </div>
        </Card>

        <Card padding="lg">
          <h2 className="log-section-title">Period boundaries</h2>
          <p className="muted-copy">
            Mark a start or end only when you want to state it. Exact and approximate claims are different
            facts.
          </p>
          <div className="boundary-group" role="group" aria-label="Period start">
            <p className="field-label">Period start</p>
            <div className="chip-row">
              <Chip
                label="Started this day (exact)"
                selected={draft.startExact}
                onClick={() => patch(toggleBoundary(draft, 'start', 'exact', !draft.startExact))}
              />
              <Chip
                label="Started around this day (approximate)"
                selected={draft.startApproximate}
                onClick={() => patch(toggleBoundary(draft, 'start', 'approximate', !draft.startApproximate))}
              />
            </div>
          </div>
          <div className="boundary-group" role="group" aria-label="Period end">
            <p className="field-label">Period end</p>
            <div className="chip-row">
              <Chip
                label="Ended this day (exact)"
                selected={draft.endExact}
                onClick={() => patch(toggleBoundary(draft, 'end', 'exact', !draft.endExact))}
              />
              <Chip
                label="Ended around this day (approximate)"
                selected={draft.endApproximate}
                onClick={() => patch(toggleBoundary(draft, 'end', 'approximate', !draft.endApproximate))}
              />
            </div>
          </div>
          {!hasBleeding && (draft.startExact || draft.startApproximate || draft.endExact || draft.endApproximate) && (
            <p className="field-hint">
              A boundary on its own is kept but does not count. It is used only when the same day carries a
              bleeding observation classified as a menstrual period day.
            </p>
          )}
          {(draft.startApproximate || draft.endApproximate) && (
            <p className="field-hint">
              Approximate dates are shown with a qualifier. They are never used in calculations, estimates or
              durations.
            </p>
          )}
        </Card>

        <Card padding="lg">
          <h2 className="log-section-title">Mood &amp; energy</h2>
          <MoodEnergySelector
            moods={draft.moods}
            energy={draft.energy}
            onToggleMood={(mood: Mood) => patch({ moods: toggleInList(draft.moods, mood) })}
            onEnergyChange={(energy: EnergyLevel) => patch({ energy })}
          />
        </Card>

        <Card padding="lg">
          <h2 className="log-section-title">Physical symptoms</h2>
          <SymptomSelector
            symptoms={draft.symptoms}
            customSymptoms={draft.customSymptoms}
            onToggleSymptom={(symptom: Symptom) => patch({ symptoms: toggleInList(draft.symptoms, symptom) })}
            onToggleCustom={(symptom: string) =>
              patch({ customSymptoms: toggleInList(draft.customSymptoms, symptom) })
            }
          />
        </Card>

        <Card padding="lg">
          <h2 className="log-section-title">Personal notes</h2>
          <label className="sr-only" htmlFor="log-notes">Personal notes</label>
          <textarea
            id="log-notes"
            className="textarea"
            rows={5}
            maxLength={CONTENT_LIMITS.notesMaxCharacters}
            value={draft.notes}
            placeholder="Anything you want to remember about this day…"
            onChange={(e) => patch({ notes: e.target.value })}
          />
          <div className="log-field">
            <label className="field-label" htmlFor="log-medication">
              Medication or contraception context (optional)
            </label>
            <textarea
              id="log-medication"
              className="textarea"
              rows={2}
              maxLength={CONTENT_LIMITS.medicationContextMaxCharacters}
              value={draft.medicationContext}
              placeholder="Only if you want to note it, for example a current medication or contraception."
              onChange={(e) => patch({ medicationContext: e.target.value })}
            />
            <p className="field-hint">
              Optional free text, saved only on this device. It is never required, never analysed and never
              used to infer a cause.
            </p>
          </div>
          <p className="field-hint">
            Records stay in this browser on this device. Browser storage is not encrypted.
          </p>
        </Card>
      </div>

      {question && (
        <BoundaryQuestionCard question={question} eventDate={logDate} onDismiss={() => setQuestion(null)} />
      )}

      <div className="log-actions">
        <p className="log-actions__hint" role="status">
          {statusMsg ?? 'You can save a partial record at any time.'}
        </p>
        <div className="log-actions__buttons">
          {existing && (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete record
            </Button>
          )}
          <Button variant="secondary" onClick={closeLog}>Close</Button>
          <Button onClick={() => void handleSave()}>Save record</Button>
        </div>
      </div>

      <Dialog
        open={confirmDelete}
        title="Delete this day’s record?"
        description={`This permanently removes the record for ${formatLongDate(logDate)} from this device.`}
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => void handleDelete()}>Delete permanently</Button>
          </>
        }
      >
        <p>The record cannot be recovered unless you exported a backup file earlier.</p>
      </Dialog>
    </section>
  );
}
