import { expect, test, type Locator, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

// Multi-context durability tests poll IndexedDB across several pages; allow
// enough wall time on slower browser engines under parallel project load.
test.setTimeout(60_000);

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

function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function clickNav(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  return nav.getByText(label, { exact: true }).click();
}

async function navTo(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  await clickNav(page, label);
  await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
}

function notes(page: Page) {
  return page.locator('#log-notes');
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

async function readStore(page: Page, storeName: 'records' | 'drafts' | 'draftMeta'): Promise<Record<string, any>[]> {
  return page.evaluate(
    (name) =>
      new Promise<Record<string, any>[]>((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(name)) {
            db.close();
            resolve([]);
            return;
          }
          const tx = db.transaction(name, 'readonly');
          const get = tx.objectStore(name).getAll();
          get.onsuccess = () => {
            resolve(get.result as Record<string, any>[]);
            db.close();
          };
          get.onerror = () => reject(get.error);
        };
      }),
    storeName,
  );
}

async function readEpoch(page: Page): Promise<string | null> {
  const rows = await readStore(page, 'draftMeta');
  const row = rows.find((item) => item.key === 'meta');
  return row ? String(row.epoch) : null;
}

function activeDraftNotes(page: Page, date: string) {
  return readStore(page, 'drafts').then((rows) => {
    const row = rows.find((item) => item.date === date && item.state === 'active');
    return row ? String(row.draft?.notes ?? '') : null;
  });
}

async function waitStoredDraft(page: Page, date: string, text: string) {
  await expect.poll(() => activeDraftNotes(page, date), { timeout: 8000 }).toBe(text);
}

async function waitNoActiveDraft(page: Page, date: string) {
  await expect
    .poll(async () => {
      const rows = await readStore(page, 'drafts');
      return rows.filter((item) => item.date === date && item.state === 'active').length;
    }, { timeout: 8000 })
    .toBe(0);
}

async function waitClearedSlot(page: Page, date: string) {
  await expect
    .poll(async () => {
      const rows = await readStore(page, 'drafts');
      const row = rows.find((item) => item.date === date);
      return row?.state ?? 'none';
    }, { timeout: 8000 })
    .not.toBe('active');
}

function recoveryDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Unsaved drafts found' });
}

async function openLog(page: Page) {
  await navTo(page, 'Log');
}

async function reloadToday(page: Page) {
  await page.reload();
  // A reload with startup drafts shows the recovery list first (section
  // content mounts after it closes). Otherwise the current section remains.
  await expect(
    page
      .getByRole('dialog', { name: 'Unsaved drafts found' })
      .or(page.getByRole('heading', { level: 1, name: /^(Today|Calendar|Log|Insights|Settings)$/ })),
  ).toBeVisible();
}

function backupBuffer(records: readonly Record<string, unknown>[]) {
  return Buffer.from(
    JSON.stringify(
      {
        format: 'gekkabijin-export',
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        recordCount: records.length,
        records,
        preferences: SEEDED_PREFERENCES,
      },
      null,
      2,
    ),
    'utf8',
  );
}

async function importFile(page: Page, records: readonly Record<string, unknown>[], mode: 'merge' | 'replace') {
  await page.locator('#import-file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: backupBuffer(records),
  });
  if (mode === 'replace') {
    await page.getByText('Replace all records', { exact: true }).click();
    await page.getByRole('button', { name: /Review permanent replacement/ }).click();
    await page.getByRole('button', { name: 'Replace all journal records permanently' }).click();
    await expect(page.getByRole('status').filter({ hasText: /Replacement complete/ })).toBeVisible();
  } else {
    await expect(page.getByText(/Preview: backup\.json/)).toBeVisible();
    const conflicts = page.getByText('Conflicts — choose what to do for each date');
    if ((await conflicts.count()) > 0) {
      await conflicts.waitFor();
      const option = page.locator('label.import-option').filter({ hasText: 'Use the imported record for this date' }).first();
      await option.click();
      await expect(page.getByLabel('Use the imported record for this date').first()).toBeChecked();
    }
    await page.getByRole('button', { name: /Apply merge/ }).click();
    await expect(page.getByRole('status').filter({ hasText: /Merge complete/ })).toBeVisible();
  }
}

test('D-01 startup list shows date only and Review opens the per-date prompt without loading a record', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-01 durable draft text');
  await waitStoredDraft(page, today, 'D-01 durable draft text');

  await reloadToday(page);
  const dialog = recoveryDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(longDate(today));
  await expect(dialog).not.toContainText('D-01 durable draft text');
  // Review opens the Log for that date; the per-date prompt blocks editing.
  await dialog.getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  const prompt = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(prompt).toBeVisible();
  await expect(notes(page)).toBeDisabled();
  const records = await readStore(page, 'records');
  expect(records.find((r) => r.date === today)?.journal?.notes).toBe('saved baseline');
});

test('D-02 Restore draft loads unsaved text, shows recovered state, does not change the record until Save', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-02 recovered note');
  await waitStoredDraft(page, today, 'D-02 recovered note');

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  await page.getByRole('dialog', { name: 'Recover unsaved draft?' }).getByRole('button', { name: 'Restore draft', exact: true }).click();
  await expect(notes(page)).toHaveValue('D-02 recovered note');
  await expect(notes(page)).toBeEnabled();
  await expect(page.getByRole('status').filter({ hasText: 'Recovered unsaved draft — not saved' })).toBeVisible();
  // Saved record is still unchanged after restore.
  expect((await readStore(page, 'records')).find((r) => r.date === today)?.journal?.notes).toBe('saved baseline');
  // Today calculations are not affected by unsaved drafts: only one record exists with old content.
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect
    .poll(async () => (await readStore(page, 'records')).find((r) => r.date === today)?.journal?.notes)
    .toBe('D-02 recovered note');
  await waitClearedSlot(page, today);
});

test('D-03 startup Discard permanently clears the stored draft and nothing returns after reload', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-03 discard me');
  await waitStoredDraft(page, today, 'D-03 discard me');

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: `Discard draft for ${longDate(today)}` }).click();
  await expect(recoveryDialog(page)).toHaveCount(0);
  await waitClearedSlot(page, today);
  await reloadToday(page);
  await expect(recoveryDialog(page)).toHaveCount(0);
  await openLog(page);
  await expect(notes(page)).toHaveValue('saved baseline');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('D-04 Not now leaves the slot untouched; the date is read-only with Review draft until resolved', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-04 later note');
  await waitStoredDraft(page, today, 'D-04 later note');

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: 'Not now' }).click();
  await expect(recoveryDialog(page)).toHaveCount(0);
  // The app was reloaded on #log, so the per-date prompt opens once the
  // startup list is dismissed.
  const prompt = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'An unsaved draft is waiting for this date.' }).first()).toBeVisible();
  await expect(notes(page)).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Save record' })).toBeDisabled();
  expect(await activeDraftNotes(page, today)).toBe('D-04 later note');
  // Review draft reopens the prompt.
  await page.getByRole('button', { name: 'Review draft' }).click();
  await expect(page.getByRole('dialog', { name: 'Recover unsaved draft?' })).toBeVisible();
});

test('D-05 beforeunload warning contract: clean is not warned, dirty draft is warned', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  const cleanPrevented = await page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(cleanPrevented).toBe(false);
  await notes(page).fill('D-05 dirty text');
  await waitStoredDraft(page, today, 'D-05 dirty text');
  const dirtyPrevented = await page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(dirtyPrevented).toBe(true);
});

test('D-06 closing and reopening the page offers the stored draft and restoring works', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-06 across close');
  await waitStoredDraft(page, today, 'D-06 across close');
  await page.close();

  const next = await context.newPage();
  await next.goto('/');
  await expect(recoveryDialog(next)).toBeVisible();
  await recoveryDialog(next).getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  await next.getByRole('dialog', { name: 'Recover unsaved draft?' }).getByRole('button', { name: 'Restore draft', exact: true }).click();
  await expect(notes(next)).toHaveValue('D-06 across close');
});

test('D-07 failed Save keeps the stored draft and restores it after reload', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-07 draft stays stored');
  await waitStoredDraft(page, today, 'D-07 draft stays stored');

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
  await expect(notes(page)).toHaveValue('D-07 draft stays stored');
  expect(await activeDraftNotes(page, today)).toBe('D-07 draft stays stored');

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  await page.getByRole('dialog', { name: 'Recover unsaved draft?' }).getByRole('button', { name: 'Restore draft', exact: true }).click();
  await expect(notes(page)).toHaveValue('D-07 draft stays stored');
});

test('D-08 in-app Discard during navigation conditionally clears the stored slot', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-08 leave and discard');
  await waitStoredDraft(page, today, 'D-08 leave and discard');
  await clickNav(page, 'Calendar');
  const guard = page.getByRole('dialog');
  await expect(guard).toBeVisible();
  await guard.getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await waitClearedSlot(page, today);
  await reloadToday(page);
  await expect(recoveryDialog(page)).toHaveCount(0);
  await openLog(page);
  await expect(notes(page)).toHaveValue('saved baseline');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('D-09 Delete record stores a cleared tombstone and removes the active draft', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'delete me' } }]);
  await openLog(page);
  await notes(page).fill('D-09 draft before delete');
  await waitStoredDraft(page, today, 'D-09 draft before delete');
  await page.getByRole('button', { name: 'Delete record' }).click();
  await page.getByRole('dialog', { name: /Delete this day/ }).getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Record deleted from this device.' }).first()).toBeVisible();
  await waitClearedSlot(page, today);
  const rows = await readStore(page, 'drafts');
  const row = rows.find((r) => r.date === today);
  expect(row?.state).toBe('cleared');
  expect(row?.draft).toBeUndefined();
  expect((await readStore(page, 'records')).find((r) => r.date === today)).toBeUndefined();
  await reloadToday(page);
  await expect(recoveryDialog(page)).toHaveCount(0);
});

test('D-10 Delete all data clears drafts and tombstones, reports drafts, and uses a new epoch', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-10 delete all draft');
  await waitStoredDraft(page, today, 'D-10 delete all draft');
  const epochBefore = await readEpoch(page);
  expect(epochBefore).toBeTruthy();

  // Delete from a second window so the first window keeps its dirty editor
  // and pending in-memory text.
  const other = await context.newPage();
  await other.goto('/');
  await recoveryDialog(other).getByRole('button', { name: 'Not now' }).click();
  await navTo(other, 'Settings');
  await other.getByRole('button', { name: 'Delete all data' }).click();
  const dialog = other.getByRole('dialog', { name: 'Delete all journal data?' });
  await expect(dialog).toContainText('unsaved draft');
  await dialog.getByRole('button', { name: 'Delete everything permanently' }).click();
  await expect(other.getByRole('status').filter({ hasText: /deleted\. This includes records, preferences and unsaved drafts/ })).toBeVisible({ timeout: 15000 });
  await reloadToday(page);
  await expect(recoveryDialog(page)).toHaveCount(0);
  expect(await readStore(page, 'drafts')).toEqual([]);
  expect(await readStore(page, 'records')).toEqual([]);
  const epochAfter = await readEpoch(page);
  expect(epochAfter).toBeTruthy();
  expect(epochAfter).not.toBe(epochBefore);
});

test('D-11 import merge preserves draft slots and epoch, and a changed saved record shows the conflict prompt', async ({ page, context }) => {
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  await notes(page).fill('D-11 my local draft');
  await waitStoredDraft(page, today, 'D-11 my local draft');
  const epochBefore = await readEpoch(page);

  // Another window imports while this window still has the Log open.
  const other = await context.newPage();
  await other.goto('/');
  await recoveryDialog(other).getByRole('button', { name: 'Not now' }).click();
  await navTo(other, 'Settings');
  await importFile(
    other,
    [
      { date: today, journal: { notes: 'imported changed note' } },
      { date: yesterday, journal: { notes: 'imported other day' } },
    ],
    'merge',
  );
  expect(await readEpoch(other)).toBe(epochBefore);
  expect(await activeDraftNotes(other, today)).toBe('D-11 my local draft');
  expect((await readStore(other, 'records')).find((r) => r.date === today)?.journal?.notes).toBe('imported changed note');

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  const prompt = page.getByRole('dialog', { name: 'Saved record changed' });
  await expect(prompt).toBeVisible();
  await expect(prompt).toContainText(/changed after this draft was started/i);
  expect((await readStore(page, 'records')).find((r) => r.date === today)?.journal?.notes).toBe('imported changed note');
});

test('D-12 saved-record conflict prompt: keep saved clears the draft; overwrite replaces the record explicitly', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  await notes(page).fill('D-12 my draft');
  await waitStoredDraft(page, today, 'D-12 my draft');

  // Simulate a changed saved record from another writer after the draft started.
  await page.evaluate(async (date) => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('gekkabijin');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('records', 'readwrite');
        tx.objectStore('records').put({ date, journal: { notes: 'changed elsewhere' } });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, today);

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  const prompt = page.getByRole('dialog', { name: 'Saved record changed' });
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'Keep saved record' }).click();
  await expect(prompt).toHaveCount(0);
  await waitClearedSlot(page, today);
  await expect(notes(page)).toHaveValue('changed elsewhere');

  // Create a fresh draft, change the saved record again, then explicitly overwrite.
  await notes(page).fill('D-12 overwrite me');
  await waitStoredDraft(page, today, 'D-12 overwrite me');
  await page.evaluate(async (date) => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('gekkabijin');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('records', 'readwrite');
        tx.objectStore('records').put({ date, journal: { notes: 'changed again' } });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, today);
  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  await page.getByRole('dialog', { name: 'Saved record changed' }).getByRole('button', { name: 'Restore draft (unsaved)' }).click();
  await expect(notes(page)).toHaveValue('D-12 overwrite me');
  await page.getByRole('button', { name: 'Save record' }).click();
  const conflict = page.getByRole('dialog', { name: 'This day was changed in another window' });
  await expect(conflict).toBeVisible();
  expect((await readStore(page, 'records')).find((r) => r.date === today)?.journal?.notes).toBe('changed again');
  await conflict.getByRole('button', { name: 'Overwrite with my draft' }).click();
  await expect(conflict).toHaveCount(0);
  await expect
    .poll(async () => (await readStore(page, 'records')).find((r) => r.date === today)?.journal?.notes)
    .toBe('D-12 overwrite me');
  await waitClearedSlot(page, today);
});

test('D-13 record deleted in another tab: autosave conflicts, Save does not create, fresh edit after reload creates', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await openLog(other);

  await notes(page).fill('D-13 from tab A');
  await waitStoredDraft(page, today, 'D-13 from tab A');

  await other.getByRole('button', { name: 'Delete record' }).click();
  await other.getByRole('dialog', { name: /Delete this day/ }).getByRole('button', { name: 'Delete permanently' }).click();
  await expect(other.getByRole('status').filter({ hasText: 'Record deleted from this device.' }).first()).toBeVisible();
  await waitClearedSlot(other, today);

  // Tab A's next edit attempts an autosave with a stale fence.
  await notes(page).fill('D-13 from tab A edited later');
  await expect(page.getByRole('status').filter({ hasText: /changed in another window/ }).first()).toBeVisible({ timeout: 8000 });
  expect(await activeDraftNotes(page, today)).toBeNull();

  // Save must not silently create a record.
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  expect((await readStore(page, 'records')).find((r) => r.date === today)).toBeUndefined();

  // Explicit re-read: Show saved record resets to a blank day with the cleared fence.
  await page.getByRole('button', { name: 'Review latest draft' }).click();
  const review = page.getByRole('dialog', { name: 'Draft changed in another window' });
  await expect(review).toBeVisible();
  await review.getByRole('button', { name: 'Show saved record' }).click();
  await expect(review).toHaveCount(0);
  await expect(notes(page)).toHaveValue('');
  await expect(notes(page)).toBeEnabled();
  await notes(page).fill('D-13 fresh create after delete');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect
    .poll(async () => (await readStore(page, 'records')).find((r) => r.date === today)?.journal?.notes)
    .toBe('D-13 fresh create after delete');
  await waitClearedSlot(page, today);
});

test('D-14 corrupt draft row is listed by date with a reason, never loaded, and only discarded explicitly', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await page.evaluate(async (date) => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('gekkabijin');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('drafts', 'readwrite');
        tx.objectStore('drafts').put({ date, formatVersion: 99, garbage: 'D-14 secret corrupt text' });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, today);

  await reloadToday(page);
  const dialog = recoveryDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Unreadable drafts');
  await expect(dialog).toContainText(longDate(today));
  await expect(dialog).not.toContainText('D-14 secret corrupt text');
  // Leave the startup list open, then open Log for the date: the bad row must
  // not load or be repaired.
  await dialog.getByRole('button', { name: 'Not now' }).click();
  await openLog(page);
  await expect(page.getByRole('alert').filter({ hasText: /unreadable/i }).first()).toBeVisible();
  await expect(notes(page)).not.toHaveValue(/D-14/);
  await expect(notes(page)).toBeDisabled();
  expect((await readStore(page, 'drafts')).some((r) => r.garbage === 'D-14 secret corrupt text')).toBe(true);

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: `Discard unreadable draft for ${longDate(today)}` }).click();
  await expect(recoveryDialog(page)).toHaveCount(0);
  await expect
    .poll(async () => (await readStore(page, 'drafts')).some((r) => r.garbage === 'D-14 secret corrupt text'))
    .toBe(false);
  await reloadToday(page);
  await expect(recoveryDialog(page)).toHaveCount(0);
});

test('D-15 recovery dialog traps focus, closes with Escape, restores focus, and has date names', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-15 focus draft');
  await waitStoredDraft(page, today, 'D-15 focus draft');
  const trigger = page.getByRole('button', { name: 'Close' }).first();
  await trigger.focus();
  await reloadToday(page);
  const dialog = recoveryDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: `Review draft for ${longDate(today)}` })).toBeVisible();
  // Page behind the dialog is inert.
  await expect.poll(() => page.evaluate(() => document.getElementById('root')?.hasAttribute('inert') ?? false)).toBe(true);
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => {
      const active = document.activeElement;
      const dlg = document.querySelector('[role="dialog"]');
      return Boolean(active && dlg && dlg.contains(active));
    });
    expect(inside).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(await activeDraftNotes(page, today)).toBe('D-15 focus draft');
});

test('D-16 draft conflict stays distinct from saved-record conflict; only a changed record shows the overwrite dialog', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await openLog(other);

  // Tab A commits the first draft.
  await notes(page).fill('D-16 saved by tab A');
  await waitStoredDraft(page, today, 'D-16 saved by tab A');

  // Tab B's autosave conflicts. The saved record is still unchanged.
  await notes(other).fill('D-16 tab B text');
  await expect(other.getByRole('status').filter({ hasText: /changed in another window/ }).first()).toBeVisible({ timeout: 8000 });
  expect((await readStore(other, 'records')).find((r) => r.date === today)?.journal?.notes).toBe('saved base');
  await other.getByRole('button', { name: 'Save record' }).click();
  await expect(other.getByRole('dialog', { name: 'This day was changed in another window' })).toHaveCount(0);
  expect((await readStore(other, 'records')).find((r) => r.date === today)?.journal?.notes).toBe('saved base');

  // Tab A now changes the saved record.
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect
    .poll(async () => (await readStore(page, 'records')).find((r) => r.date === today)?.journal?.notes)
    .toBe('D-16 saved by tab A');

  // Only now does Tab B's Save show the saved-record conflict dialog.
  await other.getByRole('button', { name: 'Save record' }).click();
  await expect(other.getByRole('dialog', { name: 'This day was changed in another window' })).toBeVisible();
  expect((await readStore(other, 'records')).find((r) => r.date === today)?.journal?.notes).toBe('D-16 saved by tab A');
});

// --- D-17 static server for the service-worker update scenario -----------------
const DIST = join(process.cwd(), 'dist');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

async function startStaticServer(): Promise<{ server: Server; url: string; setValid: (valid: boolean) => void }> {
  let valid = false;
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');
      const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
      const file = normalize(join(DIST, pathname));
      if (!file.startsWith(DIST + sep) && file !== join(DIST, 'index.html')) {
        response.statusCode = 403;
        response.end('Forbidden');
        return;
      }
      let data = await readFile(file);
      if (pathname === '/index.html' && valid) {
        data = Buffer.from(
          data.toString('utf8').replace('</head>', '<meta name="gekkabijin-test-update" content="applied"></head>'),
        );
        response.setHeader('Cache-Control', 'no-store');
      }
      if (pathname === '/sw.js') {
        let source = data.toString('utf8');
        if (valid) source = source.replace(/const BUILD_VERSION = "[^"]+";/, 'const BUILD_VERSION = "wo06-test-update";');
        data = Buffer.from(source);
        response.setHeader('Cache-Control', 'no-store');
      }
      response.setHeader('Content-Type', MIME[extname(file).toLowerCase()] ?? 'application/octet-stream');
      response.end(data);
    } catch {
      response.statusCode = 404;
      response.end('Not found');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return {
    server,
    url: `http://127.0.0.1:${port}`,
    setValid: (next) => {
      valid = next;
    },
  };
}

test('D-17 update confirm Discard draft and update finalizes the discard before reloading', async ({ page }) => {
  const app = await startStaticServer();
  const today = daysAgo(0);
  try {
    await page.goto(`${app.url}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15000 })
      .toBe(true);
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

    await clickNav(page, 'Log');
    await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
    await notes(page).fill('D-17 draft before update');
    await waitStoredDraft(page, today, 'D-17 draft before update');

    app.setValid(true);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    await expect(page.getByText('A new version of Gekkabijin is ready.')).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: 'Update now' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('unsaved draft');
    const reloaded = page.waitForEvent('load');
    await dialog.getByRole('button', { name: 'Discard draft and update' }).click();
    await reloaded;
    await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
    await expect(page.locator('meta[name="gekkabijin-test-update"]')).toHaveAttribute('content', 'applied');
    await expect(recoveryDialog(page)).toHaveCount(0);
    expect(await activeDraftNotes(page, today)).toBeNull();
    const rows = await readStore(page, 'drafts');
    const row = rows.find((r) => r.date === today);
    expect(row?.state ?? 'none').not.toBe('active');
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  }
});

test('D-18 drafts stay out of the URL, export file, Cache Storage and make no external requests', async ({ page, context }) => {
  const secret = 'D-18 EXPORT_SECRET_DRAFT_TEXT do not leak';
  const external: string[] = [];
  context.on('request', (request) => {
    const url = request.url();
    if (url.startsWith('data:') || url.startsWith('blob:')) return;
    const host = new URL(url).hostname;
    if (host !== 'localhost' && host !== '127.0.0.1') external.push(url);
  });
  await seedJournal(page, []);
  await openLog(page);
  await notes(page).fill(secret);
  const today = daysAgo(0);
  await waitStoredDraft(page, today, secret);
  await expect.poll(() => page.url().includes('EXPORT_SECRET')).toBe(false);

  // A second window exports while the first window still holds the stored draft.
  const other = await context.newPage();
  await other.goto('/');
  await recoveryDialog(other).getByRole('button', { name: 'Not now' }).click();
  await navTo(other, 'Settings');
  const [download] = await Promise.all([
    other.waitForEvent('download'),
    other.getByRole('button', { name: 'Export backup file' }).click(),
  ]);
  const exportPath = await download.path();
  const content = await readFile(exportPath, 'utf8');
  expect(content).not.toContain('EXPORT_SECRET');
  const parsed = JSON.parse(content);
  expect(parsed.records).toEqual([]);
  expect(JSON.stringify(parsed)).not.toContain('draft');

  // Cache Storage holds no draft content.
  const cacheLeak = await other.evaluate(async (text) => {
    const names = await caches.keys();
    for (const name of names) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      for (const request of requests) {
        const response = await cache.match(request);
        if (!response) continue;
        if ((await response.clone().text()).includes(text)) return request.url;
      }
    }
    return null;
  }, secret);
  expect(cacheLeak).toBeNull();
  // No external request from the app.
  await other.waitForTimeout(200);
  expect(external).toEqual([]);
});

test('D-20 import replace and full deletion in one window fence another window that is editing', async ({ page, context }) => {
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  await seedJournal(page, []);
  await openLog(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await openLog(other);
  await notes(page).fill('D-20 pending in window A');
  await waitStoredDraft(page, today, 'D-20 pending in window A');
  const epochBefore = await readEpoch(page);

  // Replace in the other window.
  await navTo(other, 'Settings');
  await importFile(other, [{ date: yesterday, journal: { notes: 'D-20 imported record' } }], 'replace');
  const epochAfterReplace = await readEpoch(other);
  expect(epochAfterReplace).not.toBe(epochBefore);
  expect(await activeDraftNotes(other, today)).toBeNull();

  // Window A's next edit conflicts on the changed epoch and cannot write its draft.
  await notes(page).fill('D-20 edited after replace');
  await expect(page.getByRole('status').filter({ hasText: /journal was replaced or deleted in another window/ }).first()).toBeVisible({ timeout: 8000 });
  expect(await activeDraftNotes(page, today)).toBeNull();
  await page.getByRole('button', { name: 'Reload this date' }).click();
  await expect(notes(page)).toHaveValue('');
  await expect(notes(page)).toBeEnabled();

  // Now edit again in window A and delete all data in the other window.
  await notes(page).fill('D-20 pending before delete all');
  await waitStoredDraft(page, today, 'D-20 pending before delete all');
  await other.getByRole('button', { name: 'Delete all data' }).click();
  await other.getByRole('dialog', { name: 'Delete all journal data?' }).getByRole('button', { name: 'Delete everything permanently' }).click();
  await expect(other.getByRole('status').filter({ hasText: /deleted\. This includes records, preferences and unsaved drafts/ })).toBeVisible({ timeout: 15000 });

  // Window A must not recreate a draft or record after deletion.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(recoveryDialog(page)).toHaveCount(0);
  expect(await readStore(page, 'drafts')).toEqual([]);
  expect(await readStore(page, 'records')).toEqual([]);
});

test('D-21 busy/finalizing state is exposed textually and controls return after a failed Save', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-21 busy draft');

  await page.evaluate(() => {
    const observations: Array<{ busy: string | null; status: string; saveDisabled: boolean | null; fieldsetDisabled: boolean | null }> = [];
    (window as unknown as { __busyObservations: typeof observations }).__busyObservations = observations;
    const record = () => {
      const editor = document.querySelector('.log-editor');
      const status = document.querySelector('.log-actions__hint')?.textContent ?? '';
      const save = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Save record') as HTMLButtonElement | undefined;
      const fieldset = document.querySelector('.log-fieldset') as HTMLFieldSetElement | null;
      observations.push({
        busy: editor?.getAttribute('aria-busy') ?? null,
        status,
        saveDisabled: save ? save.disabled : null,
        fieldsetDisabled: fieldset ? fieldset.disabled : null,
      });
    };
    const observer = new MutationObserver(record);
    observer.observe(document.body, { attributes: true, subtree: true, childList: true, characterData: true });
    record();
  });
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved on this device.' }).first()).toBeVisible();
  const observations = await page.evaluate(
    () => (window as unknown as { __busyObservations: Array<{ busy: string | null; status: string; saveDisabled: boolean | null; fieldsetDisabled: boolean | null }> }).__busyObservations,
  );
  expect(
    observations.some((o) => o.busy === 'true' && /Saving…/.test(o.status) && o.saveDisabled === true && o.fieldsetDisabled === true),
  ).toBe(true);

  // A failed save also restores enabled controls and reports the failure.
  await notes(page).fill('D-21 failed save text');
  await waitStoredDraft(page, today, 'D-21 failed save text');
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
  await expect(page.getByRole('button', { name: 'Save record' })).toBeEnabled();
  await expect(notes(page)).toBeEnabled();
  await page.evaluate(() => (window as unknown as { __restorePut?: () => void }).__restorePut?.());
  await waitStoredDraft(page, today, 'D-21 failed save text');
});

// WO-06A test barriers (development build only; absent from production builds).
interface BarrierControl {
  hold: boolean;
  release: (() => void) | null;
}

type BarrierName =
  | '__gekkabijinTestSaveBarrier'
  | '__gekkabijinTestDraftWriteBarrier'
  | '__gekkabijinTestRecordReadBarrier'
  | '__gekkabijinTestDiscardInvalidBarrier'
  | '__gekkabijinTestAdoptBarrier';

async function holdBarrier(page: Page, name: BarrierName) {
  await page.evaluate((key) => {
    (window as unknown as Record<string, BarrierControl>)[key] = { hold: true, release: null };
  }, name);
}

async function waitBarrierHeld(page: Page, name: BarrierName) {
  await expect
    .poll(
      () =>
        page.evaluate(
          (key) => typeof (window as unknown as Record<string, BarrierControl>)[key]?.release === 'function',
          name,
        ),
      { timeout: 8000 },
    )
    .toBe(true);
}

async function releaseBarrier(page: Page, name: BarrierName) {
  await page.evaluate((key) => {
    const control = (window as unknown as Record<string, BarrierControl>)[key];
    if (!control || typeof control.release !== 'function') {
      throw new Error(`Test barrier ${key} was not held.`);
    }
    control.release();
  }, name);
}

test('D-20 pending-debounce Save race: page B autosave after page A saved conflicts and does not recreate the draft', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);

  // Page B starts its session from the same initial draft fence (no slot yet)
  // and holds its pending autosave before the IndexedDB transaction. Playwright's
  // fake clock is per BrowserContext and would freeze both windows, so this
  // per-page development-build barrier is used as the deterministic barrier.
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await openLog(other);
  await holdBarrier(other, '__gekkabijinTestDraftWriteBarrier');
  await notes(other).fill('D-20 B pending save-race text');
  await waitBarrierHeld(other, '__gekkabijinTestDraftWriteBarrier');
  expect(await activeDraftNotes(page, today)).toBeNull();

  // Page A commits a draft and explicitly saves the DayRecord. The Save
  // atomically writes the record and advances the slot to a cleared tombstone.
  await notes(page).fill('D-20 A saved text');
  await waitStoredDraft(page, today, 'D-20 A saved text');
  const active = (await readStore(page, 'drafts')).find((row) => row.date === today);
  expect(active?.state).toBe('active');
  const activeRevision = Number(active?.revision);
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect
    .poll(async () => (await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes)
    .toBe('D-20 A saved text');
  await waitClearedSlot(page, today);
  const cleared = (await readStore(page, 'drafts')).find((row) => row.date === today);
  expect(cleared?.state).toBe('cleared');
  expect(cleared?.draft).toBeUndefined();
  expect(Number(cleared?.revision)).toBeGreaterThan(activeRevision);
  const clearedRevision = Number(cleared?.revision);
  const recordsBefore = await readStore(page, 'records');
  expect(await activeDraftNotes(page, today)).toBeNull();

  // Only now release Page B's pending autosave so it attempts its write.
  await releaseBarrier(other, '__gekkabijinTestDraftWriteBarrier');

  // Page B must receive DRAFT_CONFLICT and must not recreate an active draft.
  await expect(other.getByRole('status').filter({ hasText: /changed in another window/ }).first()).toBeVisible({
    timeout: 8000,
  });
  await expect(
    other.getByRole('status').filter({ hasText: /in this window only and are not yet stored/ }).first(),
  ).toBeVisible();
  expect(await activeDraftNotes(other, today)).toBeNull();
  const afterDraft = (await readStore(other, 'drafts')).find((row) => row.date === today);
  expect(afterDraft?.state).toBe('cleared');
  expect(Number(afterDraft?.revision)).toBe(clearedRevision);
  // The saved record and tombstone are unchanged by Page B's delayed write.
  expect(await readStore(other, 'records')).toEqual(recordsBefore);

  // Page B requires an explicit user resolution; Review latest draft reports
  // that the draft is no longer stored.
  await other.getByRole('button', { name: 'Review latest draft' }).click();
  const review = other.getByRole('dialog', { name: 'Draft changed in another window' });
  await expect(review).toBeVisible();
  await expect(review).toContainText(/no longer stored/i);
  expect(await activeDraftNotes(other, today)).toBeNull();
});

test('D-20 pending-debounce Discard race: page B autosave after page A discarded conflicts and does not recreate the draft', async ({ page, context }) => {
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  await seedJournal(page, [{ date: yesterday, journal: { notes: 'other day record' } }]);
  await openLog(page);

  // Both windows start from the same initial fence: today has no draft slot.
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await openLog(other);
  await holdBarrier(other, '__gekkabijinTestDraftWriteBarrier');
  await notes(other).fill('D-20 B pending discard-race text');
  await waitBarrierHeld(other, '__gekkabijinTestDraftWriteBarrier');
  expect(await activeDraftNotes(page, today)).toBeNull();

  // Page A commits a draft and explicitly discards it (Close -> Discard draft
  // and continue), producing a cleared tombstone without saving a DayRecord.
  await notes(page).fill('D-20 A discard text');
  await waitStoredDraft(page, today, 'D-20 A discard text');
  const active = (await readStore(page, 'drafts')).find((row) => row.date === today);
  expect(active?.state).toBe('active');
  const activeRevision = Number(active?.revision);
  await page.getByRole('button', { name: 'Close' }).first().click();
  const guard = page.getByRole('dialog', { name: 'Discard unsaved draft?' });
  await expect(guard).toBeVisible();
  await guard.getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await waitClearedSlot(page, today);
  const cleared = (await readStore(page, 'drafts')).find((row) => row.date === today);
  expect(cleared?.state).toBe('cleared');
  expect(cleared?.draft).toBeUndefined();
  expect(Number(cleared?.revision)).toBeGreaterThan(activeRevision);
  const clearedRevision = Number(cleared?.revision);
  const recordsBefore = await readStore(page, 'records');
  expect(recordsBefore.find((row) => row.date === today)).toBeUndefined();
  expect(recordsBefore.find((row) => row.date === yesterday)?.journal?.notes).toBe('other day record');
  expect(await activeDraftNotes(page, today)).toBeNull();

  // Only now release Page B's pending autosave so it attempts its write.
  await releaseBarrier(other, '__gekkabijinTestDraftWriteBarrier');

  // Page B must receive DRAFT_CONFLICT and must not recreate the draft.
  await expect(other.getByRole('status').filter({ hasText: /changed in another window/ }).first()).toBeVisible({
    timeout: 8000,
  });
  await expect(
    other.getByRole('status').filter({ hasText: /in this window only and are not yet stored/ }).first(),
  ).toBeVisible();
  expect(await activeDraftNotes(other, today)).toBeNull();
  const afterDraft = (await readStore(other, 'drafts')).find((row) => row.date === today);
  expect(afterDraft?.state).toBe('cleared');
  expect(Number(afterDraft?.revision)).toBe(clearedRevision);
  // No DayRecord was created or modified by either window.
  expect(await readStore(other, 'records')).toEqual(recordsBefore);
  expect((await readStore(other, 'records')).find((row) => row.date === today)).toBeUndefined();

  // Explicit resolution is required: the review dialog says the draft is gone.
  await other.getByRole('button', { name: 'Review latest draft' }).click();
  const review = other.getByRole('dialog', { name: 'Draft changed in another window' });
  await expect(review).toBeVisible();
  await expect(review).toContainText(/no longer stored/i);
  expect(await activeDraftNotes(other, today)).toBeNull();
});

test('D-21 deferred Save holds busy state until the storage transaction is released', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('D-21 deferred save text');
  await waitStoredDraft(page, today, 'D-21 deferred save text');

  // Hold the next Save before its storage transaction (development build only).
  await holdBarrier(page, '__gekkabijinTestSaveBarrier');
  await page.getByRole('button', { name: 'Save record' }).click();
  await waitBarrierHeld(page, '__gekkabijinTestSaveBarrier');

  // Deterministic busy assertions while the Save is held.
  const editor = page.locator('.log-editor');
  await expect(editor).toHaveAttribute('aria-busy', 'true');
  await expect(page.locator('.log-actions__hint')).toHaveText('Saving…');
  await expect(page.getByRole('button', { name: 'Save record' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Delete record' })).toBeDisabled();
  await expect(page.locator('.log-fieldset')).toHaveAttribute('disabled', '');
  await expect(notes(page)).toBeDisabled();
  // The pending draft is intact and no record was written yet.
  expect(await activeDraftNotes(page, today)).toBe('D-21 deferred save text');
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe(
    'saved baseline',
  );

  // Release deterministically: Save completes and controls are restored.
  await releaseBarrier(page, '__gekkabijinTestSaveBarrier');
  await expect(page.locator('.log-actions__hint')).toHaveText('Saved on this device.');
  await expect(editor).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('button', { name: 'Save record' })).toBeEnabled();
  await expect(page.locator('.log-fieldset')).not.toHaveAttribute('disabled', '');
  await expect(notes(page)).toBeEnabled();
  await expect
    .poll(async () => (await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes)
    .toBe('D-21 deferred save text');
  await waitClearedSlot(page, today);
});

test('WO-06A long-lived tab classifies a stored draft against the fresh saved record', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A long-lived draft');
  await waitStoredDraft(page, today, 'WO-06A long-lived draft');

  // Load Page A once before Page B changes anything, so the startup recovery
  // list opens with Page A's in-memory records at 'saved base'. This is the
  // last load of Page A; it must stay the same document from here on.
  await reloadToday(page);
  const startup = recoveryDialog(page);
  await expect(startup).toBeVisible();
  await page.evaluate(() => {
    (window as unknown as { __wo06aLongLived?: string }).__wo06aLongLived = 'same-document';
  });

  // Page B changes the saved record through the normal Settings import path
  // (merge with explicit override for today); draft slots and epoch are kept.
  const other = await context.newPage();
  await other.goto('/');
  await recoveryDialog(other).getByRole('button', { name: 'Not now' }).click();
  await navTo(other, 'Settings');
  await importFile(other, [{ date: today, journal: { notes: 'changed by page B' } }], 'merge');
  expect((await readStore(other, 'records')).find((row) => row.date === today)?.journal?.notes).toBe(
    'changed by page B',
  );
  expect(await activeDraftNotes(other, today)).toBe('WO-06A long-lived draft');

  // Page A was not reloaded: its document marker is intact.
  expect(await page.evaluate(() => (window as unknown as { __wo06aLongLived?: string }).__wo06aLongLived)).toBe(
    'same-document',
  );
  expect(await readEpoch(page)).toBe(await readEpoch(other));

  // Reviewing the stored draft in Page A must read the fresh saved record and
  // show the conflict variant. A stale in-memory record would show the
  // ordinary 'Recover unsaved draft?' prompt instead.
  await startup.getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  const prompt = page.getByRole('dialog', { name: 'Saved record changed' });
  await expect(prompt).toBeVisible();
  await expect(prompt).toContainText(/changed after this draft was started/i);
  await expect(page.getByRole('dialog', { name: 'Recover unsaved draft?' })).toHaveCount(0);

  // Inspection and recovery do not modify the stored DayRecord.
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe(
    'changed by page B',
  );
  await prompt.getByRole('button', { name: 'Restore draft (unsaved)' }).click();
  await expect(page.getByRole('dialog', { name: 'Saved record changed' })).toHaveCount(0);
  await expect(notes(page)).toHaveValue('WO-06A long-lived draft');
  await expect(
    page.getByRole('status').filter({ hasText: 'Recovered unsaved draft — not saved' }).first(),
  ).toBeVisible();
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe(
    'changed by page B',
  );

  // Normal Save conflict/overwrite rules still apply to the restored draft.
  await page.getByRole('button', { name: 'Save record' }).click();
  const conflict = page.getByRole('dialog', { name: 'This day was changed in another window' });
  await expect(conflict).toBeVisible();
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe(
    'changed by page B',
  );
  await conflict.getByRole('button', { name: 'Overwrite with my draft' }).click();
  await expect(conflict).toHaveCount(0);
  await expect
    .poll(async () => (await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes)
    .toBe('WO-06A long-lived draft');
  await waitClearedSlot(page, today);
  // Still the same Page A document throughout.
  expect(await page.evaluate(() => (window as unknown as { __wo06aLongLived?: string }).__wo06aLongLived)).toBe(
    'same-document',
  );
});

test('WO-06A recovery classification shows an honest error and leaves the stored draft untouched if the record cannot be read', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A read failure draft');
  await waitStoredDraft(page, today, 'WO-06A read failure draft');

  await reloadToday(page);
  const startup = recoveryDialog(page);
  await expect(startup).toBeVisible();

  // Fail only reads from the records store so the classification read fails.
  await page.evaluate(() => {
    const proto = IDBObjectStore.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const original = proto.get;
    (window as unknown as { __restoreGet?: () => void }).__restoreGet = () => {
      proto.get = original;
    };
    proto.get = function (this: IDBObjectStore, ...args: unknown[]) {
      if (this.name === 'records') throw new DOMException('Injected get failure', 'UnknownError');
      return original.apply(this, args);
    };
  });

  await startup.getByRole('button', { name: `Review draft for ${longDate(today)}` }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: /saved record for this date could not be read/i }).first()).toBeVisible();
  // No recovery prompt appears and the editor stays disabled.
  await expect(page.getByRole('dialog', { name: 'Recover unsaved draft?' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Saved record changed' })).toHaveCount(0);
  await expect(notes(page)).toBeDisabled();
  // The stored draft and the saved record are untouched.
  expect(await activeDraftNotes(page, today)).toBe('WO-06A read failure draft');
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe(
    'saved baseline',
  );
  await page.evaluate(() => (window as unknown as { __restoreGet?: () => void }).__restoreGet?.());
});

async function recordReadCount(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __gekkabijinTestRecordReadComplete?: number }).__gekkabijinTestRecordReadComplete ?? 0,
  );
}

async function putStoredRecordNote(page: Page, date: string, note: string) {
  await page.evaluate(
    async ({ date, note }) => {
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('records', 'readwrite');
          tx.objectStore('records').put({ date, journal: { notes: note } });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    },
    { date, note },
  );
}

test('WO-06A.1 saved-record review shows a read error, keeps the conflict and draft intact, and succeeds later', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A.1 local draft text');
  await waitStoredDraft(page, today, 'WO-06A.1 local draft text');

  // Change the stored record after the draft started so Save reaches the
  // saved-record conflict dialog.
  await putStoredRecordNote(page, today, 'changed in another window');
  await page.getByRole('button', { name: 'Save record' }).click();
  const conflict = page.getByRole('dialog', { name: 'This day was changed in another window' });
  await expect(conflict).toBeVisible();

  // Fail the authoritative record read for the Review saved record action only.
  await page.evaluate(() => {
    const proto = IDBObjectStore.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const original = proto.get;
    (window as unknown as { __restoreGet?: () => void }).__restoreGet = () => {
      proto.get = original;
    };
    proto.get = function (this: IDBObjectStore, ...args: unknown[]) {
      if (this.name === 'records') throw new DOMException('Injected get failure', 'UnknownError');
      return original.apply(this, args);
    };
  });
  await conflict.getByRole('button', { name: 'Review saved record' }).click();
  // Explicit read-error state inside the still-open conflict dialog.
  await expect(conflict).toBeVisible();
  await expect(conflict.getByRole('alert')).toContainText(/saved record for this date could not be read/i);
  await expect(conflict).toContainText(/changed after you started editing/i);
  // The draft is unchanged and unsaved; no stale cached record resolved the conflict.
  await expect(notes(page)).toHaveValue('WO-06A.1 local draft text');
  expect(await activeDraftNotes(page, today)).toBe('WO-06A.1 local draft text');
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe(
    'changed in another window',
  );
  expect((await readStore(page, 'drafts')).find((row) => row.date === today)?.state).toBe('active');

  // Restore the read; a later review works normally and keeps the draft.
  await page.evaluate(() => (window as unknown as { __restoreGet?: () => void }).__restoreGet?.());
  await conflict.getByRole('button', { name: 'Review saved record' }).click();
  await expect(conflict).toHaveCount(0);
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Showing the saved record as it now is. Your draft is still here.' })
      .first(),
  ).toBeVisible();
  await expect(notes(page)).toHaveValue('WO-06A.1 local draft text');
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe(
    'changed in another window',
  );
  expect(await activeDraftNotes(page, today)).toBe('WO-06A.1 local draft text');
});

test('WO-06A.1 pending recovery completion after date change does not mutate the new date', async ({ page }) => {
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  await seedJournal(page, [
    { date: today, journal: { notes: 'A saved base' } },
    { date: yesterday, journal: { notes: 'B saved base' } },
  ]);
  await openLog(page);
  await notes(page).fill('A deferred recovery draft');
  await waitStoredDraft(page, today, 'A deferred recovery draft');

  // Reload on #log: dismiss the startup list, then choose Not now in the
  // per-date prompt so the date is read-only in the deferred state.
  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: 'Not now' }).click();
  const prompt = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('button', { name: 'Review draft' })).toBeVisible();
  await expect(notes(page)).toBeDisabled();

  const readsBefore = await recordReadCount(page);
  await holdBarrier(page, '__gekkabijinTestRecordReadBarrier');
  await page.getByRole('button', { name: 'Review draft' }).click();
  await waitBarrierHeld(page, '__gekkabijinTestRecordReadBarrier');

  // Navigate to date B while A's recovery review is pending at the boundary.
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(notes(page)).toHaveValue('B saved base');
  await expect(notes(page)).toBeEnabled();

  // Release the held read and wait deterministically for the read completion
  // marker; the stale handler continuation runs in the same microtask batch.
  await releaseBarrier(page, '__gekkabijinTestRecordReadBarrier');
  await expect.poll(() => recordReadCount(page), { timeout: 8000 }).toBeGreaterThan(readsBefore);

  // B's UI and recovery state are unchanged by A's stale result.
  await expect(notes(page)).toHaveValue('B saved base');
  await expect(notes(page)).toBeEnabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Review draft' })).toHaveCount(0);
  await expect(page.locator('.log-actions__hint')).toHaveText('You can save a partial record at any time.');
  // Neither date's persisted record or draft changed or was discarded.
  expect(await activeDraftNotes(page, today)).toBe('A deferred recovery draft');
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe('A saved base');
  expect((await readStore(page, 'records')).find((row) => row.date === yesterday)?.journal?.notes).toBe(
    'B saved base',
  );

  // B remains usable: edit, autosave and Save work on B only; no session for A
  // is installed into B's active editor.
  await notes(page).fill('B edited after stale release');
  await waitStoredDraft(page, yesterday, 'B edited after stale release');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect
    .poll(async () => (await readStore(page, 'records')).find((row) => row.date === yesterday)?.journal?.notes)
    .toBe('B edited after stale release');
  await waitClearedSlot(page, yesterday);
  expect(await activeDraftNotes(page, today)).toBe('A deferred recovery draft');
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe('A saved base');
});

test('WO-06A.1 pending recovery completion after leaving the Log does not change stored data', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A.1 unmount recovery draft');
  await waitStoredDraft(page, today, 'WO-06A.1 unmount recovery draft');

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: 'Not now' }).click();
  const prompt = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByRole('button', { name: 'Review draft' })).toBeVisible();

  const draftsBefore = await readStore(page, 'drafts');
  const recordsBefore = await readStore(page, 'records');
  const readsBefore = await recordReadCount(page);
  await holdBarrier(page, '__gekkabijinTestRecordReadBarrier');
  await page.getByRole('button', { name: 'Review draft' }).click();
  await waitBarrierHeld(page, '__gekkabijinTestRecordReadBarrier');

  // Leave the Log (unmount the component instance) while the review is pending.
  await navTo(page, 'Today');
  await releaseBarrier(page, '__gekkabijinTestRecordReadBarrier');
  await expect.poll(() => recordReadCount(page), { timeout: 8000 }).toBeGreaterThan(readsBefore);
  // The obsolete instance's completion changed nothing in storage.
  expect(await readStore(page, 'drafts')).toEqual(draftsBefore);
  expect(await readStore(page, 'records')).toEqual(recordsBefore);

  // Returning to the Log opens the normal recovery prompt with the draft intact.
  await navTo(page, 'Log');
  const recovered = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(recovered).toBeVisible();
  await recovered.getByRole('button', { name: 'Restore draft', exact: true }).click();
  await expect(notes(page)).toHaveValue('WO-06A.1 unmount recovery draft');
  await expect(notes(page)).toBeEnabled();
});

test('WO-06A.1 pending invalid-draft discard after date change does not mutate the new date', async ({ page }) => {
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  await seedJournal(page, [
    { date: today, journal: { notes: 'A saved base' } },
    { date: yesterday, journal: { notes: 'B saved base' } },
  ]);
  await page.evaluate(async (date) => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('gekkabijin');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('drafts', 'readwrite');
        tx.objectStore('drafts').put({ date, formatVersion: 99, garbage: 'WO-06A.1 corrupt row' });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, today);

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: 'Not now' }).click();
  await openLog(page);
  await expect(page.getByRole('alert').filter({ hasText: /unreadable/i }).first()).toBeVisible();

  await holdBarrier(page, '__gekkabijinTestDiscardInvalidBarrier');
  await page.getByRole('button', { name: 'Discard unreadable draft' }).click();
  await waitBarrierHeld(page, '__gekkabijinTestDiscardInvalidBarrier');

  // Navigate to date B while A's invalid-draft discard is pending.
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(notes(page)).toHaveValue('B saved base');
  await expect(notes(page)).toBeEnabled();

  await releaseBarrier(page, '__gekkabijinTestDiscardInvalidBarrier');
  await expect
    .poll(async () => (await readStore(page, 'drafts')).some((row) => row.garbage === 'WO-06A.1 corrupt row'))
    .toBe(false);

  // B's UI and recovery state are unchanged by A's stale discard completion.
  await expect(notes(page)).toHaveValue('B saved base');
  await expect(notes(page)).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('.log-actions__hint')).toHaveText('You can save a partial record at any time.');
  expect(await activeDraftNotes(page, today)).toBeNull();
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe('A saved base');
  expect((await readStore(page, 'records')).find((row) => row.date === yesterday)?.journal?.notes).toBe(
    'B saved base',
  );

  // B remains usable; no session or draft for A is installed into B.
  await notes(page).fill('B edited after invalid discard');
  await waitStoredDraft(page, yesterday, 'B edited after invalid discard');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect
    .poll(async () => (await readStore(page, 'records')).find((row) => row.date === yesterday)?.journal?.notes)
    .toBe('B edited after invalid discard');
  await waitClearedSlot(page, yesterday);
  expect(await activeDraftNotes(page, today)).toBeNull();
  expect((await readStore(page, 'records')).find((row) => row.date === today)?.journal?.notes).toBe('A saved base');
});

// --- WO-06A.2 recovery dismissal and cancellation ----------------------------

async function bumpStoredDraftRevision(page: Page, date: string) {
  await page.evaluate(async (date) => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('gekkabijin');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('drafts', 'readwrite');
        const store = tx.objectStore('drafts');
        const get = store.get(date);
        get.onerror = () => reject(get.error);
        get.onsuccess = () => {
          const row = get.result;
          if (!row || row.state !== 'active') {
            reject(new Error('No active draft row to revise.'));
            return;
          }
          store.put({ ...row, revision: row.revision + 1, ownerToken: 'other-window-owner', ownerSessionId: 'other-window' });
        };
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error('Revision update aborted.'));
      };
    });
  }, date);
}

/** Hold a recovery Restore's adoption conflict, then hold the follow-up review read. */
async function startPendingRecoveryReview(page: Page, date: string, prompt: Locator) {
  await holdBarrier(page, '__gekkabijinTestAdoptBarrier');
  await holdBarrier(page, '__gekkabijinTestRecordReadBarrier');
  await prompt.getByRole('button', { name: 'Restore draft', exact: true }).click();
  await waitBarrierHeld(page, '__gekkabijinTestAdoptBarrier');
  await bumpStoredDraftRevision(page, date);
  await releaseBarrier(page, '__gekkabijinTestAdoptBarrier');
  await waitBarrierHeld(page, '__gekkabijinTestRecordReadBarrier');
}

const DISMISS_ROUTES = ['header', 'escape', 'backdrop'] as const;
type DismissRoute = (typeof DISMISS_ROUTES)[number];

async function dismissViaRoute(page: Page, dialog: Locator, route: DismissRoute) {
  if (route === 'header') {
    await dialog.getByRole('button', { name: 'Close dialog' }).click();
    return;
  }
  if (route === 'escape') {
    await page.keyboard.press('Escape');
    return;
  }
  await page.locator('.dialog-backdrop').click({ position: { x: 5, y: 5 } });
}

test('WO-06A.2 Not now cancels a pending recovery review and keeps the date deferred', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A.2 pending recovery review draft');
  await waitStoredDraft(page, today, 'WO-06A.2 pending recovery review draft');

  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: 'Not now' }).click();
  const prompt = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(prompt).toBeVisible();

  const readsBefore = await recordReadCount(page);
  await startPendingRecoveryReview(page, today, prompt);
  // The prompt stays open with Not now enabled while the follow-up
  // authoritative classification read is pending.
  await expect(prompt).toBeVisible();
  const notNow = prompt.getByRole('button', { name: 'Not now' });
  await expect(notNow).toBeEnabled();
  const draftsBefore = await readStore(page, 'drafts');
  const recordsBefore = await readStore(page, 'records');

  await notNow.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await releaseBarrier(page, '__gekkabijinTestRecordReadBarrier');
  await expect.poll(() => recordReadCount(page), { timeout: 8000 }).toBeGreaterThan(readsBefore);

  // The stale review completion must not reopen the prompt or change state.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('section[aria-labelledby="log-title"]')).toHaveAttribute('data-slot-mode', 'deferred');
  await expect(notes(page)).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Review draft' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.log-actions__hint')).toHaveText('An unsaved draft is waiting for this date.');
  expect(await readStore(page, 'drafts')).toEqual(draftsBefore);
  expect(await readStore(page, 'records')).toEqual(recordsBefore);

  // A later deliberate Review draft works normally.
  await page.getByRole('button', { name: 'Review draft' }).click();
  const reopened = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(reopened).toBeVisible();
  await expect(reopened.getByRole('button', { name: 'Restore draft', exact: true })).toBeVisible();
});

test('WO-06A.2 Keep editing cancels a pending Load latest draft and a newer review is not invalidated', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'WO-06A.2 saved base' } }]);
  await openLog(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await openLog(other);

  // Page A commits a stored draft; Page B's local draft conflicts.
  await notes(page).fill('WO-06A.2 stored by A');
  await waitStoredDraft(page, today, 'WO-06A.2 stored by A');
  await notes(other).fill('WO-06A.2 local B text');
  await expect(other.getByRole('status').filter({ hasText: /changed in another window/ }).first()).toBeVisible({ timeout: 8000 });

  const review = other.getByRole('dialog', { name: 'Draft changed in another window' });
  await other.getByRole('button', { name: 'Review latest draft' }).click();
  await expect(review).toBeVisible();
  await expect(review.getByRole('button', { name: 'Load latest draft' })).toBeVisible();
  const draftsBefore = await readStore(other, 'drafts');
  const recordsBefore = await readStore(other, 'records');
  const readsBefore = await recordReadCount(other);

  // Hold the authoritative record read before adoption begins.
  await holdBarrier(other, '__gekkabijinTestRecordReadBarrier');
  await review.getByRole('button', { name: 'Load latest draft' }).click();
  await waitBarrierHeld(other, '__gekkabijinTestRecordReadBarrier');
  await review.getByRole('button', { name: 'Keep editing here without autosave' }).click();
  await expect(review).toHaveCount(0);

  // Start a newer deliberate review while the old read is still pending.
  await other.getByRole('button', { name: 'Review latest draft' }).click();
  await expect(review).toBeVisible();
  await expect(review.getByRole('button', { name: 'Load latest draft' })).toBeVisible();

  // Release the old read; its stale completion must not close the newer dialog
  // or change the editor, stored draft or record.
  await releaseBarrier(other, '__gekkabijinTestRecordReadBarrier');
  await expect.poll(() => recordReadCount(other), { timeout: 8000 }).toBeGreaterThan(readsBefore);
  await expect(review).toBeVisible();
  await expect(review.getByRole('button', { name: 'Load latest draft' })).toBeVisible();
  await expect(notes(other)).toHaveValue('WO-06A.2 local B text');
  await expect(other.getByRole('status').filter({ hasText: 'Loaded the latest stored draft.' })).toHaveCount(0);
  await expect(other.getByRole('status').filter({ hasText: /changed in another window/ }).first()).toBeVisible();
  expect(await readStore(other, 'drafts')).toEqual(draftsBefore);
  expect(await readStore(other, 'records')).toEqual(recordsBefore);

  // The newer deliberate Load latest draft still completes normally.
  await review.getByRole('button', { name: 'Load latest draft' }).click();
  await expect(review).toHaveCount(0);
  await expect(notes(other)).toHaveValue('WO-06A.2 stored by A');
  await expect(other.locator('.log-actions__hint')).toHaveText('Recovered unsaved draft — not saved');
});

test('WO-06A.2 Cancel cancels a pending saved-record review and keeps the draft intact', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A.2 saved review local draft');
  await waitStoredDraft(page, today, 'WO-06A.2 saved review local draft');
  await putStoredRecordNote(page, today, 'WO-06A.2 changed record');
  await page.getByRole('button', { name: 'Save record' }).click();
  const conflict = page.getByRole('dialog', { name: 'This day was changed in another window' });
  await expect(conflict).toBeVisible();
  const draftsBefore = await readStore(page, 'drafts');
  const recordsBefore = await readStore(page, 'records');
  const readsBefore = await recordReadCount(page);

  await holdBarrier(page, '__gekkabijinTestRecordReadBarrier');
  await conflict.getByRole('button', { name: 'Review saved record' }).click();
  await waitBarrierHeld(page, '__gekkabijinTestRecordReadBarrier');
  await conflict.getByRole('button', { name: 'Cancel' }).click();
  await expect(conflict).toHaveCount(0);
  await releaseBarrier(page, '__gekkabijinTestRecordReadBarrier');
  await expect.poll(() => recordReadCount(page), { timeout: 8000 }).toBeGreaterThan(readsBefore);

  // The cancelled read must not update the baseline, dirty state, status or draft.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(notes(page)).toHaveValue('WO-06A.2 saved review local draft');
  await expect(notes(page)).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: /Showing the saved record as it now is/ })).toHaveCount(0);
  await expect(page.locator('.log-actions__hint')).toHaveText('You can save a partial record at any time.');
  expect(await readStore(page, 'drafts')).toEqual(draftsBefore);
  expect(await readStore(page, 'records')).toEqual(recordsBefore);

  // A subsequent deliberate Review saved record works normally.
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(conflict).toBeVisible();
  await conflict.getByRole('button', { name: 'Review saved record' }).click();
  await expect(conflict).toHaveCount(0);
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Showing the saved record as it now is. Your draft is still here.' })
      .first(),
  ).toBeVisible();
  await expect(notes(page)).toHaveValue('WO-06A.2 saved review local draft');
  expect(await activeDraftNotes(page, today)).toBe('WO-06A.2 saved review local draft');
});

test('WO-06A.2 recovery prompt header close, Escape and backdrop cancel a pending recovery review', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A.2 route recovery draft');
  await waitStoredDraft(page, today, 'WO-06A.2 route recovery draft');
  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: 'Not now' }).click();
  const prompt = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(prompt).toBeVisible();

  for (const route of DISMISS_ROUTES) {
    if (route !== DISMISS_ROUTES[0]) {
      await page.getByRole('button', { name: 'Review draft' }).click();
      await expect(prompt).toBeVisible();
    }
    const readsBefore = await recordReadCount(page);
    await startPendingRecoveryReview(page, today, prompt);
    const draftsBefore = await readStore(page, 'drafts');
    const recordsBefore = await readStore(page, 'records');
    await dismissViaRoute(page, prompt, route);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await releaseBarrier(page, '__gekkabijinTestRecordReadBarrier');
    await expect.poll(() => recordReadCount(page), { timeout: 8000 }).toBeGreaterThan(readsBefore);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('section[aria-labelledby="log-title"]')).toHaveAttribute('data-slot-mode', 'deferred');
    await expect(notes(page)).toBeDisabled();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(await readStore(page, 'drafts')).toEqual(draftsBefore);
    expect(await readStore(page, 'records')).toEqual(recordsBefore);
  }
});

test('WO-06A.2 draft-review header close, Escape and backdrop cancel a pending Load latest draft', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'WO-06A.2 route saved base' } }]);
  await openLog(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await openLog(other);
  await notes(page).fill('WO-06A.2 route stored draft');
  await waitStoredDraft(page, today, 'WO-06A.2 route stored draft');
  await notes(other).fill('WO-06A.2 route local B text');
  await expect(other.getByRole('status').filter({ hasText: /changed in another window/ }).first()).toBeVisible({ timeout: 8000 });
  const review = other.getByRole('dialog', { name: 'Draft changed in another window' });
  const draftsBefore = await readStore(other, 'drafts');
  const recordsBefore = await readStore(other, 'records');

  for (const route of DISMISS_ROUTES) {
    await other.getByRole('button', { name: 'Review latest draft' }).click();
    await expect(review).toBeVisible();
    await expect(review.getByRole('button', { name: 'Load latest draft' })).toBeVisible();
    const readsBefore = await recordReadCount(other);
    await holdBarrier(other, '__gekkabijinTestRecordReadBarrier');
    await review.getByRole('button', { name: 'Load latest draft' }).click();
    await waitBarrierHeld(other, '__gekkabijinTestRecordReadBarrier');
    await dismissViaRoute(other, review, route);
    await expect(review).toHaveCount(0);
    await releaseBarrier(other, '__gekkabijinTestRecordReadBarrier');
    await expect.poll(() => recordReadCount(other), { timeout: 8000 }).toBeGreaterThan(readsBefore);
    await expect(other.getByRole('dialog')).toHaveCount(0);
    await expect(notes(other)).toHaveValue('WO-06A.2 route local B text');
    await expect(other.getByRole('status').filter({ hasText: 'Loaded the latest stored draft.' })).toHaveCount(0);
    expect(await readStore(other, 'drafts')).toEqual(draftsBefore);
    expect(await readStore(other, 'records')).toEqual(recordsBefore);
  }
});

test('WO-06A.2 saved-record conflict header close, Escape and backdrop cancel a pending Review saved record', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved base' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A.2 route saved review draft');
  await waitStoredDraft(page, today, 'WO-06A.2 route saved review draft');
  await putStoredRecordNote(page, today, 'WO-06A.2 route changed record');
  const conflict = page.getByRole('dialog', { name: 'This day was changed in another window' });
  const draftsBefore = await readStore(page, 'drafts');
  const recordsBefore = await readStore(page, 'records');

  for (const route of DISMISS_ROUTES) {
    await page.getByRole('button', { name: 'Save record' }).click();
    await expect(conflict).toBeVisible();
    const readsBefore = await recordReadCount(page);
    await holdBarrier(page, '__gekkabijinTestRecordReadBarrier');
    await conflict.getByRole('button', { name: 'Review saved record' }).click();
    await waitBarrierHeld(page, '__gekkabijinTestRecordReadBarrier');
    await dismissViaRoute(page, conflict, route);
    await expect(conflict).toHaveCount(0);
    await releaseBarrier(page, '__gekkabijinTestRecordReadBarrier');
    await expect.poll(() => recordReadCount(page), { timeout: 8000 }).toBeGreaterThan(readsBefore);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(notes(page)).toHaveValue('WO-06A.2 route saved review draft');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: /Showing the saved record as it now is/ })).toHaveCount(0);
    await expect(page.locator('.log-actions__hint')).toHaveText('You can save a partial record at any time.');
    expect(await readStore(page, 'drafts')).toEqual(draftsBefore);
    expect(await readStore(page, 'records')).toEqual(recordsBefore);
  }

  // A later deliberate Review saved record still works.
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(conflict).toBeVisible();
  await conflict.getByRole('button', { name: 'Review saved record' }).click();
  await expect(conflict).toHaveCount(0);
  await expect(
    page
      .getByRole('status')
      .filter({ hasText: 'Showing the saved record as it now is. Your draft is still here.' })
      .first(),
  ).toBeVisible();
});

test('WO-06A.2 protected Restore keeps every dismissal route closed until the mutation finishes', async ({ page }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'saved baseline' } }]);
  await openLog(page);
  await notes(page).fill('WO-06A.2 busy restore draft');
  await waitStoredDraft(page, today, 'WO-06A.2 busy restore draft');
  await reloadToday(page);
  await recoveryDialog(page).getByRole('button', { name: 'Not now' }).click();
  const prompt = page.getByRole('dialog', { name: 'Recover unsaved draft?' });
  await expect(prompt).toBeVisible();

  await holdBarrier(page, '__gekkabijinTestAdoptBarrier');
  await prompt.getByRole('button', { name: 'Restore draft', exact: true }).click();
  await waitBarrierHeld(page, '__gekkabijinTestAdoptBarrier');
  await expect(prompt.getByRole('button', { name: 'Not now' })).toBeDisabled();
  await expect(prompt.getByRole('button', { name: 'Close dialog' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.locator('.dialog-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(prompt).toBeVisible();

  await releaseBarrier(page, '__gekkabijinTestAdoptBarrier');
  await expect(prompt).toHaveCount(0);
  await expect(notes(page)).toHaveValue('WO-06A.2 busy restore draft');
  await expect(notes(page)).toBeEnabled();
});

test('WO-06A.2 Keep editing during an adoption in progress does not install the result and keeps the stored draft recoverable', async ({ page, context }) => {
  const today = daysAgo(0);
  await seedJournal(page, [{ date: today, journal: { notes: 'WO-06A.2 adopt saved base' } }]);
  await openLog(page);
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await openLog(other);
  await notes(page).fill('WO-06A.2 adopt stored draft');
  await waitStoredDraft(page, today, 'WO-06A.2 adopt stored draft');
  await notes(other).fill('WO-06A.2 adopt local B text');
  await expect(other.getByRole('status').filter({ hasText: /changed in another window/ }).first()).toBeVisible({ timeout: 8000 });

  const review = other.getByRole('dialog', { name: 'Draft changed in another window' });
  await other.getByRole('button', { name: 'Review latest draft' }).click();
  await expect(review).toBeVisible();
  await expect(review.getByRole('button', { name: 'Load latest draft' })).toBeVisible();
  const draftsBefore = await readStore(other, 'drafts');
  const recordsBefore = await readStore(other, 'records');
  const beforeRow = draftsBefore.find((row) => row.date === today && row.state === 'active');
  expect(beforeRow).toBeTruthy();
  const beforeRevision = Number(beforeRow?.revision);

  // Hold adoption after the authoritative read and before the adoption call.
  await holdBarrier(other, '__gekkabijinTestAdoptBarrier');
  await review.getByRole('button', { name: 'Load latest draft' }).click();
  await waitBarrierHeld(other, '__gekkabijinTestAdoptBarrier');
  await review.getByRole('button', { name: 'Keep editing here without autosave' }).click();
  await expect(review).toHaveCount(0);

  // Release the adoption call. The transaction may commit, but its returned
  // result must not be installed into the editor or a session.
  await releaseBarrier(other, '__gekkabijinTestAdoptBarrier');
  await expect
    .poll(
      async () =>
        Number((await readStore(other, 'drafts')).find((row) => row.date === today && row.state === 'active')?.revision ?? -1),
      { timeout: 8000 },
    )
    .toBeGreaterThan(beforeRevision);

  await expect(other.getByRole('dialog')).toHaveCount(0);
  await expect(notes(other)).toHaveValue('WO-06A.2 adopt local B text');
  await expect(other.locator('.log-actions__hint')).toHaveText('You can save a partial record at any time.');
  await expect(other.getByRole('status').filter({ hasText: 'Loaded the latest stored draft.' })).toHaveCount(0);
  expect(await readStore(other, 'records')).toEqual(recordsBefore);
  const afterRow = (await readStore(other, 'drafts')).find((row) => row.date === today);
  // The committed adoption keeps the draft content and base recoverable; only
  // the fence revision and owner token advanced.
  expect(afterRow?.state).toBe('active');
  expect(afterRow?.draft?.notes).toBe('WO-06A.2 adopt stored draft');
  expect(afterRow?.base).toEqual(beforeRow?.base);
  expect(Number(afterRow?.revision)).toBe(beforeRevision + 1);
  expect(afterRow?.ownerToken).not.toBe(beforeRow?.ownerToken);

  // The stored draft is recoverable through the normal Review latest draft path.
  await other.getByRole('button', { name: 'Review latest draft' }).click();
  await expect(review).toBeVisible();
  await expect(review.getByRole('button', { name: 'Load latest draft' })).toBeVisible();
  await review.getByRole('button', { name: 'Load latest draft' }).click();
  await expect(review).toHaveCount(0);
  await expect(notes(other)).toHaveValue('WO-06A.2 adopt stored draft');
  await expect(other.locator('.log-actions__hint')).toHaveText('Recovered unsaved draft — not saved');
});
