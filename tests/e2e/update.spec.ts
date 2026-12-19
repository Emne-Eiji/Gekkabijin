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
      if (pathname === '/sw.js') {
        let source = data.toString('utf8');
        if (mutation === 'valid') source += '\n// update test: new build\n';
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

    await page.getByRole('button', { name: 'Update now' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return !registration?.waiting;
        }),
      )
      .toBe(true);
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  }
});
