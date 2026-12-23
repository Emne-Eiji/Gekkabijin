import { expect, test, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { FORECAST_DISCLOSURE, GENERAL_DISCLOSURE } from '../../src/content/disclosures';
import { IMPORT_MAX_FILE_BYTES } from '../../src/data/transfer';

const SEEDED_PREFERENCES = {
  theme: 'light',
  showEstimates: true,
  onboardingAcknowledged: true,
  answers: {},
  presentations: {},
  reminderDismissals: [],
} as const;

function localISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysAgo(days: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - days);
  return localISO(date);
}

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

async function seedJournal(
  page: Page,
  records: readonly Record<string, unknown>[],
  preferences: Record<string, unknown> = { ...SEEDED_PREFERENCES },
) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await page.evaluate(
    async ({ records: seedRecords, preferences: seedPreferences }) => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction(['records', 'preferences'], 'readwrite');
          const recordsStore = tx.objectStore('records');
          for (const record of seedRecords) recordsStore.put(record);
          tx.objectStore('preferences').put({ key: 'app', value: seedPreferences });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    },
    { records, preferences },
  );
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

async function exportJournal(page: Page) {
  await navTo(page, 'Settings');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup file' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  return JSON.parse(await readFile(path, 'utf8')) as {
    format: string;
    formatVersion: number;
    records: Array<Record<string, any>>;
    preferences: Record<string, unknown>;
  };
}

async function storedRecord(page: Page, date: string): Promise<Record<string, unknown> | null> {
  return page.evaluate(
    (recordDate) =>
      new Promise<Record<string, unknown> | null>((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('records', 'readonly');
          const get = tx.objectStore('records').get(recordDate);
          get.onsuccess = () => {
            db.close();
            resolve((get.result as Record<string, unknown> | undefined) ?? null);
          };
          get.onerror = () => reject(get.error);
        };
      }),
    date,
  );
}

async function storedAnswers(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('preferences', 'readonly');
          const get = tx.objectStore('preferences').get('app');
          get.onsuccess = () => {
            db.close();
            const row = get.result as { value?: { answers?: Record<string, unknown> } } | undefined;
            resolve(row?.value?.answers ?? {});
          };
          get.onerror = () => reject(get.error);
        };
      }),
  );
}


async function computedTextTransformFor(locator: Locator, text: string): Promise<string | null> {
  return locator.evaluate((root, needle) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      if (node.textContent?.includes(needle)) {
        return getComputedStyle(node.parentElement as Element).textTransform;
      }
      node = walker.nextNode();
    }
    return null;
  }, text);
}

function backupFile(
  records: readonly Record<string, unknown>[],
  preferences?: Record<string, unknown>,
) {
  return JSON.stringify({
    format: 'gekkabijin-export',
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    recordCount: records.length,
    records,
    ...(preferences ? { preferences } : {}),
  });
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

test('first launch shows the journal boundary notice once and starts empty', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Welcome to Gekkabijin')).toBeVisible();
  await expect(page.getByText(GENERAL_DISCLOSURE)).toBeVisible();
  await expect(page.getByText('Nothing recorded today')).toBeVisible();
  await expect(page.getByText('No activity yet')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/demo|fictional/i);

  await page.getByRole('button', { name: 'I understand — continue to my journal' }).click();
  await expect(page.getByText('Welcome to Gekkabijin')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText('Welcome to Gekkabijin')).toHaveCount(0);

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
  // D-18 revised: no medication-context field or prompt exists in the interface.
  await expect(page.locator('body')).not.toContainText(/medication|contraception/i);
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
  expect(page.url()).not.toMatch(/20\d{2}-\d{2}-\d{2}/);

  await page.reload();
  await expect(page.getByText('Period recorded today')).toBeVisible();
  await expect(page.getByText('First test note.')).toBeVisible();
  expect(page.url()).not.toMatch(/20\d{2}-\d{2}-\d{2}/);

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

test('Today, Calendar, Insights and Settings show the required disclosures beside forecasts', async ({ page }) => {
  const starts = [daysAgo(100), daysAgo(72), daysAgo(44), daysAgo(16)];
  await seedJournal(
    page,
    starts.map((date) => ({
      date,
      bleeding: { classification: 'menstrual', flow: 'medium' },
      menstrualStart: true,
    })),
  );

  await expect(page.getByRole('heading', { name: 'Next period estimate' })).toBeVisible();
  await expect(page.getByText('Estimate only')).toBeVisible();
  await expect(page.getByText(FORECAST_DISCLOSURE)).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/medically validated results are expected/i);

  await navTo(page, 'Calendar');
  await expect(page.getByText(FORECAST_DISCLOSURE)).toBeVisible();
  await expect(page.getByText(/Missing days mean nothing was recorded/)).toBeVisible();
  await expect(page.getByText(/provisional/i)).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/medication|contraception/i);

  await navTo(page, 'Insights');
  await expect(page.getByRole('heading', { name: 'Next period forecast' })).toBeVisible();
  await expect(page.getByText('Estimate only')).toBeVisible();
  await expect(page.getByText(FORECAST_DISCLOSURE)).toBeVisible();
  await expect(page.getByText(GENERAL_DISCLOSURE)).toBeVisible();

  await navTo(page, 'Settings');
  await expect(page.getByText(GENERAL_DISCLOSURE)).toBeVisible();
});

test('settings saves preferences, exports, previews an import, traps dialog focus and deletes all data', async ({ page }) => {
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

  // Import preview: valid identical file lists the existing record, no write yet.
  await page.locator('#import-file').setInputFiles({
    name: 'valid.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await expect(page.getByText('Preview: valid.json')).toBeVisible();
  await expect(page.getByText('1 valid record found')).toBeVisible();
  await expect(page.locator('.import-summary div', { hasText: 'Existing records unchanged' }).locator('dd')).toHaveText('1');
  await expect(page.getByRole('button', { name: /Apply merge/ })).toBeEnabled();

  // Delete all data with explicit confirmation; the background is inert while the dialog is open.
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const wasInert = await page.locator('#root').evaluate((el) => (el as HTMLElement).inert);
  expect(wasInert).toBe(true);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.locator('#root').evaluate((el) => (el as HTMLElement).inert)).toBe(false);

  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('button', { name: 'Delete everything permanently' }).click();
  await expect(page.getByText(/Your Gekkabijin journal database has been deleted\./)).toBeVisible();

  await navTo(page, 'Today');
  await expect(page.getByText('Nothing recorded today')).toBeVisible();
  await expect(page.getByText('No activity yet')).toBeVisible();
  await expect(page.getByText('Welcome to Gekkabijin')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No activity yet')).toBeVisible();
});

test('merge import is default, surfaces conflicts, is idempotent and applies an explicit override', async ({ page }) => {
  const existingDate = daysAgo(3);
  const addDate = daysAgo(2);
  await seedJournal(page, [{ date: existingDate, journal: { notes: 'My existing note.' } }]);
  await navTo(page, 'Settings');

  const file = backupFile(
    [
      { date: existingDate, journal: { notes: 'Imported note.' } },
      { date: addDate, journal: { notes: 'Added note.' } },
    ],
    { ...SEEDED_PREFERENCES, theme: 'dark' },
  );
  const upload = async () => {
    await page.locator('#import-file').setInputFiles({
      name: 'merge.json',
      mimeType: 'application/json',
      buffer: Buffer.from(file),
    });
    await expect(page.getByText('Preview: merge.json')).toBeVisible();
  };

  await upload();
  await expect(page.getByText('2 valid records found')).toBeVisible();
  const summary = page.locator('.import-summary');
  await expect(summary.locator('div', { hasText: 'Records to add' }).locator('dd')).toHaveText('1');
  await expect(summary.locator('div', { hasText: 'Existing records unchanged' }).locator('dd')).toHaveText('0');
  await expect(summary.locator('div', { hasText: 'Conflicts' }).locator('dd')).toHaveText('1');
  await expect(summary.locator('div', { hasText: 'Rejected records' }).locator('dd')).toHaveText('0');
  await expect(page.getByText(existingDate, { exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Keep my existing record/ })).toBeChecked();
  await expect(page.getByRole('button', { name: /Apply merge/ })).toContainText('1 record to write');

  await page.getByRole('button', { name: /Apply merge/ }).click();
  await expect(page.getByText(/Merge complete: 1 record added or updated/)).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  let exported = await exportJournal(page);
  expect(exported.records).toHaveLength(2);
  expect(exported.records.find((item) => item.date === existingDate)?.journal?.notes).toBe('My existing note.');
  expect(exported.records.find((item) => item.date === addDate)?.journal?.notes).toBe('Added note.');
  expect(exported.preferences.theme).toBe('dark');

  // Repeated identical import: the added date is unchanged, the conflict is kept, nothing new is written.
  await navTo(page, 'Settings');
  await upload();
  await expect(summary.locator('div', { hasText: 'Records to add' }).locator('dd')).toHaveText('0');
  await expect(summary.locator('div', { hasText: 'Existing records unchanged' }).locator('dd')).toHaveText('1');
  await expect(summary.locator('div', { hasText: 'Conflicts' }).locator('dd')).toHaveText('1');
  await page.getByRole('button', { name: /Apply merge/ }).click();
  await expect(page.getByText('Merge complete: no records were changed.')).toBeVisible();

  exported = await exportJournal(page);
  expect(exported.records).toHaveLength(2);
  expect(exported.records.find((item) => item.date === existingDate)?.journal?.notes).toBe('My existing note.');

  // Explicit resolution replaces only the chosen conflict date.
  await navTo(page, 'Settings');
  await upload();
  await page.getByRole('radio', { name: /Use the imported record for this date/ }).check();
  await page.getByRole('button', { name: /Apply merge/ }).click();
  await expect(page.getByText(/Merge complete: 1 record added or updated/)).toBeVisible();

  exported = await exportJournal(page);
  expect(exported.records).toHaveLength(2);
  expect(exported.records.find((item) => item.date === existingDate)?.journal?.notes).toBe('Imported note.');
  expect(exported.records.find((item) => item.date === addDate)?.journal?.notes).toBe('Added note.');

  // Now identical: after declining preference restore there is nothing to apply.
  await navTo(page, 'Settings');
  await upload();
  await expect(summary.locator('div', { hasText: 'Records to add' }).locator('dd')).toHaveText('0');
  await expect(summary.locator('div', { hasText: 'Conflicts' }).locator('dd')).toHaveText('0');
  await expect(summary.locator('div', { hasText: 'Existing records unchanged' }).locator('dd')).toHaveText('2');
  await page.getByLabel(/Restore preferences from this file/).uncheck();
  await expect(page.getByRole('button', { name: /Apply merge/ })).toBeDisabled();
});

test('replace import requires explicit destructive confirmation and replaces the whole journal', async ({ page }) => {
  const removedDate = daysAgo(5);
  const keptDate = daysAgo(4);
  const addedDate = daysAgo(3);
  await seedJournal(page, [
    { date: removedDate, journal: { notes: 'Old B' } },
    { date: keptDate, journal: { notes: 'Old A' } },
  ]);
  await navTo(page, 'Settings');

  const file = backupFile(
    [
      { date: keptDate, journal: { notes: 'New A' } },
      { date: addedDate, journal: { notes: 'New C' } },
    ],
    { ...SEEDED_PREFERENCES, theme: 'dark' },
  );
  await page.locator('#import-file').setInputFiles({
    name: 'replace.json',
    mimeType: 'application/json',
    buffer: Buffer.from(file),
  });
  await expect(page.getByText('Preview: replace.json')).toBeVisible();
  await page.getByText('Replace all records', { exact: true }).click();
  await expect(page.getByText('Replacement is destructive')).toBeVisible();
  await expect(
    page.getByText(new RegExp(`removes 1 existing date not in this file and replaces 1 existing date`)),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Review permanent replacement…' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('The journal will hold exactly 2 valid records');
  await expect(dialog).toContainText('1 existing date not in the file will be removed');
  await expect(dialog).toContainText('This cannot be undone');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Cancel changed nothing.
  let exported = await exportJournal(page);
  expect(exported.records).toHaveLength(2);
  expect(exported.records.find((item) => item.date === keptDate)?.journal?.notes).toBe('Old A');

  await navTo(page, 'Settings');
  await page.locator('#import-file').setInputFiles({
    name: 'replace.json',
    mimeType: 'application/json',
    buffer: Buffer.from(file),
  });
  await page.getByText('Replace all records', { exact: true }).click();
  await page.getByRole('button', { name: 'Review permanent replacement…' }).click();
  await page.getByRole('button', { name: 'Replace all journal records permanently' }).click();
  await expect(page.getByText('Replacement complete: 2 records now in the journal.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  exported = await exportJournal(page);
  expect(exported.records).toHaveLength(2);
  expect(exported.records.map((item) => item.date).sort()).toEqual([addedDate, keptDate].sort());
  expect(exported.records.find((item) => item.date === removedDate)).toBeUndefined();
  expect(exported.records.find((item) => item.date === keptDate)?.journal?.notes).toBe('New A');
  expect(exported.records.find((item) => item.date === addedDate)?.journal?.notes).toBe('New C');
  expect(exported.preferences.theme).toBe('dark');
});

test('rejected import records block apply and leave the journal unchanged', async ({ page }) => {
  const existingDate = daysAgo(2);
  await seedJournal(page, [{ date: existingDate, journal: { notes: 'Safe note.' } }]);
  await navTo(page, 'Settings');

  const file = backupFile([
    { date: daysAgo(1), journal: { notes: 'Would be added.' } },
    { date: '2026-02-30', journal: { notes: 'Impossible date.' } },
  ]);
  await page.locator('#import-file').setInputFiles({
    name: 'partly-bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(file),
  });
  await expect(page.getByText('Preview: partly-bad.json')).toBeVisible();
  await expect(page.getByText('Rejected records', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('This file contains rejected records');
  await expect(page.getByRole('button', { name: /Apply merge/ })).toBeDisabled();

  const exported = await exportJournal(page);
  expect(exported.records).toHaveLength(1);
  expect(exported.records[0]?.date).toBe(existingDate);
  expect(exported.records[0]?.journal?.notes).toBe('Safe note.');
});

test('blocked database deletion waits, then succeeds automatically after closing the other connection', async ({ page }) => {
  await seedJournal(page, [{ date: daysAgo(1), journal: { notes: 'Record to clear.' } }]);

  // Hold a second connection open in the same page to block database deletion.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('gekkabijin');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    (window as unknown as { __heldConnection?: IDBDatabase }).__heldConnection = db;
  });

  await navTo(page, 'Settings');
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('button', { name: 'Delete everything permanently' }).click();

  // The dialog closes while the request stays pending, and the page stays on
  // Settings with a waiting message; it is not a terminal storage error.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(
    page.getByText(/Deletion is waiting for another open Gekkabijin window or connection to close/),
  ).toBeVisible();
  await expect(page.getByText(/Your Gekkabijin journal database has been deleted\./)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete all data' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);

  // Closing the other connection lets the original pending request finish.
  await page.evaluate(() => {
    const win = window as unknown as { __heldConnection?: IDBDatabase };
    win.__heldConnection?.close();
    delete win.__heldConnection;
  });
  await expect(page.getByText(/Your Gekkabijin journal database has been deleted\./)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete all data' })).toBeEnabled();

  await navTo(page, 'Today');
  await expect(page.getByText('No activity yet')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No activity yet')).toBeVisible();
});

test('failed database deletion is reported and the Try again action succeeds', async ({ page }) => {
  await seedJournal(page, [{ date: daysAgo(1), journal: { notes: 'Record to clear.' } }]);
  await navTo(page, 'Settings');

  // Simulate a deletion request that fires an asynchronous error.
  await page.evaluate(() => {
    const proto = Object.getPrototypeOf(indexedDB) as IDBFactory;
    const win = window as unknown as { __originalDeleteDatabase?: IDBFactory['deleteDatabase'] };
    win.__originalDeleteDatabase = proto.deleteDatabase;
    proto.deleteDatabase = function () {
      const request = { onsuccess: null, onerror: null, onblocked: null } as unknown as IDBOpenDBRequest;
      window.setTimeout(() => request.onerror?.(new Event('error')), 0);
      return request;
    };
  });

  await page.getByRole('button', { name: 'Delete all data' }).click();
  await page.getByRole('button', { name: 'Delete everything permanently' }).click();
  await expect(
    page.getByText('The journal database could not be deleted. Your data may still exist in this browser. You can try again.'),
  ).toBeVisible();
  await expect(page.getByText(/Your Gekkabijin journal database has been deleted\./)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete all data' })).toBeDisabled();

  await page.evaluate(() => {
    const proto = Object.getPrototypeOf(indexedDB) as IDBFactory;
    const win = window as unknown as { __originalDeleteDatabase?: IDBFactory['deleteDatabase'] };
    if (win.__originalDeleteDatabase) proto.deleteDatabase = win.__originalDeleteDatabase;
    delete win.__originalDeleteDatabase;
  });

  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText(/Your Gekkabijin journal database has been deleted\./)).toBeVisible();
  await navTo(page, 'Today');
  await expect(page.getByText('No activity yet')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No activity yet')).toBeVisible();
});

test('import rejects a file above the 10 MB limit before parsing and changes nothing (IR-02)', async ({ page }) => {
  const existingDate = daysAgo(2);
  await seedJournal(page, [{ date: existingDate, journal: { notes: 'Safe note.' } }]);
  await navTo(page, 'Settings');

  const oversized = '{' + 'x'.repeat(IMPORT_MAX_FILE_BYTES);
  await page.locator('#import-file').setInputFiles({
    name: 'oversized.json',
    mimeType: 'application/json',
    buffer: Buffer.from(oversized),
  });
  await expect(page.getByRole('alert')).toContainText('larger than the 10 MB import limit');
  await expect(page.getByText(/^Preview:/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Apply merge/ })).toHaveCount(0);

  const exported = await exportJournal(page);
  expect(exported.records).toHaveLength(1);
  expect(exported.records[0]?.journal?.notes).toBe('Safe note.');
});

test('same-date recovery requires explicit confirmation before writing (IR-06)', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();
  await page.getByText('Menstrual period', { exact: true }).click();
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByRole('heading', { name: 'One optional question' })).toBeVisible();

  const today = localISO(new Date());
  await page.getByRole('button', { name: 'No, it started earlier' }).click();
  await page.locator('#recovery-date').fill(today);
  await page.getByRole('button', { name: 'Save start date' }).click();

  const confirmGroup = page.getByRole('group', { name: 'Confirm same-day period start' });
  await expect(confirmGroup).toBeVisible();
  await expect(confirmGroup).toContainText('treated as');
  await expect(confirmGroup).toContainText('exact period start');

  // Nothing is written before confirmation: no assertion, no answer.
  expect((await storedRecord(page, today))?.menstrualStart).toBeUndefined();
  expect(await storedAnswers(page)).toEqual({});

  // Cancel returns without writing and does not advance the workflow.
  await confirmGroup.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirmGroup).toHaveCount(0);
  await expect(page.locator('#recovery-date')).toHaveValue(today);
  await expect(page.getByText('Period start marked on this day.')).toHaveCount(0);
  expect((await storedRecord(page, today))?.menstrualStart).toBeUndefined();
  expect(await storedAnswers(page)).toEqual({});

  // Confirmation writes the exact start assertion. Duplicate activation is ignored.
  await page.getByRole('button', { name: 'Save start date' }).click();
  await page.getByRole('button', { name: 'Yes, confirm it started today' }).dblclick();
  await expect(page.getByText('Period start marked on this day.')).toBeVisible();
  const stored = await storedRecord(page, today);
  expect(stored?.menstrualStart).toBe(true);
  expect(stored?.menstrualStartApprox).toBeUndefined();
  const answers = await storedAnswers(page);
  expect(Object.keys(answers).filter((key) => key.endsWith(':start'))).toHaveLength(1);
});

test('earlier recovery date saves without same-date confirmation (IR-06 regression)', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();
  await page.getByText('Menstrual period', { exact: true }).click();
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByRole('heading', { name: 'One optional question' })).toBeVisible();

  const yesterday = daysAgo(1);
  await page.getByRole('button', { name: 'No, it started earlier' }).click();
  await page.locator('#recovery-date').fill(yesterday);
  await page.getByRole('button', { name: 'Save start date' }).click();
  await expect(page.getByRole('group', { name: 'Confirm same-day period start' })).toHaveCount(0);
  await expect(page.getByText(`Recorded a start on`)).toBeVisible();
  const stored = await storedRecord(page, yesterday);
  expect(stored?.menstrualStart).toBe(true);
});

test('newly quarantined record appears in Settings during the current session (IR-05)', async ({ page }) => {
  const existingDate = daysAgo(2);
  const corruptDate = daysAgo(1);
  const triggerDate = daysAgo(0);
  await seedJournal(page, [{ date: existingDate, journal: { notes: 'Safe note.' } }]);
  await navTo(page, 'Settings');

  // Another connection writes a corrupt record after the app has opened.
  await page.evaluate(
    (date) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('records', 'readwrite');
          tx.objectStore('records').put({ date, bleeding: { classification: 'not-a-state' } });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    corruptDate,
  );
  await expect(page.getByRole('heading', { name: 'Records set aside for review' })).toHaveCount(0);

  // An import apply reads the repository again in this same session.
  await page.locator('#import-file').setInputFiles({
    name: 'trigger.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backupFile([{ date: triggerDate, journal: { notes: 'Trigger note.' } }])),
  });
  await expect(page.getByText('Preview: trigger.json')).toBeVisible();
  await page.getByRole('button', { name: /Apply merge/ }).click();
  await expect(page.getByText(/Merge complete/)).toBeVisible();

  // Settings shows the newly quarantined record without a reload.
  const card = page.locator('.quarantine-card');
  await expect(card).toBeVisible();
  await expect(card).toContainText(corruptDate);
  await expect(card).toContainText('1 stored record failed validation');

  // The corrupt record stays excluded from trusted data.
  const exported = await exportJournal(page);
  expect(exported.records.map((item) => item.date).sort()).toEqual([existingDate, triggerDate].sort());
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

test('follow-up reminders and journal notes keep their original letter case (WO-05 G-05)', async ({ page }) => {
  await seedJournal(page, [
    { date: daysAgo(12), bleeding: { classification: 'menstrual', flow: 'spotting' } },
    { date: daysAgo(1), journal: { notes: 'a quiet day with lowercase words.' } },
  ]);
  const note = page.locator('.activity-item__detail--note');
  await expect(note).toContainText('a quiet day with lowercase words.');
  expect(await note.evaluate((el) => getComputedStyle(el).textTransform)).toBe('none');
  const reminder = page.locator('.reminder-item .activity-item__detail');
  await expect(reminder.first()).toBeVisible();
  expect(await reminder.first().evaluate((el) => getComputedStyle(el).textTransform)).toBe('none');
});

test('user notes and custom symptoms keep their original letter case across Today, Calendar, Insights and Log (WO-05A AUD-01)', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [
    { date: daysAgo(100), bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
    { date: daysAgo(72), bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
    { date: daysAgo(44), bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
    { date: daysAgo(16), bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
    {
      date: today,
      journal: {
        symptoms: ['bloating'],
        customSymptoms: ['mild dizziness'],
        notes: 'quiet evening walk with lowercase words',
      },
    },
  ]);

  // Today: Recent activity symptom detail preserves the custom symptom case.
  const recentSymptom = page.locator('.activity-item__detail', { hasText: 'mild dizziness' });
  await expect(recentSymptom).toBeVisible();
  await expect(recentSymptom).toContainText('mild dizziness');
  expect(await computedTextTransformFor(recentSymptom, 'mild dizziness')).toBe('none');
  expect(await recentSymptom.innerText()).toContain('mild dizziness');

  // Today: the journal card note preserves its exact case.
  const todayNote = page.locator('.today-hero__side .muted-copy', { hasText: 'quiet evening walk with lowercase words' });
  await expect(todayNote).toBeVisible();
  await expect(todayNote).toHaveText('quiet evening walk with lowercase words');
  expect(await todayNote.evaluate((el) => getComputedStyle(el).textTransform)).toBe('none');

  // Calendar: date-detail notes and custom symptoms preserve their exact case.
  await navTo(page, 'Calendar');
  await page.locator('.calendar-grid__body button.calendar-day--today').click();
  await expect(page.locator('.date-detail__title')).toContainText(String(new Date().getDate()));
  const notesDd = page.locator('.detail-list div', { has: page.locator('dt', { hasText: /^Notes$/ }) }).locator('dd');
  await expect(notesDd).toHaveText('quiet evening walk with lowercase words');
  expect(await computedTextTransformFor(notesDd, 'quiet evening walk with lowercase words')).toBe('none');
  const symptomsDd = page.locator('.detail-list div', { has: page.locator('dt', { hasText: /^Symptoms$/ }) }).locator('dd');
  await expect(symptomsDd).toContainText('mild dizziness');
  expect(await computedTextTransformFor(symptomsDd, 'mild dizziness')).toBe('none');
  expect(await symptomsDd.innerText()).toContain('mild dizziness');

  // Insights: recorded symptom patterns preserve the custom symptom case.
  await navTo(page, 'Insights');
  await expect(page.getByRole('heading', { name: 'Recorded symptom patterns' })).toBeVisible();
  const pattern = page.locator('.symptom-pattern', { hasText: 'mild dizziness' }).locator('.symptom-pattern__label');
  await expect(pattern).toContainText('mild dizziness');
  expect(await computedTextTransformFor(pattern, 'mild dizziness')).toBe('none');
  expect(await pattern.innerText()).toContain('mild dizziness');

  // Log: the custom symptom chip preserves the entered name.
  await navTo(page, 'Log');
  const chip = page.locator('.chip', { hasText: 'mild dizziness' });
  await expect(chip).toBeVisible();
  expect(await chip.evaluate((el) => getComputedStyle(el).textTransform)).toBe('none');
  expect(await chip.innerText()).toContain('mild dizziness');

  // Presentation only: the stored record keeps the exact entered text.
  const stored = await storedRecord(page, today);
  expect((stored?.journal as { notes?: string } | undefined)?.notes).toBe('quiet evening walk with lowercase words');
  expect((stored?.journal as { customSymptoms?: string[] } | undefined)?.customSymptoms).toEqual(['mild dizziness']);
});
