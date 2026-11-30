import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { LoadingSkeleton } from '../../components/layout/LoadingSkeleton';
import { Card } from '../../components/ui/Card';
import { Toggle } from '../../components/ui/Toggle';
import { AppearancePanel } from './AppearancePanel';
import { PrivacyPanel } from './PrivacyPanel';
import { DataManagementPanel } from './DataManagementPanel';
import { CereusMark } from '../../components/botanical/CereusMark';

export function SettingsScreen() {
  const { preferences, updatePreferences, isLoading } = useAppState();

  if (isLoading) return <LoadingSkeleton />;

  return (
    <section aria-labelledby="settings-title">
      <SectionHeader
        eyebrow="Preferences and privacy"
        title="Settings"
        subtitle="Keep the experience gentle, private and under your control."
      />

      <div className="settings-grid">
        <Card padding="lg" id="cycle-preferences">
          <h2 className="settings-title">Cycle preferences</h2>
          <p className="muted-copy">Used as gentle defaults for the demo overview. Production calculations will be connected in the next phase.</p>
          <div className="settings-fields">
            <label className="field">
              <span className="field-label">Typical cycle length</span>
              <span className="field-input-row">
                <input
                  className="input input--number"
                  type="number"
                  min={15}
                  max={60}
                  value={preferences.typicalCycleLength}
                  onChange={(e) => updatePreferences({ typicalCycleLength: clamp(Number(e.target.value), 15, 60) })}
                />
                <span className="field-unit">days</span>
              </span>
            </label>
            <label className="field">
              <span className="field-label">Typical period length</span>
              <span className="field-input-row">
                <input
                  className="input input--number"
                  type="number"
                  min={1}
                  max={14}
                  value={preferences.typicalPeriodLength}
                  onChange={(e) => updatePreferences({ typicalPeriodLength: clamp(Number(e.target.value), 1, 14) })}
                />
                <span className="field-unit">days</span>
              </span>
            </label>
          </div>
          <Toggle
            id="show-predictions"
            label="Show period estimates"
            description="Display estimated next period dates when enough recorded history exists. Estimates are never certain."
            checked={preferences.showPredictions}
            onChange={(showPredictions) => updatePreferences({ showPredictions })}
          />
        </Card>

        <AppearancePanel />
        <PrivacyPanel />
        <DataManagementPanel />

        <Card padding="lg" id="about" className="about-card">
          <div className="about-card__brand">
            <CereusMark size={44} aria-hidden="true" />
            <div>
              <h2 className="settings-title">Gekkabijin (月下美人)</h2>
              <p className="muted-copy">The Beauty Under the Moon — A private cycle journal.</p>
            </div>
          </div>
          <dl className="detail-list">
            <div><dt>Phase</dt><dd>WO-01 UI/UX frontend skeleton</dd></div>
            <div><dt>Data in this preview</dt><dd>Fictional, temporary, in-memory only</dd></div>
            <div><dt>Next implementation owner</dt><dd>GLM 5.4 — persistence, calculations, PWA behavior</dd></div>
            <div><dt>Visual inspiration</dt><dd>Night-blooming cereus and refined kimono textile aesthetics. The moon is a visual metaphor only.</dd></div>
          </dl>
        </Card>
      </div>
    </section>
  );
}

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}
