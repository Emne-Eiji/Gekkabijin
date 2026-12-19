import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

async function navTo(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav.getByText(label, { exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
}

async function recordUnclassifiedBleeding(page: Page) {
  await navTo(page, 'Log');
  await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByText('Saved on this device.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).first().click();
}

test('navigates all five primary sections with section-only URLs', async ({ page }) => {
  await page.goto('/');
  for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings'] as const) {
    await navTo(page, section);
    expect(page.url()).toMatch(new RegExp(`#${section.toLowerCase()}$`));
  }
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Insights' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
});

test('first launch is empty and contains no demo records or demo wording', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Nothing recorded today')).toBeVisible();
  await expect(page.getByText('No activity yet')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/demo|fictional/i);

  await navTo(page, 'Calendar');
  await expect(page.getByText('No record').first()).toBeVisible();

  await navTo(page, 'Insights');
  await expect(page.getByText('Not enough history yet')).toBeVisible();
});

test('daily log saves a persisted record, asks the start question and survives reload', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();
  await page.getByText('Menstrual period', { exact: true }).click();
  await page.getByRole('button', { name: 'Medium', exact: true }).click();
  await page.getByRole('button', { name: 'Calm', exact: true }).click();
  await page.getByLabel('Personal notes').fill('First test note.');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByText('Saved on this device.').first()).toBeVisible();

  // The one optional boundary question is shown, never blocking.
  await expect(page.getByRole('heading', { name: 'One optional question' })).toBeVisible();
  await page.getByRole('button', { name: 'Yes, it started today' }).click();
  await expect(page.getByText('Period start marked on this day.')).toBeVisible();

  await navTo(page, 'Today');
  await expect(page.getByText('Period recorded today')).toBeVisible();
  await expect(page.getByText('since your last recorded start')).toBeVisible();
  await expect(page.getByText('First test note.')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Period recorded today')).toBeVisible();
  await expect(page.getByText('First test note.')).toBeVisible();

  await navTo(page, 'Calendar');
  await expect(page.getByRole('button', { name: /Open period day/ }).first()).toBeVisible();
});

test('calendar selects dates, navigates months and opens the log for a day', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Calendar');
  const title = page.locator('.calendar-toolbar__title');
  const initialMonth = await title.textContent();
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(title).not.toHaveText(initialMonth ?? '');
  await page.locator('#main-content').getByRole('button', { name: 'Today', exact: true }).click();
  await expect(title).toHaveText(initialMonth ?? '');

  await page.locator('.calendar-grid__body button.calendar-day').nth(14).click();
  await expect(page.locator('.date-detail__title')).toContainText('15');
  await expect(page.getByRole('button', { name: /Record this day|Edit this day/ })).toBeVisible();
});

test('settings saves theme and estimates, exports a backup, previews an import and deletes all data', async ({ page }) => {
  await page.goto('/');
  await recordUnclassifiedBleeding(page);

  await navTo(page, 'Settings');
  await page.getByText('Dark', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('switch', { name: 'Show period estimates' }).click();
  await expect(page.getByRole('switch', { name: 'Show period estimates' })).toHaveAttribute('aria-checked', 'false');

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('switch', { name: 'Show period estimates' })).toHaveAttribute('aria-checked', 'false');
  await page.getByText('Light', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Export produces a versioned JSON file.
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup file' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^gekkabijin-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  const exported = JSON.parse(await readFile(path, 'utf8'));
  expect(exported.format).toBe('gekkabijin-export');
  expect(exported.formatVersion).toBe(1);
  expect(exported.records).toHaveLength(1);
  await expect(page.getByText(/Export prepared with 1 record/)).toBeVisible();

  // Import validation: unsupported version is rejected with an error.
  await page.locator('#import-file').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'gekkabijin-export', formatVersion: 99, records: [] })),
  });
  await expect(page.getByRole('alert')).toContainText(/version 99/);

  // Import validation: a valid file shows a preview and does not write yet (O-01 open).
  await page.locator('#import-file').setInputFiles({
    name: 'valid.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await expect(page.getByText('1 valid record found')).toBeVisible();
  await expect(page.getByText(/open decision O-01/)).toBeVisible();

  // Delete all data with explicit confirmation.
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Delete everything permanently' }).click();
  await expect(page.getByText('All local journal data was deleted from this browser.')).toBeVisible();

  await navTo(page, 'Today');
  await expect(page.getByText('Nothing recorded today')).toBeVisible();
  await expect(page.getByText('No activity yet')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No activity yet')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('does not request external application assets or personal-data endpoints', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !['localhost', '127.0.0.1'].includes(url.hostname)) {
      external.push(request.url());
    }
  });
  await page.goto('/');
  await navTo(page, 'Calendar');
  await navTo(page, 'Log');
  await navTo(page, 'Insights');
  await navTo(page, 'Settings');
  expect(external).toEqual([]);
});

test('practical accessibility smoke checks on primary sections', async ({ page }) => {
  await page.goto('/');
  for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings'] as const) {
    await navTo(page, section);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations, `${section} accessibility violations`).toEqual([]);
  }
});

test('no horizontal overflow at 320px width on the primary sections', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings'] as const) {
    await navTo(page, section);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${section} horizontal overflow in CSS px`).toBeLessThanOrEqual(0);
  }
});
