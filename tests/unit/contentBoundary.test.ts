import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FORECAST_DISCLOSURE, GENERAL_DISCLOSURE } from '../../src/content/disclosures';

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

function sourceText(): string {
  return sourceFiles(join(process.cwd(), 'src'))
    .filter((path) => !path.includes('content') || !path.endsWith('disclosures.ts'))
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');
}

describe('permanent product boundary (WO-03A §2.1)', () => {
  it('keeps the required general disclosure meaning', () => {
    expect(GENERAL_DISCLOSURE).toContain('personal journal, not a medical tool');
    expect(GENERAL_DISCLOSURE).toContain('does not provide medical advice, diagnosis, treatment recommendations, health assessments, or clinical interpretation');
    expect(GENERAL_DISCLOSURE).toContain('information that you choose to report');
    expect(GENERAL_DISCLOSURE).toContain('does not determine what those records mean medically');
  });

  it('keeps the required forecast disclosure meaning', () => {
    expect(FORECAST_DISCLOSURE).toContain('mathematical forecasts calculated from your previously recorded history');
    expect(FORECAST_DISCLOSURE).toContain('not medical advice, clinical predictions, guarantees, or medically validated results');
    expect(FORECAST_DISCLOSURE).toContain('Your actual cycle patterns may differ');
  });

  it('uses the disclosures in onboarding, Today, Calendar, Insights and Settings', () => {
    const files = sourceFiles(join(process.cwd(), 'src'));
    const read = (suffix: string) => readFileSync(join(process.cwd(), 'src', suffix), 'utf8');
    expect(read('components/layout/WelcomePanel.tsx')).toContain('GENERAL_DISCLOSURE');
    expect(read('features/today/TodayScreen.tsx')).toContain('FORECAST_DISCLOSURE');
    expect(read('features/calendar/CalendarScreen.tsx')).toContain('FORECAST_DISCLOSURE');
    expect(read('features/calendar/DateDetailPanel.tsx')).toMatch(/mathematical forecast/);
    expect(read('features/insights/InsightsScreen.tsx')).toContain('FORECAST_DISCLOSURE');
    expect(read('features/insights/InsightsScreen.tsx')).toContain('GENERAL_DISCLOSURE');
    expect(read('features/settings/SettingsScreen.tsx')).toContain('GENERAL_DISCLOSURE');
    expect(files.length).toBeGreaterThan(20);
  });

  it('keeps the unreviewed Insights signposting sentence absent pending D-18 (WO-03C, IR-03)', () => {
    const insights = readFileSync(join(process.cwd(), 'src', 'features', 'insights', 'InsightsScreen.tsx'), 'utf8');
    expect(insights).not.toContain(
      'For questions about your health, speak with a qualified healthcare professional.',
    );
    // The approved general and forecast disclosures remain present.
    expect(insights).toContain('GENERAL_DISCLOSURE');
    expect(insights).toContain('FORECAST_DISCLOSURE');
  });

  it('does not contain affirmative medical-advice or diagnostic copy', () => {
    const text = sourceText();
    const prohibited = [
      /\bwe diagnose\b/i,
      /\bthis diagnoses\b/i,
      /\brecommends? treatment\b/i,
      /\bmedically validated\b/i,
      /\bclinically validated\b/i,
      /\bpregnancy test\b/i,
      /\bfertility guarantee\b/i,
      /\byou are healthy\b/i,
      /\byou are unhealthy\b/i,
      /\byou have a condition\b/i,
      /\byour cycle is normal\b/i,
      /\byour cycle is abnormal\b/i,
      /\bmedication caused\b/i,
    ];
    for (const pattern of prohibited) {
      expect(text, `prohibited wording ${String(pattern)}`).not.toMatch(pattern);
    }
  });
});
