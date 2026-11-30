import { AppStateProvider, useAppState } from './AppState';
import { AppShell } from '../components/layout/AppShell';
import { TodayScreen } from '../features/today/TodayScreen';
import { CalendarScreen } from '../features/calendar/CalendarScreen';
import { LogScreen } from '../features/log/LogScreen';
import { InsightsScreen } from '../features/insights/InsightsScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';

function CurrentScreen() {
  const { section } = useAppState();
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
