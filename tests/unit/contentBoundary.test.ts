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

function readSource(suffix: string): string {
  return readFileSync(join(process.cwd(), 'src', suffix), 'utf8');
}

describe('permanent product boundary (WO-03A §2.1; D-18 revised 2026-12-22)', () => {
  it('keeps the required general disclosure meaning', () => {
    expect(GENERAL_DISCLOSURE).toContain('private personal journal, not a medical app or medical-advisory service');
    expect(GENERAL_DISCLOSURE).toContain('records information you enter');
    expect(GENERAL_DISCLOSURE).toContain('mathematical estimates based on your recorded history');
    expect(GENERAL_DISCLOSURE).toContain('does not provide medical advice, diagnosis, treatment, or clinical interpretation');
  });

  it('keeps the required forecast disclosure meaning', () => {
    expect(FORECAST_DISCLOSURE).toContain('mathematical estimates based on your recorded history');
    expect(FORECAST_DISCLOSURE).toContain(
      'not medical advice, diagnosis, treatment, clinical predictions, guarantees, or medically validated results',
    );
    expect(FORECAST_DISCLOSURE).toContain('Your actual cycle patterns may differ');
  });

  it('uses the disclosures in onboarding, Today, Calendar, Insights and Settings', () => {
    const files = sourceFiles(join(process.cwd(), 'src'));
    expect(readSource('components/layout/WelcomePanel.tsx')).toContain('GENERAL_DISCLOSURE');
    expect(readSource('features/today/TodayScreen.tsx')).toContain('FORECAST_DISCLOSURE');
    expect(readSource('features/calendar/CalendarScreen.tsx')).toContain('FORECAST_DISCLOSURE');
    expect(readSource('features/calendar/DateDetailPanel.tsx')).toMatch(/mathematical forecast/);
    expect(readSource('features/insights/InsightsScreen.tsx')).toContain('FORECAST_DISCLOSURE');
    expect(readSource('features/insights/InsightsScreen.tsx')).toContain('GENERAL_DISCLOSURE');
    expect(readSource('features/settings/SettingsScreen.tsx')).toContain('GENERAL_DISCLOSURE');
    expect(files.length).toBeGreaterThan(20);
  });

  it('keeps the unreviewed healthcare signposting sentence absent (WO-03C, IR-03)', () => {
    const insights = readSource('features/insights/InsightsScreen.tsx');
    expect(insights).not.toContain(
      'For questions about your health, speak with a qualified healthcare professional.',
    );
    expect(insights).toContain('GENERAL_DISCLOSURE');
    expect(insights).toContain('FORECAST_DISCLOSURE');
    expect(sourceText()).not.toMatch(/healthcare professional/i);
  });

  it('has no active medication UI, prompt or data model (D-18 revised 2026-12-22)', () => {
    expect(readSource('features/log/LogScreen.tsx')).not.toMatch(/medicat/i);
    expect(readSource('features/calendar/DateDetailPanel.tsx')).not.toMatch(/medicat/i);
    expect(readSource('features/log/BoundaryQuestionCard.tsx')).not.toMatch(/medicat/i);
    expect(readSource('data/recordDraft.ts')).not.toMatch(/medicat/i);
    expect(readSource('data/types.ts')).not.toMatch(/medicat/i);
    expect(readSource('data/selectors.ts')).not.toMatch(/medicat/i);
    expect(readSource('data/calendarStates.ts')).not.toMatch(/medicat/i);
    expect(readSource('domain/types.ts')).not.toMatch(/readonly medicationContext/);
    expect(readSource('domain/reminders.ts')).not.toContain('medicationQuestionEligibility');
  });

  it('still accepts a legacy medicationContext value for import compatibility only', () => {
    const validation = readSource('domain/validation.ts');
    expect(validation).toContain('LEGACY_JOURNAL_FIELDS');
    expect(validation).toContain('medicationContext');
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
      // Disclosures are negative statements ("not medically validated");
      // they are excluded from the affirmative-copy scan.
      const withoutDisclosures = text.replace(/They are not medical advice[^']*/g, '');
      expect(withoutDisclosures, `prohibited wording ${String(pattern)}`).not.toMatch(pattern);
    }
  });
});
