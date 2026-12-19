import { useAppState } from '../../app/AppState';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { GENERAL_DISCLOSURE } from '../../content/disclosures';

/**
 * First-use notice. It clearly states that Gekkabijin is a journal, not a
 * medical service, and that records stay on this device. It is saved as a
 * preference once acknowledged and never blocks navigation or journaling.
 */
export function WelcomePanel() {
  const { preferences, updatePreferences } = useAppState();
  if (preferences.onboardingAcknowledged) return null;

  return (
    <Card padding="lg" className="welcome-panel" id="welcome">
      <p className="date-detail__eyebrow">Before you begin</p>
      <p className="settings-title">Welcome to Gekkabijin</p>
      <p className="muted-copy">{GENERAL_DISCLOSURE}</p>
      <p className="muted-copy">
        Your records stay in this browser on this device. There is no account, no cloud and no tracking. Browser
        storage is not automatically encrypted.
      </p>
      <Button onClick={() => void updatePreferences({ onboardingAcknowledged: true })}>
        I understand — continue to my journal
      </Button>
    </Card>
  );
}
