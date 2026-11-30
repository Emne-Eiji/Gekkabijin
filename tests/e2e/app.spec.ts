import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function navTo(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav.getByText(label, { exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
}

test('navigates all five primary sections', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Today');
  await navTo(page, 'Calendar');
  await navTo(page, 'Log');
  await navTo(page, 'Insights');
  await navTo(page, 'Settings');
});

test('calendar selects dates and navigates months', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Calendar');
  await page.getByRole('button', { name: /November 15, 2026/ }).click();
  await expect(page.getByRole('heading', { name: /Sunday, November 15, 2026/ })).toBeVisible();
  await page.getByRole('button', { name: 'Next month' }).click();
  await expect(page.getByRole('heading', { name: 'December 2026' })).toBeVisible();
  await page.locator('#main-content').getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'November 2026' })).toBeVisible();
});

test('daily log saves a temporary demo entry', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await page.getByText('Period day', { exact: true }).click();
  await page.getByRole('button', { name: 'Medium', exact: true }).click();
  await page.getByRole('button', { name: 'calm', exact: true }).click();
  await page.getByLabel('Personal notes').fill('Demo note for testing.');
  await page.getByRole('button', { name: 'Save demo entry' }).click();
  await expect(page.getByText('Saved to temporary demo state. Not stored on this device.').first()).toBeVisible();
  await navTo(page, 'Today');
  await expect(page.getByText('Period recorded today')).toBeVisible();
});

test('settings appearance, privacy and planned data dialogs work', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Settings');
  await expect(page.getByRole('heading', { name: 'Privacy' })).toBeVisible();
  await page.getByText('Dark', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByText('Light', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.getByRole('button', { name: 'Preview' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Local export — next phase' })).toBeVisible();
  await page.getByRole('button', { name: 'Understood' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear fictional demo data' }).click();
  await page.getByRole('button', { name: 'Clear demo data' }).click();
  await navTo(page, 'Today');
  await expect(page.getByText('No activity yet')).toBeVisible();
  await navTo(page, 'Settings');
  await page.getByRole('button', { name: 'Restore example data' }).click();
  await navTo(page, 'Today');
  await expect(page.getByText('Recent activity')).toBeVisible();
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
