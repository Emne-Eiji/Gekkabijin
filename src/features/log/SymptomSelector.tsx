import { useState } from 'react';
import { Chip } from '../../components/ui/Chip';
import { Button } from '../../components/ui/Button';
import { PlusIcon } from '../../components/ui/Icons';
import { CONTENT_LIMITS, KNOWN_SYMPTOMS, type Symptom } from '../../domain';

const symptomLabels: Record<Symptom, string> = {
  cramps: 'Cramps',
  headache: 'Headache',
  bloating: 'Bloating',
  fatigue: 'Fatigue',
  backache: 'Backache',
  'breast tenderness': 'Breast tenderness',
  acne: 'Acne',
  nausea: 'Nausea',
  'sleep changes': 'Sleep changes',
  'appetite changes': 'Appetite changes',
};

interface SymptomSelectorProps {
  symptoms: readonly Symptom[];
  customSymptoms: readonly string[];
  onToggleSymptom: (value: Symptom) => void;
  onToggleCustom: (value: string) => void;
}

export function SymptomSelector({ symptoms, customSymptoms, onToggleSymptom, onToggleCustom }: SymptomSelectorProps) {
  const [custom, setCustom] = useState('');
  const [hint, setHint] = useState<string | null>(null);

  const add = () => {
    const trimmed = custom.trim();
    if (!trimmed) return;
    if (trimmed.length > CONTENT_LIMITS.customSymptomNameMaxCharacters) {
      setHint(`A custom symptom is limited to ${CONTENT_LIMITS.customSymptomNameMaxCharacters} characters.`);
      return;
    }
    if (customSymptoms.length >= CONTENT_LIMITS.customSymptomsMaxPerDay) {
      setHint(`You can add up to ${CONTENT_LIMITS.customSymptomsMaxPerDay} custom symptoms per day.`);
      return;
    }
    if (!customSymptoms.includes(trimmed)) onToggleCustom(trimmed);
    setCustom('');
    setHint(null);
  };

  return (
    <div className="symptom-selector">
      <div className="chip-row" role="group" aria-label="Physical symptoms">
        {KNOWN_SYMPTOMS.map((symptom) => (
          <Chip
            key={symptom}
            label={symptomLabels[symptom]}
            selected={symptoms.includes(symptom)}
            onClick={() => onToggleSymptom(symptom)}
          />
        ))}
        {customSymptoms.map((symptom) => (
          <Chip
            key={`custom-${symptom}`}
            className="chip--user-text"
            label={symptom}
            selected
            onClick={() => onToggleCustom(symptom)}
            aria-label={`Remove custom symptom ${symptom}`}
          />
        ))}
      </div>
      <div className="custom-symptom">
        <label className="sr-only" htmlFor="custom-symptom-input">Add a custom symptom</label>
        <input
          id="custom-symptom-input"
          className="input"
          type="text"
          value={custom}
          maxLength={CONTENT_LIMITS.customSymptomNameMaxCharacters}
          placeholder="Add your own symptom"
          onChange={(e) => setCustom(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="secondary" size="sm" onClick={add}>
          <PlusIcon /> Add
        </Button>
      </div>
      {hint && <p className="field-hint" role="status">{hint}</p>}
    </div>
  );
}
