import { useAppState } from '../../app/AppState';
import { Card } from '../../components/ui/Card';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import type { ThemePreference } from '../../data/types';

const themeOptions = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const;

export function AppearancePanel() {
  const { preferences, updatePreferences, resolvedTheme } = useAppState();

  return (
    <Card padding="lg" id="appearance">
      <h2 className="settings-title">Appearance</h2>
      <p className="muted-copy">The light theme is the primary Gekkabijin experience. Dark mode is a secondary option.</p>
      <SegmentedControl
        label="Theme"
        name="theme"
        options={themeOptions}
        value={preferences.theme}
        onChange={(theme) => void updatePreferences({ theme: theme as ThemePreference })}
      />
      <p className="field-hint">
        Currently showing: {resolvedTheme} theme. Appearance changes apply immediately and are saved on this
        device.
      </p>
    </Card>
  );
}
