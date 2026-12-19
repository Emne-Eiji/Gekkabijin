import { AppStateProvider, useAppState } from './AppState';
import { AppShell } from '../components/layout/AppShell';
import { LoadingSkeleton } from '../components/layout/LoadingSkeleton';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { TodayScreen } from '../features/today/TodayScreen';
import { CalendarScreen } from '../features/calendar/CalendarScreen';
import { LogScreen } from '../features/log/LogScreen';
import { InsightsScreen } from '../features/insights/InsightsScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';

function CurrentScreen() {
  const { section, status, storageError, reload } = useAppState();

  if (status === 'loading') {
    return <LoadingSkeleton />;
  }

  if (status === 'error') {
    return (
      <section aria-labelledby="storage-error-title">
        <Card padding="lg">
          <h1 id="storage-error-title">Local storage is not available</h1>
          <p className="muted-copy">
            {storageError?.message ??
              'Gekkabijin could not open the journal on this device. Your records were not changed.'}
          </p>
          <p className="muted-copy">
            This journal keeps records only in this browser on this device (IndexedDB). A private or
            restricted browser window, disabled site data, or a storage quota limit can block it.
          </p>
          <Button onClick={() => void reload()}>Try again</Button>
        </Card>
      </section>
    );
  }

  switch (section) {
    case 'today':
      return <TodayScreen />;
    case 'calendar':
      return <CalendarScreen />;
    case 'log':
      return <LogScreen />;
    case 'insights':
      return <InsightsScreen />;
    case 'settings':
      return <SettingsScreen />;
  }
}

export default function App() {
  return (
    <AppStateProvider>
      <AppShell>
        <CurrentScreen />
      </AppShell>
    </AppStateProvider>
  );
}
