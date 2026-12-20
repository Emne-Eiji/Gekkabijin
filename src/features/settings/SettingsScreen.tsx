import { useAppState } from '../../app/AppState';
import { SectionHeader } from '../../components/layout/SectionHeader';
import { Card } from '../../components/ui/Card';
import { Toggle } from '../../components/ui/Toggle';
import { AppearancePanel } from './AppearancePanel';
import { PrivacyPanel } from './PrivacyPanel';
import { DataManagementPanel } from './DataManagementPanel';
import { CereusMark } from '../../components/botanical/CereusMark';
import { GENERAL_DISCLOSURE } from '../../content/disclosures';

export function SettingsScreen() {
  const { preferences, updatePreferences, quarantined } = useAppState();

  return (
    <section aria-labelledby="settings-title">
      <SectionHeader
        eyebrow="Preferences and privacy"
        title="Settings"
        subtitle="Keep the experience gentle, private and under your control."
      />

      {quarantined.length > 0 && (
        <Card padding="lg" className="quarantine-card">
          <h2 className="settings-title">Records set aside for review</h2>
          <p className="muted-copy">
            {quarantined.length} stored record{quarantined.length === 1 ? '' : 's'} failed validation when the
            journal was read. {quarantined.length === 1 ? 'It was' : 'They were'} kept on this device, not deleted
            and not changed, and excluded from calculations until corrected.
          </p>
          <ul className="detail-list">
            {quarantined.map((item) => (
              <li key={`${item.date}-${item.reason}`}>
                <strong className="numeric">{item.date || 'Unknown date'}</strong>: {item.reason}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="settings-grid">
        <Card padding="lg" id="estimates">
          <h2 className="settings-title">Estimates</h2>
          <p className="muted-copy">
            There is no typical cycle length setting. Estimates always come from your own recorded cycle
            intervals, and only when at least three exist.
          </p>
          <Toggle
            id="show-estimates"
            label="Show period estimates"
            description="Display the estimated next period window when enough recorded history exists. Estimates are never certain."
            checked={preferences.showEstimates}
            onChange={(showEstimates) => void updatePreferences({ showEstimates })}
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
          <p className="muted-copy about-disclosure">{GENERAL_DISCLOSURE}</p>
          <dl className="detail-list">
            <div><dt>Version</dt><dd>WO-03A local-first journal</dd></div>
            <div><dt>Storage</dt><dd>IndexedDB in this browser on this device</dd></div>
            <div><dt>Encryption</dt><dd>Browser storage is not automatically encrypted</dd></div>
            <div><dt>Visual inspiration</dt><dd>Night-blooming cereus and refined kimono textile aesthetics. The moon is a visual metaphor only.</dd></div>
          </dl>
        </Card>
      </div>
    </section>
  );
}
