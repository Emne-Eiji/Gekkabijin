import { useState } from 'react';
import { Chip } from '../../components/ui/Chip';
import { Button } from '../../components/ui/Button';
import { PlusIcon } from '../../components/ui/Icons';
import { symptomOptions } from '../../data/mockData';

interface SymptomSelectorProps {
  symptoms: string[];
  customSymptoms: string[];
  onToggleSymptom: (value: string) => void;
  onAddCustom: (value: string) => void;
}

export function SymptomSelector({ symptoms, customSymptoms, onToggleSymptom, onAddCustom }: SymptomSelectorProps) {
  const [custom, setCustom] = useState('');

  const add = () => {
    const trimmed = custom.trim();
    if (!trimmed) return;
    onAddCustom(trimmed);
    setCustom('');
  };

  return (
    <div className="symptom-selector">
      <div className="chip-row" role="group" aria-label="Physical symptoms">
        {symptomOptions.map((symptom) => (
          <Chip
            key={symptom}
            label={symptom}
            selected={symptoms.includes(symptom)}
            onClick={() => onToggleSymptom(symptom)}
          />
        ))}
        {customSymptoms.map((symptom) => (
          <Chip
            key={`custom-${symptom}`}
            label={symptom}
            selected
            onClick={() => onAddCustom(symptom)}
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
    </div>
  );
}
