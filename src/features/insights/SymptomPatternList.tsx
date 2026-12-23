import { KNOWN_SYMPTOMS } from '../../domain';

interface SymptomPatternListProps {
  symptoms: Array<{ name: string; count: number }>;
}

const knownSymptoms = new Set<string>(KNOWN_SYMPTOMS);

export function SymptomPatternList({ symptoms }: SymptomPatternListProps) {
  if (symptoms.length === 0) {
    return <p className="muted-copy">No symptoms recorded yet. Patterns appear here as you add records.</p>;
  }
  const max = Math.max(...symptoms.map((s) => s.count), 1);
  return (
    <ul className="symptom-pattern-list">
      {symptoms.slice(0, 6).map((symptom) => (
        <li key={symptom.name} className="symptom-pattern">
          <div className="symptom-pattern__label">
            <span
              className={
                knownSymptoms.has(symptom.name)
                  ? 'symptom-pattern__name'
                  : 'symptom-pattern__name symptom-pattern__name--user'
              }
            >
              {symptom.name}
            </span>
            <span className="numeric symptom-pattern__count">
              {symptom.count} {symptom.count === 1 ? 'day' : 'days'}
            </span>
          </div>
          <div className="symptom-pattern__track" aria-hidden="true">
            <span className="symptom-pattern__fill" style={{ width: `${(symptom.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
