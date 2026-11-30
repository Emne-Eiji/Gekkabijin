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
        Gekkabijin is designed around a local-only architecture. Your records are intended to stay
        on your device, under your control.
      </p>
      <ul className="privacy-list">
        <li><StatusBadge tone="success">No account</StatusBadge> No registration or sign-in.</li>
        <li><StatusBadge tone="success">No cloud</StatusBadge> No personal-data backend or synchronization.</li>
        <li><StatusBadge tone="success">No tracking</StatusBadge> No analytics, telemetry, advertising or tracking pixels.</li>
        <li><StatusBadge tone="neutral">This preview</StatusBadge> Fictional demo data lives only in temporary memory.</li>
      </ul>
      <p className="field-hint">
        Production IndexedDB storage, local export/import, complete deletion and offline service
        worker behavior will be implemented and tested in the next engineering phase.
      </p>
    </Card>
  );
}
