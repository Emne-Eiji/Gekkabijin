import { expect, test, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

// WO-05 (G-02, G-01, G-07): serve the production build with the shipped
// `_headers` file applied and verify that the restrictive CSP and security
// headers are compatible with the application and the service worker, and
// that the build makes no external requests and stores no personal data in
// URLs or Cache Storage. Runs against `dist/`, built by the Playwright
// webServer configuration.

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

type HeaderMap = Map<string, string>;

async function loadHeaders(): Promise<Array<{ path: string; headers: HeaderMap }>> {
  const source = await readFile(join(DIST, '_headers'), 'utf8');
  const rules: Array<{ path: string; headers: HeaderMap }> = [];
  let current: HeaderMap | null = null;
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    if (!raw.startsWith(' ') && !raw.startsWith('\t')) {
      current = new Map();
      rules.push({ path: line, headers: current });
      continue;
    }
    if (!current) continue;
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    current.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
  }
  return rules;
}

async function startHeaderServer(): Promise<{ server: Server; url: string }> {
  const rules = await loadHeaders();
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1');
      const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
      const file = normalize(join(DIST, pathname));
      if (!file.startsWith(DIST + sep)) {
        response.statusCode = 403;
        response.end('Forbidden');
        return;
      }
      let data: Buffer;
      try {
        data = await readFile(file);
      } catch {
        // Single-page navigation fallback (section identity is in the hash).
        if (pathname === '/index.html' || url.pathname === '/') {
          response.statusCode = 404;
          response.end('Not found');
          return;
        }
        data = await readFile(join(DIST, 'index.html'));
      }
      for (const rule of rules) {
        if (rule.path === '/*' || rule.path === url.pathname) {
          for (const [name, value] of rule.headers) response.setHeader(name, value);
        }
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
  return { server, url: `http://127.0.0.1:${port}` };
}

async function navTo(page: Page, label: 'Today' | 'Calendar' | 'Log' | 'Insights' | 'Settings') {
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav.getByText(label, { exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
}

test('production build works under the shipped CSP and security headers with no external requests', async ({ page, context }) => {
  const app = await startHeaderServer();
  try {
    const external: string[] = [];
    const consoleErrors: string[] = [];
    const cspViolations: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if ((url.protocol === 'http:' || url.protocol === 'https:') && url.origin !== app.url) {
        external.push(request.url());
      }
    });
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    await page.addInitScript(() => {
      const target = window as unknown as { __cspViolations?: string[] };
      target.__cspViolations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        target.__cspViolations?.push(
          `${event.violatedDirective} ${event.blockedURI} ${event.sourceFile}:${event.lineNumber}`,
        );
      });
    });

    const response = await page.goto(`${app.url}/`);
    expect(response).not.toBeNull();
    const headers = response!.headers();
    const csp = headers['content-security-policy'] ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/unsafe-eval|unsafe-inline|\*/);
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('no-referrer');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['permissions-policy']).toContain('camera=()');
    expect(headers['strict-transport-security']).toContain('max-age=');

    const swResponse = await page.request.get(`${app.url}/sw.js`);
    expect(swResponse.headers()['content-security-policy']).toContain("default-src 'self'");
    expect(swResponse.headers()['cache-control']).toBe('no-cache');

    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    await expect(page.getByText('Welcome to Gekkabijin')).toBeVisible();
    await page.getByRole('button', { name: 'I understand — continue to my journal' }).click();

    // Exercise every primary section under the CSP.
    for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings'] as const) {
      await navTo(page, section);
    }

    // Save a record and a preference through the CSP-protected build.
    await page.getByText('Dark', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await navTo(page, 'Log');
    await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();
    await page.locator('#log-notes').fill('CSP verification note.');
    await page.getByRole('button', { name: 'Save record' }).click();
    await expect(page.getByText('Saved on this device.').first()).toBeVisible();

    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 })
      .toBe(true);

    // Reload and go offline: the app-shell cache must honour the CSP.
    await page.reload();
    await expect(page.locator('#log-notes')).toHaveValue('CSP verification note.');
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Log' })).toBeVisible();
    await expect(page.locator('#log-notes')).toHaveValue('CSP verification note.');
    await navTo(page, 'Calendar');
    await context.setOffline(false);

    // Cache Storage: same-origin application shell only, no personal data.
    const cached = await page.evaluate(async () => {
      const names = await caches.keys();
      const urls: string[] = [];
      for (const name of names) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) urls.push(request.url);
      }
      return { names, urls };
    });
    expect(cached.names.length).toBeGreaterThan(0);
    for (const url of cached.urls) {
      expect(url.startsWith(app.url)).toBe(true);
      expect(url).not.toMatch(/202\d-\d{2}-\d{2}|notes|CSP%20verification|_headers/i);
    }
    // URLs carry the section only.
    expect(page.url()).not.toMatch(/202\d-\d{2}-\d{2}|CSP/);

    const violations = await page.evaluate(
      () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [],
    );
    expect(violations).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(external).toEqual([]);
  } finally {
    await new Promise<void>((resolve) => app.server.close(() => resolve()));
  }
});
