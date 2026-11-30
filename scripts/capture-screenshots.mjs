import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const OUT = 'docs/screenshots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

async function captureSet(name, viewport, isMobile) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile });
  const page = await context.newPage();
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  const nav = isMobile ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  const go = async (label) => {
    await nav.getByText(label, { exact: true }).click();
    await page.getByRole('heading', { level: 1, name: label }).waitFor();
    await page.waitForTimeout(250);
  };
  const shot = async (file, fullPage = true) => {
    let styleHandle;
    if (fullPage) {
      // Prevent fixed/sticky chrome from being painted mid-document in full-page evidence shots.
      styleHandle = await page.addStyleTag({
        content: '.mobile-header,.mobile-nav,.log-actions,.toast{position:static!important;backdrop-filter:none!important}.sidebar{position:static!important;height:auto!important}',
      });
    }
    await page.screenshot({ path: `${OUT}/${file}`, fullPage });
    if (styleHandle) await styleHandle.evaluate((el) => el.remove());
    console.log(`Captured ${file}`);
  };

  await go('Today');
  await shot(`${name}-today.png`);

  await go('Calendar');
  await shot(`${name}-calendar.png`);

  await go('Log');
  await page.getByText('Period day', { exact: true }).click();
  await page.getByRole('button', { name: 'Medium', exact: true }).click();
  await page.getByRole('button', { name: 'calm', exact: true }).click();
  await page.getByRole('button', { name: 'fatigue', exact: true }).click();
  await page.getByLabel('Personal notes').fill('A quiet demo note. Everything here is fictional.');
  await shot(`${name}-log.png`);

  await go('Insights');
  await shot(`${name}-insights.png`);

  await go('Settings');
  await page.getByRole('heading', { name: 'Privacy' }).scrollIntoViewIfNeeded();
  await shot(`${name}-settings-privacy.png`);

  await context.close();
}

await captureSet('desktop-1440', { width: 1440, height: 900 }, false);
await captureSet('mobile-390', { width: 390, height: 844 }, true);

// Narrow mobile Today only.
const narrow = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true });
const narrowPage = await narrow.newPage();
await narrowPage.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await narrowPage.evaluate(() => document.fonts.ready);
await narrowPage.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
await narrowPage.addStyleTag({ content: '.mobile-header,.mobile-nav,.log-actions,.toast{position:static!important;backdrop-filter:none!important}' });
await narrowPage.screenshot({ path: `${OUT}/mobile-320-today.png`, fullPage: true });
console.log('Captured mobile-320-today.png');
await narrow.close();

// Tablet Today only.
const tablet = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2 });
const tabletPage = await tablet.newPage();
await tabletPage.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await tabletPage.evaluate(() => document.fonts.ready);
await tabletPage.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
await tabletPage.addStyleTag({ content: '.mobile-header,.mobile-nav,.log-actions,.toast{position:static!important;backdrop-filter:none!important}' });
await tabletPage.screenshot({ path: `${OUT}/tablet-820-today.png`, fullPage: true });
console.log('Captured tablet-820-today.png');
await tablet.close();

await browser.close();
