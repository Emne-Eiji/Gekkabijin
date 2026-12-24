import { expect, test, type Page } from '@playwright/test';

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

async function clickNav(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav.getByText(label, { exact: true }).click();
}

async function navTo(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  await clickNav(page, label);
  await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
}

function notes(page: Page) {
  return page.locator('#log-notes');
}

function draftDialog(page: Page) {
  return page.getByRole('dialog');
}

async function settleFrames(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

async function requestInternalNavWhilePending(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav.getByText(label, { exact: true }).evaluate((el) => (el as HTMLElement).click());
}

async function seedJournal(page: Page, records: readonly Record<string, unknown>[]) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await page.evaluate(
    async ({ seedRecords, preferences }) => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction(['records', 'preferences'], 'readwrite');
          const recordsStore = tx.objectStore('records');
          for (const record of seedRecords) recordsStore.put(record);
          tx.objectStore('preferences').put({ key: 'app', value: preferences });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    },
    { seedRecords: records, preferences: SEEDED_PREFERENCES },
  );
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

test('clean log navigation, reverted edits and successful save do not trigger the draft guard', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline note' } }]);

  // Opening an existing record without editing is clean.
  await navTo(page, 'Log');
  await expect(notes(page)).toHaveValue('saved baseline note');
  await clickNav(page, 'Today');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(draftDialog(page)).toHaveCount(0);

  // Editing and reverting to the saved value returns to clean.
  await navTo(page, 'Log');
  await notes(page).fill('temporary edit that reverts');
  await notes(page).fill('saved baseline note');
  await clickNav(page, 'Calendar');
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await expect(draftDialog(page)).toHaveCount(0);

  // A successful save clears dirty state before navigation.
  await navTo(page, 'Log');
  await notes(page).fill('saved draft before navigation');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByText('Saved on this device.').first()).toBeVisible();
  await clickNav(page, 'Insights');
  await expect(page.getByRole('heading', { level: 1, name: 'Insights' })).toBeVisible();
  await expect(draftDialog(page)).toHaveCount(0);
});

test('dirty Log section navigation asks first; Keep editing preserves the draft and Discard continues once', async ({
  page,
}) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await notes(page).fill('unsaved section draft');

  await clickNav(page, 'Calendar');
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/unsaved draft/i);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  expect(page.url()).toMatch(/#log$/);
  await expect(notes(page)).toHaveValue('unsaved section draft');

  // A second internal request cannot replace the pending transition.
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav
    .getByText('Today', { exact: true })
    .evaluate((el) => (el as HTMLElement).click());
  await expect(dialog).toBeVisible();

  // Keyboard activation of Keep editing cancels and keeps the draft.
  await dialog.getByRole('button', { name: 'Keep editing' }).focus();
  await page.keyboard.press('Enter');
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved section draft');

  // No stale pending transition: the same navigation asks again.
  await clickNav(page, 'Calendar');
  await expect(draftDialog(page)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();

  // Keyboard activation of Discard performs the originally requested transition.
  await draftDialog(page).getByRole('button', { name: 'Discard draft and continue' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await expect(draftDialog(page)).toHaveCount(0);
  expect(page.url()).toMatch(/#calendar$/);

  // The discarded draft does not reappear.
  await navTo(page, 'Log');
  await expect(notes(page)).toHaveValue('');
});

test('dirty Log Close asks first and both Keep editing and Discard draft and continue work', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await notes(page).fill('unsaved close draft');

  await page.getByRole('button', { name: 'Close', exact: true }).first().click();
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/unsaved draft/i);
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved close draft');

  await page.getByRole('button', { name: 'Close', exact: true }).last().click();
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(draftDialog(page)).toHaveCount(0);
  expect(page.url()).toMatch(/#today$/);
});

test('dirty Log date change asks first for previous and next day, and both choices work', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Log');
  const dateLabel = page.locator('.log-date-card__date');
  const initialDate = (await dateLabel.innerText()).trim();
  await notes(page).fill('unsaved date draft');

  // Previous day -> Keep editing keeps the date and the draft.
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(dateLabel).toHaveText(initialDate);
  await expect(notes(page)).toHaveValue('unsaved date draft');

  // Previous day -> Discard changes the date once and resets the editor.
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(dateLabel).not.toHaveText(initialDate);
  const previousDate = (await dateLabel.innerText()).trim();
  await expect(notes(page)).toHaveValue('');

  // Next day -> Keep editing keeps yesterday and the new draft.
  await notes(page).fill('unsaved yesterday draft');
  await page.getByRole('button', { name: 'Next day' }).click();
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(dateLabel).toHaveText(previousDate);
  await expect(notes(page)).toHaveValue('unsaved yesterday draft');

  // Next day -> Discard returns to today and resets the editor.
  await page.getByRole('button', { name: 'Next day' }).click();
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(dateLabel).toHaveText(initialDate);
  await expect(notes(page)).toHaveValue('');
});

test('Escape and backdrop cancel the draft dialog, preserve the draft, trap and restore focus and inert the page', async ({
  page,
}) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await notes(page).fill('unsaved keyboard draft');

  await clickNav(page, 'Insights');
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(dialog).toHaveAccessibleName(/discard unsaved draft/i);
  await expect(page.locator('#root')).toHaveJSProperty('inert', true);
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);

  // Tab stays inside the modal dialog.
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved keyboard draft');
  await expect(page.locator('#root')).toHaveJSProperty('inert', false);
  const activeText = await page.evaluate(() => document.activeElement?.textContent ?? '');
  expect(activeText).toContain('Insights');

  // Backdrop dismissal also cancels and keeps the draft and dirty state.
  await clickNav(page, 'Insights');
  await expect(draftDialog(page)).toBeVisible();
  await page.locator('.dialog-backdrop').click({ position: { x: 4, y: 4 } });
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved keyboard draft');

  await clickNav(page, 'Insights');
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
});

test('failed save and failed delete keep the draft and dirty state, then navigation still asks', async ({
  page,
}) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline note' } }]);
  await navTo(page, 'Log');
  await expect(notes(page)).toHaveValue('saved baseline note');
  await notes(page).fill('unsaved draft after failed save');

  // Inject a write failure for the records store in this page only.
  await page.evaluate(() => {
    const proto = IDBObjectStore.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const original = proto.put;
    (window as unknown as { __restorePut?: () => void }).__restorePut = () => {
      proto.put = original;
    };
    proto.put = function (this: IDBObjectStore, ...args: unknown[]) {
      if (this.name === 'records') throw new DOMException('Injected put failure', 'QuotaExceededError');
      return original.apply(this, args);
    };
  });
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByRole('alert')).toContainText(/no space left/i);
  await page.evaluate(() => (window as unknown as { __restorePut?: () => void }).__restorePut?.());
  await expect(notes(page)).toHaveValue('unsaved draft after failed save');

  await clickNav(page, 'Today');
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(notes(page)).toHaveValue('unsaved draft after failed save');

  // Inject a delete failure for the records store in this page only.
  await page.evaluate(() => {
    const proto = IDBObjectStore.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const original = proto.delete;
    (window as unknown as { __restoreDelete?: () => void }).__restoreDelete = () => {
      proto.delete = original;
    };
    proto.delete = function (this: IDBObjectStore, ...args: unknown[]) {
      if (this.name === 'records') throw new DOMException('Injected delete failure', 'UnknownError');
      return original.apply(this, args);
    };
  });
  await page.getByRole('button', { name: 'Delete record' }).click();
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByRole('alert')).toContainText(/could not be saved/i);
  await expect(draftDialog(page)).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { __restoreDelete?: () => void }).__restoreDelete?.());
  await expect(notes(page)).toHaveValue('unsaved draft after failed save');

  await clickNav(page, 'Today');
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
});

test('successful delete clears the draft and following navigation does not ask', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved record to delete' } }]);
  await navTo(page, 'Log');
  await expect(notes(page)).toHaveValue('saved record to delete');
  await notes(page).fill('unsaved edit before delete');

  await page.getByRole('button', { name: 'Delete record' }).click();
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByText('Record deleted from this device.')).toBeVisible();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(notes(page)).toHaveValue('');

  await clickNav(page, 'Today');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(draftDialog(page)).toHaveCount(0);
});

test('browser Back with a dirty Log draft: Keep editing keeps the draft and clears the pending intent', async ({
  page,
}) => {
  await page.goto('/');
  await navTo(page, 'Calendar');
  await navTo(page, 'Log');
  await notes(page).fill('unsaved browser Back keep draft');

  // Back from the dirty Log entry opens the confirmation and restores #log.
  await page.goBack();
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/unsaved draft/i);
  await expect(page).toHaveURL(/#log$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser Back keep draft');

  // A second Back while the dialog is pending keeps the dialog and the draft.
  await page.goBack();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/#log$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser Back keep draft');

  // An internal request while pending cannot replace the history intent.
  await requestInternalNavWhilePending(page, 'Insights');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/unsaved draft/i);

  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser Back keep draft');
  await expect(page).toHaveURL(/#log$/);

  // No stale transition executes after cancellation.
  await settleFrames(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(page).toHaveURL(/#log$/);
  await expect(draftDialog(page)).toHaveCount(0);

  // A later user navigation request asks again.
  await clickNav(page, 'Calendar');
  await expect(draftDialog(page)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(notes(page)).toHaveValue('unsaved browser Back keep draft');
});

test('browser Back with a dirty Log draft: Discard reaches the requested section once and drops the draft', async ({
  page,
}) => {
  await page.goto('/');
  await navTo(page, 'Calendar');
  await navTo(page, 'Log');
  await notes(page).fill('unsaved browser Back discard draft');

  await page.goBack();
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/unsaved draft/i);
  await expect(page).toHaveURL(/#log$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser Back discard draft');

  // A second history event and an internal request while pending cannot replace the first intent.
  await page.goBack();
  await expect(dialog).toBeVisible();
  await requestInternalNavWhilePending(page, 'Insights');
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await expect(page).toHaveURL(/#calendar$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toHaveCount(0);

  // No second or delayed transition occurs.
  await settleFrames(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await expect(page).toHaveURL(/#calendar$/);
  await expect(draftDialog(page)).toHaveCount(0);

  // The discarded draft is not carried over: opening Log is clean and empty.
  await navTo(page, 'Log');
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(notes(page)).toHaveValue('');
  await expect(page).toHaveURL(/#log$/);
});

test('browser Forward with a dirty Log draft: Keep editing keeps the draft and cancels the forward intent', async ({
  page,
}) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await navTo(page, 'Today');

  // Return to the clean Log entry, then dirty it.
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(page).toHaveURL(/#log$/);
  await expect(draftDialog(page)).toHaveCount(0);
  await notes(page).fill('unsaved browser Forward keep draft');

  // Forward from the dirty Log entry opens the confirmation and restores #log.
  await page.goForward();
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/unsaved draft/i);
  await expect(page).toHaveURL(/#log$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser Forward keep draft');

  // A repeated history event while the dialog is pending keeps the dialog and the draft.
  await page.goBack();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/#log$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser Forward keep draft');

  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser Forward keep draft');
  await expect(page).toHaveURL(/#log$/);

  // No stale forward transition executes after cancellation.
  await settleFrames(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(page).toHaveURL(/#log$/);
  await expect(draftDialog(page)).toHaveCount(0);

  // A later user navigation request asks again.
  await clickNav(page, 'Insights');
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(notes(page)).toHaveValue('unsaved browser Forward keep draft');
});

test('browser Forward with a dirty Log draft: Discard reaches the requested section once and drops the draft', async ({
  page,
}) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await navTo(page, 'Calendar');

  // Return to the clean Log entry, then dirty it.
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(page).toHaveURL(/#log$/);
  await expect(draftDialog(page)).toHaveCount(0);
  await notes(page).fill('unsaved browser Forward discard draft');

  await page.goForward();
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/unsaved draft/i);
  await expect(page).toHaveURL(/#log$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser Forward discard draft');

  // An internal request while pending cannot replace the forward intent.
  await requestInternalNavWhilePending(page, 'Insights');
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await expect(page).toHaveURL(/#calendar$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toHaveCount(0);

  // No stale transition remains pending.
  await settleFrames(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await expect(page).toHaveURL(/#calendar$/);
  await expect(draftDialog(page)).toHaveCount(0);

  // The discarded draft is not carried over.
  await navTo(page, 'Log');
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(notes(page)).toHaveValue('');
  await expect(page).toHaveURL(/#log$/);
});
