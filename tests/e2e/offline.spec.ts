import { expect, test, type Page } from '@playwright/test';

// These tests run against the production preview server (see playwright.config.ts).
test.use({ baseURL: 'http://localhost:4173' });

async function navTo(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav.getByText(label, { exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
}

test('app shell loads offline after one online visit, keeps local records and returns online', async ({ page, context }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !['localhost', '127.0.0.1', '127.0.0.1'].includes(url.hostname)) {
      external.push(request.url());
    }
  });
  await page.goto('/');
  await expect(page.getByText('Nothing recorded today')).toBeVisible();

  // Wait until the service worker is registered, active and controlling the page.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 })
    .toBe(true);

  // Record a day online.
  await navTo(page, 'Log');
  await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByText('Saved on this device.').first()).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).first().click();

  // Go offline: reload and navigate.
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText('Bleeding recorded today — not yet classified')).toBeVisible();

  await navTo(page, 'Calendar');
  await expect(page.locator('.calendar-toolbar__title')).toBeVisible();
  await navTo(page, 'Settings');
  await expect(page.getByRole('heading', { name: 'Privacy' })).toBeVisible();

  // The service-worker caches hold only application shell files, never records.
  const cachedUrls = await page.evaluate(async () => {
    const names = await caches.keys();
    const urls: string[] = [];
    for (const name of names) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) urls.push(request.url);
    }
    return urls;
  });
  expect(cachedUrls.length).toBeGreaterThan(0);
  for (const url of cachedUrls) {
    expect(new URL(url).origin).toBe('http://localhost:4173');
    expect(url).not.toMatch(/202\d-\d{2}-\d{2}|notes|bleeding/i);
  }

  // URLs carry the section only.
  expect(page.url()).not.toMatch(/202\d-\d{2}-\d{2}/);

  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  expect(external).toEqual([]);
});

test('production build registers the service worker and declares the manifest', async ({ page }) => {
  await page.goto('/');
  const manifest = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(manifest).toBe('/manifest.webmanifest');
  const swUrl = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.active?.scriptURL ?? null;
  });
  expect(swUrl).toBe('http://localhost:4173/sw.js');
});
