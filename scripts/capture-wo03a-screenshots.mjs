// WO-03A verification screenshots from the actual running production build.
// Run against a preview server: SCREENSHOT_URL=http://127.0.0.1:4173 node scripts/capture-wo03a-screenshots.mjs
// The records below are temporary verification data placed in a throwaway browser profile.
// They are not product sample data and are not shipped.

import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.env.SCREENSHOT_URL ?? 'http://127.0.0.1:4173';
const OUT = 'docs/screenshots';
mkdirSync(OUT, { recursive: true });

const RECORDS = [
  { date: '2026-09-03', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-09-04', bleeding: { classification: 'menstrual', flow: 'light' } },
  { date: '2026-09-05', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-10-01', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-10-02', bleeding: { classification: 'menstrual', flow: 'medium' } },
  { date: '2026-10-03', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-10-29', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-10-30', bleeding: { classification: 'menstrual', flow: 'light' } },
  { date: '2026-10-31', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-11-26', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-11-27', bleeding: { classification: 'menstrual', flow: 'light' } },
  { date: '2026-11-28', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-12-01', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-12-02', bleeding: { classification: 'menstrual', flow: 'light' } },
  { date: '2026-12-03', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-12-05', bleeding: { classification: 'unclassified', flow: 'spotting' } },
  { date: '2026-12-06', bleeding: { classification: 'non-menstrual', flow: 'spotting' } },
  { date: '2026-12-10', bleeding: { classification: 'menstrual', flow: 'spotting' } },
  { date: '2026-12-16', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  {
    date: '2026-12-19',
    journal: {
      moods: ['calm', 'tired'],
      energy: 'steady',
      pain: 1,
      symptoms: ['bloating', 'fatigue'],
      notes: 'Quiet day. A short note for verification screenshots.',
    },
  },
];

const PREFERENCES = {
  theme: 'light',
  showEstimates: true,
  onboardingAcknowledged: true,
  answers: {},
  presentations: {},
  reminderDismissals: [],
};

async function seed(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.evaluate(
    async ({ records, preferences }) => {
      await new Promise((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction(['records', 'preferences'], 'readwrite');
          const recordsStore = tx.objectStore('records');
          for (const record of records) recordsStore.put(record);
          tx.objectStore('preferences').put({ key: 'app', value: preferences });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    },
    { records: RECORDS, preferences: PREFERENCES },
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
}

async function go(page, label, isMobile) {
  const nav = isMobile ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav.getByText(label, { exact: true }).click();
  await page.getByRole('heading', { level: 1, name: label }).waitFor();
  await page.waitForTimeout(200);
}

async function shot(page, file, fullPage = true) {
  let styleHandle;
  if (fullPage) {
    styleHandle = await page.addStyleTag({
      content:
        '.mobile-header,.mobile-nav,.log-actions,.toast{position:static!important;backdrop-filter:none!important}.sidebar{position:static!important;height:auto!important}',
    });
  }
  await page.screenshot({ path: `${OUT}/${file}`, fullPage });
  if (styleHandle) await styleHandle.evaluate((el) => el.remove());
  console.log(`Captured ${file}`);
}

const browser = await chromium.launch();

// Desktop 1440×900
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await seed(page);

  await go(page, 'Today', false);
  await shot(page, 'wo03a-today-desktop-1440.png');

  await go(page, 'Calendar', false);
  await shot(page, 'wo03a-calendar-desktop-1440.png');

  await page.locator('.calendar-card').screenshot({ path: `${OUT}/wo03a-calendar-markers-closeup.png` });
  console.log('Captured wo03a-calendar-markers-closeup.png');

  await page.getByRole('button', { name: /December 1, 2026/ }).click();
  await page.locator('.calendar-layout').screenshot({ path: `${OUT}/wo03a-calendar-legend-detail.png` });
  console.log('Captured wo03a-calendar-legend-detail.png');

  await page.getByRole('button', { name: /December 16, 2026/ }).click();
  await page.waitForTimeout(150);
  await page.getByRole('button', { name: 'Edit this day' }).click();
  await page.getByRole('heading', { level: 1, name: 'Log' }).waitFor();
  await page.waitForTimeout(200);
  await shot(page, 'wo03a-log-desktop-1440.png');

  await go(page, 'Insights', false);
  await shot(page, 'wo03a-insights-desktop-1440.png');

  await go(page, 'Settings', false);
  await shot(page, 'wo03a-settings-desktop-1440.png');

  await context.close();
}

// Mobile 390×844
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  const page = await context.newPage();
  await seed(page);
  await go(page, 'Today', true);
  await shot(page, 'wo03a-today-mobile-390.png');
  await go(page, 'Calendar', true);
  await shot(page, 'wo03a-calendar-mobile-390.png');
  await context.close();
}

// Narrow 320×568
{
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  const page = await context.newPage();
  await seed(page);
  await go(page, 'Calendar', true);
  await shot(page, 'wo03a-calendar-320.png');
  await context.close();
}

await browser.close();
