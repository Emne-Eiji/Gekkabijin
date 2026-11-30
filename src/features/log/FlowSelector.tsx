import { Chip } from '../../components/ui/Chip';
import { flowOptions } from '../../data/mockData';
import type { FlowIntensity } from '../../data/types';

interface FlowSelectorProps {
  value?: FlowIntensity;
  onChange: (value: FlowIntensity) => void;
}

export function FlowSelector({ value, onChange }: FlowSelectorProps) {
  return (
    <div className="chip-row" role="group" aria-label="Flow intensity">
      {flowOptions.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={value === option.value}
          onClick={() => onChange(option.value)}
        />
      ))}
    </div>
  );
}
