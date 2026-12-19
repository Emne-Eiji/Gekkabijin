import { Chip } from '../../components/ui/Chip';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { ENERGY_LEVELS, KNOWN_MOODS, type EnergyLevel, type Mood } from '../../domain';

const moodLabels: Record<Mood, string> = {
  calm: 'Calm',
  happy: 'Happy',
  focused: 'Focused',
  quiet: 'Quiet',
  sensitive: 'Sensitive',
  low: 'Low',
  anxious: 'Anxious',
  irritable: 'Irritable',
  hopeful: 'Hopeful',
  relieved: 'Relieved',
  tired: 'Tired',
};

export const energyOptions: ReadonlyArray<{ value: EnergyLevel; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'steady', label: 'Steady' },
  { value: 'high', label: 'High' },
];

interface MoodEnergySelectorProps {
  moods: readonly Mood[];
  energy?: EnergyLevel;
  onToggleMood: (value: Mood) => void;
  onEnergyChange: (value: EnergyLevel) => void;
}

export function MoodEnergySelector({ moods, energy, onToggleMood, onEnergyChange }: MoodEnergySelectorProps) {
  return (
    <div className="mood-energy">
      <div className="chip-row" role="group" aria-label="Mood">
        {KNOWN_MOODS.map((mood) => (
          <Chip
            key={mood}
            label={moodLabels[mood]}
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
      <p className="field-hint">Levels: {ENERGY_LEVELS.join(', ')}.</p>
    </div>
  );
}
