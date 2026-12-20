import { useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { createAcknowledgementGate, type AcknowledgementGate } from '../../app/onboardingAcknowledgement';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { GENERAL_DISCLOSURE } from '../../content/disclosures';

/**
 * First-use notice. It clearly states that Gekkabijin is a journal, not a
 * medical service, and that records stay on this device. It is saved as a
 * preference once acknowledged and never blocks navigation or journaling.
 *
 * WO-03C (IR-01): the notice is dismissed only after the IndexedDB preference
 * write has succeeded. While the write is pending the control shows a saving
 * state and cannot be submitted twice. On failure the notice stays visible
 * with a calm error and a retry path.
 */
export function WelcomePanel() {
  const { preferences, updatePreferences } = useAppState();
  const gateRef = useRef<AcknowledgementGate | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (preferences.onboardingAcknowledged) return null;

  if (gateRef.current === null) {
    gateRef.current = createAcknowledgementGate(() => updatePreferences({ onboardingAcknowledged: true }));
  }

  const acknowledge = async () => {
    if (saving) return;
    setError(null);
    setSaving(true);
    const saved = await gateRef.current!.save();
    if (!saved) {
      setSaving(false);
      setError('The acknowledgement could not be saved on this device. Nothing was changed. Check browser storage and try again.');
    }
    // On success the saved preference updates the application state, the
    // notice unmounts, and the button can no longer be activated.
  };

  return (
    <Card padding="lg" className="welcome-panel" id="welcome">
      <p className="date-detail__eyebrow">Before you begin</p>
      <p className="settings-title">Welcome to Gekkabijin</p>
      <p className="muted-copy">{GENERAL_DISCLOSURE}</p>
      <p className="muted-copy">
        Your records stay in this browser on this device. There is no account, no cloud and no tracking. Browser
        storage is not automatically encrypted.
      </p>
      <Button onClick={() => void acknowledge()} disabled={saving} aria-busy={saving}>
        {saving ? 'Saving acknowledgement…' : 'I understand — continue to my journal'}
      </Button>
      {error && (
        <p role="alert" className="field-error">
          {error}{' '}
          <Button variant="secondary" onClick={() => void acknowledge()} disabled={saving}>
            Try saving again
          </Button>
        </p>
      )}
    </Card>
  );
}
