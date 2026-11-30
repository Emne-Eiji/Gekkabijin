import type { Section } from '../data/types';

export interface NavItem {
  id: Section;
  label: string;
  description: string;
}

export const navItems: NavItem[] = [
  { id: 'today', label: 'Today', description: 'Your day at a glance' },
  { id: 'calendar', label: 'Calendar', description: 'Records and estimates' },
  { id: 'log', label: 'Log', description: 'Record today’s experience' },
  { id: 'insights', label: 'Insights', description: 'Patterns from your history' },
  { id: 'settings', label: 'Settings', description: 'Preferences, privacy and data' },
];
