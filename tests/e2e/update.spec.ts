import { expect, test } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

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

type Mutation = 'none' | 'valid' | 'broken';

async function startStaticServer(): Promise<{ server: Server; url: string; setMutation: (mutation: Mutation) => void }> {
  let mutation: Mutation = 'none';
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');
      let pathname = url.pathname === '/' ? '/index.html' : url.pathname;
      const file = normalize(join(DIST, pathname));
      if (!file.startsWith(DIST + sep) && file !== join(DIST, 'index.html')) {
        response.statusCode = 403;
        response.end('Forbidden');
        return;
      }
      let data = await readFile(file);
      if (pathname === '/index.html' && mutation === 'valid') {
        const updated = data
          .toString('utf8')
          .replace('</head>', '<meta name="gekkabijin-test-update" content="applied"></head>');
        data = Buffer.from(updated);
        response.setHeader('Cache-Control', 'no-store');
      }
      if (pathname === '/sw.js') {
        let source = data.toString('utf8');
        if (mutation === 'valid') {
          source = source.replace(
            /const BUILD_VERSION = "[^"]+";/,
            'const BUILD_VERSION = "wo03a-test-update";',
          );
        }
        if (mutation === 'broken') source = 'throw new Error("broken update");\n';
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
    setMutation: (next) => {
      mutation = next;
    },
  };
}

// WO-05B (LR-02): WebKit exposes the initial service worker as waiting and as
// controller before it activates, when no active worker exists yet. The first
// install must never be presented as an available update.
test('first service-worker install does not show the update banner', async ({ page }) => {
  const app = await startStaticServer();
  try {
    await page.goto(`${app.url}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 })
      .toBe(true);
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return registration?.active?.state ?? null;
        }),
      )
      .toBe('activated');

    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    await expect(page.getByText('A new version of Gekkabijin is ready.')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Update now' })).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return Boolean(registration?.waiting);
        }),
      )
      .toBe(false);
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  }
});

test('service-worker update waits for user choice and a failed update keeps the old worker', async ({ page, context }) => {
  const app = await startStaticServer();
  try {
    await page.goto(`${app.url}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 })
      .toBe(true);

    // A broken update must not replace or activate the working worker.
    app.setMutation('broken');
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update().catch(() => undefined);
    });
    await page.waitForTimeout(1200);
    await expect(page.getByText('A new version of Gekkabijin is ready.')).toHaveCount(0);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    await context.setOffline(false);

    // A valid update installs and waits; nothing reloads until the user chooses.
    app.setMutation('valid');
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    await expect(page.getByText('A new version of Gekkabijin is ready.')).toBeVisible({ timeout: 15_000 });
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return Boolean(registration?.waiting);
        }),
      )
      .toBe(true);
    // The waiting worker has installed the updated build in its own cache,
    // but nothing has reloaded yet and the page still shows the old shell.
    await expect
      .poll(() => page.evaluate(async () => (await caches.keys()).includes('gekkabijin-shell-wo03a-test-update')))
      .toBe(true);
    await expect(page.locator('meta[name="gekkabijin-test-update"]')).toHaveCount(0);
    await expect(page.locator('h1')).toContainText('Today');

    const reloaded = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Update now' }).click();
    await reloaded;
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    // The reloaded page is the updated app shell from the new worker cache.
    await expect(page.locator('meta[name="gekkabijin-test-update"]')).toHaveAttribute('content', 'applied');
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          const keys = await caches.keys();
          return {
            waiting: Boolean(registration?.waiting),
            controlled: Boolean(navigator.serviceWorker.controller),
            shellCaches: keys.filter((key) => key.startsWith('gekkabijin-shell-')),
          };
        }),
      )
      .toEqual({ waiting: false, controlled: true, shellCaches: ['gekkabijin-shell-wo03a-test-update'] });
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  }
});
test('update never reloads over an unsaved daily-log draft without an explicit choice', async ({ page }) => {
  const app = await startStaticServer();
  try {
    await page.goto(`${app.url}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 })
      .toBe(true);

    // Start an unsaved draft in the daily log.
    const width = page.viewportSize()?.width ?? 1440;
    const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
    await nav.getByText('Log', { exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
    await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();
    await page.locator('#log-notes').fill('Unsaved draft that must survive until I choose.');

    // A valid update installs and waits.
    app.setMutation('valid');
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    await expect(page.getByText('A new version of Gekkabijin is ready.')).toBeVisible({ timeout: 15_000 });

    // "Update now" must not reload while the draft is dirty.
    await page.getByRole('button', { name: 'Update now' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('unsaved draft');
    await expect(page.locator('#log-notes')).toHaveValue('Unsaved draft that must survive until I choose.');

    // Keep editing: dialog closes, draft stays, no reload happened.
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#log-notes')).toHaveValue('Unsaved draft that must survive until I choose.');

    // Explicit choice to discard the draft and update reloads into the new shell.
    await page.getByRole('button', { name: 'Update now' }).click();
    const reloaded = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Discard draft and update' }).click();
    await reloaded;
    await expect(page.locator('meta[name="gekkabijin-test-update"]')).toHaveAttribute('content', 'applied');
    await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
    await expect(page.locator('#log-notes')).toHaveValue('');
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  }
});

test('update confirmation and the in-app navigation confirmation cannot race or bypass draft protection', async ({
  page,
}) => {
  const app = await startStaticServer();
  try {
    await page.goto(`${app.url}/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 })
      .toBe(true);

    const width = page.viewportSize()?.width ?? 1440;
    const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
    await nav.getByText('Log', { exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
    await page.locator('#log-notes').fill('Unsaved draft across update and navigation guards.');
    await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();

    app.setMutation('valid');
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    await expect(page.getByText('A new version of Gekkabijin is ready.')).toBeVisible({ timeout: 15_000 });

    // The update dialog opens first, inerting the page. Escape keeps the draft.
    await page.getByRole('button', { name: 'Update now' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('Update Gekkabijin now?');
    await expect(page.locator('#root')).toHaveJSProperty('inert', true);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#log-notes')).toHaveValue('Unsaved draft across update and navigation guards.');
    await expect(page.locator('#root')).toHaveJSProperty('inert', false);

    // With the update banner still present, navigation shows only the navigation confirmation.
    await nav.getByText('Today', { exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText(/unsaved draft/i);
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(page.locator('#root')).toHaveJSProperty('inert', true);
    await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#log-notes')).toHaveValue('Unsaved draft across update and navigation guards.');

    // Discarding for navigation proceeds to Today; the update banner remains available.
    await nav.getByText('Today', { exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Discard draft and continue' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // No draft remains, so Update now reloads directly without another dialog.
    const reloaded = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Update now' }).click();
    await reloaded;
    await expect(page.locator('meta[name="gekkabijin-test-update"]')).toHaveAttribute('content', 'applied');
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  }
});
