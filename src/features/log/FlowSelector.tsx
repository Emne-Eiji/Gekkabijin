import { Chip } from '../../components/ui/Chip';
import type { FlowIntensity } from '../../domain';

export const flowOptions: ReadonlyArray<{ value: FlowIntensity; label: string }> = [
  { value: 'spotting', label: 'Spotting' },
  { value: 'light', label: 'Light' },
  { value: 'medium', label: 'Medium' },
  { value: 'heavy', label: 'Heavy' },
];

interface FlowSelectorProps {
  value?: FlowIntensity;
  onChange: (value: FlowIntensity | undefined) => void;
}

export function FlowSelector({ value, onChange }: FlowSelectorProps) {
  return (
    <div className="chip-row" role="group" aria-label="Flow intensity">
      {flowOptions.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={value === option.value}
          onClick={() => onChange(value === option.value ? undefined : option.value)}
        />
      ))}
    </div>
  );
}
