import { Card } from '../../components/ui/Card';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ShieldIcon } from '../../components/ui/Icons';

export function PrivacyPanel() {
  return (
    <Card padding="lg" id="privacy" className="privacy-panel">
      <div className="card-heading">
        <ShieldIcon />
        <h2 className="settings-title">Privacy</h2>
      </div>
      <p className="muted-copy">
        Gekkabijin keeps your journal in this browser on this device. Nothing is sent to a server, and there
        is no account.
      </p>
      <ul className="privacy-list">
        <li><StatusBadge tone="success">No account</StatusBadge> No registration or sign-in.</li>
        <li><StatusBadge tone="success">No cloud</StatusBadge> No personal-data backend or synchronization.</li>
        <li><StatusBadge tone="success">No tracking</StatusBadge> No analytics, telemetry, advertising or tracking pixels.</li>
        <li><StatusBadge tone="neutral">Local storage</StatusBadge> Records are stored in IndexedDB on this device.</li>
        <li>
          <StatusBadge tone="neutral">Unsaved drafts</StatusBadge> Unsaved Log drafts are stored locally in the same
          browser storage as records. They are not encrypted, have no automatic expiry, and are excluded from export
          and import. Only Save record turns a draft into a record.
        </li>
        <li>
          <StatusBadge tone="success">Full deletion</StatusBadge> Delete all data clears every unsaved draft and
          draft slot as well as records and preferences.
        </li>
      </ul>
      <p className="field-hint">
        Browser storage is not automatically encrypted. Anyone who can use this device and browser profile, or
        read its files or backups, may be able to see your records and unsaved drafts. Protect your device with a
        screen lock and keep exported files somewhere safe. Clearing this site’s data in the browser removes the
        journal, including drafts. An unsaved draft survives a refresh or crash only up to the last stored copy;
        edits from the last moment before a crash or in a private window may be lost.
      </p>
    </Card>
  );
}
