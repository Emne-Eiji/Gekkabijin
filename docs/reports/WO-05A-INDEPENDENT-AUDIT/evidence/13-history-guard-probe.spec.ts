import { expect, test, type Page } from '@playwright/test';

// Independent audit probe (WO-05A AUD-02): browser-history guard coverage.
// Disposable file — created by the independent auditor, deleted after the run.
// The committed suite has no test that exercises browser Back/Forward while a
// Log draft is dirty; this probe verifies the implemented onPop guard directly.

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

test('browser Back with a dirty Log draft restores #log, opens the confirmation and keeps the draft', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await notes(page).fill('unsaved browser history draft');

  await page.goBack();
  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/unsaved draft/i);
  // URL restored to #log, editor still mounted, draft intact.
  expect(page.url()).toMatch(/#log$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser history draft');

  // A second Back while the dialog is pending must not replace the intent or drop the draft.
  await page.goBack();
  await expect(dialog).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser history draft');
  expect(page.url()).toMatch(/#log$/);

  // Keep editing cancels; still on Log, still dirty.
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('unsaved browser history draft');
  expect(page.url()).toMatch(/#log$/);

  // Back again re-asks (no stale pending transition), Discard performs the requested section once.
  await page.goBack();
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  expect(page.url()).toMatch(/#today$/);
});

test('browser Forward with a dirty Log draft is guarded the same way', async ({ page }) => {
  await page.goto('/');
  await navTo(page, 'Log');
  await notes(page).fill('forward guard draft');
  // Leave to Today via Discard so a forward entry exists after #log.
  await clickNav(page, 'Today');
  await expect(draftDialog(page)).toBeVisible();
  await draftDialog(page).getByRole('button', { name: 'Discard draft and continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();

  // Back to the clean Log entry, dirty it, then Forward away from it.
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await notes(page).fill('draft before forward');
  await page.goForward();

  const dialog = draftDialog(page);
  await expect(dialog).toBeVisible();
  expect(page.url()).toMatch(/#log$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
  await expect(notes(page)).toHaveValue('draft before forward');
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(draftDialog(page)).toHaveCount(0);
  await expect(notes(page)).toHaveValue('draft before forward');
  expect(page.url()).toMatch(/#log$/);
});
