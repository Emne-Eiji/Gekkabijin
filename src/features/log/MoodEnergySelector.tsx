import { Chip } from '../../components/ui/Chip';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { energyOptions, moodOptions } from '../../data/mockData';
import type { EnergyLevel } from '../../data/types';

interface MoodEnergySelectorProps {
  moods: string[];
  energy?: EnergyLevel;
  onToggleMood: (value: string) => void;
  onEnergyChange: (value: EnergyLevel) => void;
}

export function MoodEnergySelector({ moods, energy, onToggleMood, onEnergyChange }: MoodEnergySelectorProps) {
  return (
    <div className="mood-energy">
      <div className="chip-row" role="group" aria-label="Mood">
        {moodOptions.map((mood) => (
          <Chip
            key={mood}
            label={mood}
            selected={moods.includes(mood)}
            onClick={() => onToggleMood(mood)}
          />
        ))}
      </div>
      <SegmentedControl
        label="Energy"
        name="energy"
        options={energyOptions}
        value={energy}
        onChange={onEnergyChange}
      />
    </div>
  );
}
