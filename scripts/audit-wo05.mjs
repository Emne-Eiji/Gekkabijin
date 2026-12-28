// WO-05 Stage G audit evidence (G-01, G-04, G-05, G-07, G-08).
//
// Runs against the production build in `dist/` (run `npm run build` first).
// A local static server serves `dist/` with the shipped `_headers` file
// applied, so the CSP and security headers are active during the audit.
// All records below are fictional verification fixtures in a throwaway
// browser profile; they are never product sample data.
//
// Usage:
//   npm run build
//   node scripts/audit-wo05.mjs
//
// Evidence is written under `.tmp/wo05-evidence/` (ignored by Git):
//   request-inventory.json, console-errors.json, a11y.json,
//   responsive.json, cache-inventory.json, bundle.json, screenshots/

import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';

const DIST = join(process.cwd(), 'dist');
const OUT = join(process.cwd(), '.tmp', 'wo05-evidence');
const SHOTS = join(OUT, 'screenshots');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });

const MIME = {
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

const RECORDS = [
  { date: '2026-09-03', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-09-04', bleeding: { classification: 'menstrual', flow: 'light' } },
  { date: '2026-09-05', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-10-01', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-10-02', bleeding: { classification: 'menstrual', flow: 'medium' } },
  { date: '2026-10-03', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-10-29', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-10-30', bleeding: { classification: 'menstrual', flow: 'light' } },
  { date: '2026-10-31', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-11-26', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-11-27', bleeding: { classification: 'menstrual', flow: 'light' } },
  { date: '2026-11-28', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-12-01', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  { date: '2026-12-02', bleeding: { classification: 'menstrual', flow: 'light' } },
  { date: '2026-12-03', bleeding: { classification: 'menstrual', flow: 'light' }, menstrualEnd: true },
  { date: '2026-12-05', bleeding: { classification: 'unclassified', flow: 'spotting' } },
  { date: '2026-12-06', bleeding: { classification: 'non-menstrual', flow: 'spotting' } },
  { date: '2026-12-10', bleeding: { classification: 'menstrual', flow: 'spotting' } },
  { date: '2026-12-16', bleeding: { classification: 'menstrual', flow: 'medium' }, menstrualStart: true },
  {
    date: '2026-12-19',
    journal: {
      moods: ['calm', 'tired'],
      energy: 'steady',
      pain: 1,
      symptoms: ['bloating', 'fatigue'],
      customSymptoms: ['mild dizziness'],
      notes: 'quiet evening walk with lowercase words',
    },
  },
  {
    date: '2026-12-22',
    bleeding: { classification: 'menstrual', flow: 'medium' },
    menstrualStart: true,
    journal: { moods: ['calm'], notes: 'Fixture note for today.' },
  },
];

const PREFERENCES = {
  theme: 'light',
  showEstimates: true,
  onboardingAcknowledged: true,
  answers: {},
  presentations: {},
  reminderDismissals: [],
};

const FIXED_TIME = new Date(2026, 11, 22, 12, 0, 0);

function loadHeaderRules() {
  const source = readFileSync(join(DIST, '_headers'), 'utf8');
  const rules = [];
  let current = null;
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

async function startServer() {
  const rules = loadHeaderRules();
  const state = { mutation: 'none' };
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
      let data;
      try {
        data = readFileSync(file);
      } catch {
        data = readFileSync(join(DIST, 'index.html'));
      }
      if (pathname === '/index.html' && state.mutation === 'valid') {
        data = Buffer.from(
          data
            .toString('utf8')
            .replace('</head>', '<meta name="gekkabijin-audit-update" content="applied"></head>'),
        );
        response.setHeader('Cache-Control', 'no-store');
      }
      if (pathname === '/sw.js' && state.mutation === 'valid') {
        data = Buffer.from(
          data
            .toString('utf8')
            .replace(/const BUILD_VERSION = "[^"]+";/, 'const BUILD_VERSION = "wo05-audit-update";'),
        );
        response.setHeader('Cache-Control', 'no-store');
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
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address && address.port ? address.port : 0;
  return { server, url: `http://127.0.0.1:${port}`, state };
}

async function newContext(browser, { width = 1440, height = 900, theme = 'light', mobile = false, noStorage = false } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: mobile,
  });
  if (noStorage) {
    await context.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
    });
  }
  const page = await context.newPage();
  try {
    await page.clock.install({ time: FIXED_TIME });
  } catch {
    // Older Playwright: the system clock is used instead.
  }
  return { context, page };
}

async function seed(page, baseUrl, { records = RECORDS, preferences = PREFERENCES } = {}) {
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.evaluate(
    async ({ records: seedRecords, preferences: seedPreferences }) => {
      await new Promise((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction(['records', 'preferences'], 'readwrite');
          const store = tx.objectStore('records');
          for (const record of seedRecords) store.put(record);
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
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
}

async function navTo(page, label) {
  const width = page.viewportSize()?.width ?? 1440;
  const nav = width < 900 ? page.locator('.mobile-nav') : page.locator('.sidebar__nav');
  await nav.getByText(label, { exact: true }).click();
  await page.getByRole('heading', { level: 1, name: label }).waitFor();
  await page.waitForTimeout(120);
}

// Select the seeded 19 December date so the date-detail panel renders
// user-entered notes and a custom symptom name (WO-05A, AUD-01/AUD-04).
async function openDateDetail(page) {
  await navTo(page, 'Calendar');
  await page.getByRole('button', { name: /December 19, 2026/ }).click();
  await page.locator('.date-detail__title').filter({ hasText: '19' }).waitFor();
  await page.waitForTimeout(120);
}

// WO-06 draft durability audit helpers (fixed clock date = 2026-12-22).
const AUDIT_LOG_DATE = '2026-12-22';

async function readDraftRows(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('drafts')) {
            db.close();
            resolve([]);
            return;
          }
          const tx = db.transaction('drafts', 'readonly');
          const get = tx.objectStore('drafts').getAll();
          get.onsuccess = () => {
            resolve(get.result);
            db.close();
          };
          get.onerror = () => reject(get.error);
        };
      }),
  );
}

async function waitForActiveDraft(page, date) {
  for (let i = 0; i < 100; i += 1) {
    const rows = await readDraftRows(page);
    const row = rows.find((item) => item.date === date && item.state === 'active');
    if (row) return row;
    await page.waitForTimeout(50);
  }
  throw new Error(`No active draft stored for ${date}`);
}

async function putRecordRaw(page, date, notes) {
  await page.evaluate(
    async ({ date: recordDate, notes: recordNotes }) => {
      await new Promise((resolve, reject) => {
        const request = indexedDB.open('gekkabijin');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('records', 'readwrite');
          tx.objectStore('records').put({ date: recordDate, journal: { notes: recordNotes } });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    },
    { date, notes },
  );
}

async function bumpDraftOwnerRaw(page, date) {
  await page.evaluate(async (draftDate) => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.open('gekkabijin');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('drafts', 'readwrite');
        const store = tx.objectStore('drafts');
        const get = store.get(draftDate);
        get.onsuccess = () => {
          const row = get.result;
          store.put({
            ...row,
            revision: row.revision + 1,
            ownerToken: 'other-window-token',
            ownerSessionId: 'other-window-session',
            updatedAt: new Date().toISOString(),
          });
        };
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });
  }, date);
}

async function axe(page, state, results) {
  try {
    const { violations } = await new AxeBuilder({ page }).analyze();
    results.push({
      state,
      viewport: page.viewportSize(),
      violations: violations.map((v) => ({
        id: v.id,
        impact: v.impact ?? null,
        help: v.help,
        nodes: v.nodes.length,
        targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')),
      })),
    });
    console.log(`axe ${state}: ${violations.length} violation types`);
  } catch (error) {
    results.push({ state, error: String(error) });
    console.log(`axe ${state}: ERROR ${String(error)}`);
  }
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const bundle = (() => {
  const files = walk(DIST).map((full) => {
    const data = readFileSync(full);
    return {
      file: full.slice(DIST.length + 1).split(sep).join('/'),
      bytes: data.length,
      gzipBytes: gzipSync(data).length,
    };
  });
  const sum = (list) => list.reduce((total, item) => total + item.bytes, 0);
  const sumGzip = (list) => list.reduce((total, item) => total + item.gzipBytes, 0);
  const js = files.filter((f) => f.file.endsWith('.js'));
  const css = files.filter((f) => f.file.endsWith('.css'));
  const fonts = files.filter((f) => /\.woff2?$/.test(f.file));
  const swSource = readFileSync(join(DIST, 'sw.js'), 'utf8');
  const precache = JSON.parse(swSource.match(/const BUILD_ASSETS = (\[[^\]]*\]);/)?.[1] ?? '[]');
  return {
    totalBytes: sum(files),
    totalGzipBytes: sumGzip(files),
    js: { files: js, bytes: sum(js), gzipBytes: sumGzip(js) },
    css: { files: css, bytes: sum(css), gzipBytes: sumGzip(css) },
    fonts: { count: fonts.length, bytes: sum(fonts), gzipBytes: sumGzip(fonts) },
    largest: [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 8),
    sourceMapsInDist: files.filter((f) => f.file.endsWith('.map')).map((f) => f.file),
    serviceWorker: {
      precacheCount: precache.length,
      precacheIncludesHeaders: precache.includes('/_headers'),
      precache,
    },
  };
})();
writeFileSync(join(OUT, 'bundle.json'), JSON.stringify(bundle, null, 2));
console.log(`bundle: ${bundle.totalBytes} bytes total, JS ${bundle.js.bytes} (${bundle.js.gzipBytes} gzip), CSS ${bundle.css.bytes} (${bundle.css.gzipBytes} gzip), fonts ${bundle.fonts.bytes} in ${bundle.fonts.count} files`);

const app = await startServer();
const browser = await chromium.launch();

try {
  // ---------------------------------------------------------------------
  // G-01: request inventory, console errors, URLs and personal-data checks
  // ---------------------------------------------------------------------
  {
    const requests = [];
    const consoleMessages = [];
    const pageErrors = [];
    let step = 'init';
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try {
      await page.clock.install({ time: FIXED_TIME });
    } catch {
      // ignore
    }
    page.on('request', (request) => {
      const url = new URL(request.url());
      requests.push({
        step,
        method: request.method(),
        resourceType: request.resourceType(),
        url: url.href,
        path: url.pathname,
        sameOrigin: url.origin === app.url,
        protocol: url.protocol,
      });
    });
    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        consoleMessages.push({ step, type: message.type(), text: message.text() });
      }
    });
    page.on('pageerror', (error) => pageErrors.push({ step, message: String(error) }));

    step = 'first-launch';
    await page.goto(`${app.url}/`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
    step = 'first-launch-acknowledge';
    await page.getByRole('button', { name: 'I understand — continue to my journal' }).click();
    await page.waitForTimeout(150);

    for (const section of ['Calendar', 'Log', 'Insights', 'Settings', 'Today']) {
      step = `navigate-${section.toLowerCase()}`;
      await navTo(page, section);
    }

    step = 'record-create';
    await navTo(page, 'Log');
    await page.getByRole('switch', { name: 'Bleeding observed on this day' }).click();
    await page.getByText('Menstrual period', { exact: true }).click();
    await page.locator('#log-notes').fill('Audit fixture note for today.');
    await page.getByRole('button', { name: 'Save record' }).click();
    await page.getByText('Saved on this device.').first().waitFor();
    step = 'record-edit';
    await page.locator('#log-notes').fill('Audit fixture note for today, edited.');
    await page.getByRole('button', { name: 'Save record' }).click();
    await page.waitForTimeout(150);

    step = 'calendar-navigation';
    await navTo(page, 'Calendar');
    await page.getByRole('button', { name: 'Next month' }).click();
    await page.getByRole('button', { name: 'Previous month' }).click();
    await page.locator('.calendar-grid__body button.calendar-day').nth(14).click();

    step = 'insights';
    await navTo(page, 'Insights');

    step = 'settings-change';
    await navTo(page, 'Settings');
    await page.getByText('Dark', { exact: true }).click();
    await page.waitForTimeout(120);
    await page.getByText('Light', { exact: true }).click();

    step = 'export';
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export backup file' }).click();
    const download = await downloadPromise;
    await download.path();

    step = 'import-preview';
    await page.locator('#import-file').setInputFiles({
      name: 'audit-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          format: 'gekkabijin-export',
          formatVersion: 1,
          exportedAt: '2026-12-22T00:00:00.000Z',
          recordCount: 1,
          records: [{ date: '2026-12-20', journal: { notes: 'Imported fixture note.' } }],
        }),
      ),
    });
    await page.getByText('Preview: audit-backup.json').waitFor();
    step = 'import-apply';
    await page.getByRole('button', { name: /Apply merge/ }).click();
    await page.getByText(/Merge complete/).waitFor();

    await navTo(page, 'Today');
    step = 'reload';
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();

    // Service worker registration and offline use.
    step = 'service-worker-ready';
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });

    step = 'offline-reload';
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
    step = 'offline-navigate';
    await navTo(page, 'Calendar');
    await navTo(page, 'Settings');
    step = 'online-return';
    await context.setOffline(false);
    await page.reload({ waitUntil: 'networkidle' });

    // Update detection and activation (no dirty draft).
    step = 'update-check';
    app.state.mutation = 'valid';
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    await page.getByText('A new version of Gekkabijin is ready.').waitFor({ timeout: 15000 });
    step = 'update-activate';
    const reloaded = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Update now' }).click();
    await reloaded;
    await page.locator('meta[name="gekkabijin-audit-update"]').waitFor({ state: 'attached' });
    app.state.mutation = 'none';

    step = 'deletion';
    await navTo(page, 'Settings');
    await page.getByRole('button', { name: 'Delete all data' }).click();
    await page.getByRole('button', { name: 'Delete everything permanently' }).click();
    await page.getByText(/Your Gekkabijin journal database has been deleted\./).waitFor();

    const personalDataInUrls = requests.filter((r) => /202\d-\d{2}-\d{2}|Audit%20fixture|Imported%20fixture/i.test(r.url));
    const external = requests.filter((r) => !r.sameOrigin && (r.protocol === 'http:' || r.protocol === 'https:'));
    const summary = {
      totalRequests: requests.length,
      externalRequests: external,
      personalDataInUrls,
      requests,
      consoleMessages,
      pageErrors,
      finalUrl: page.url(),
    };
    writeFileSync(join(OUT, 'request-inventory.json'), JSON.stringify(summary, null, 2));
    writeFileSync(join(OUT, 'console-errors.json'), JSON.stringify({ consoleMessages, pageErrors }, null, 2));
    console.log(`network: ${requests.length} requests, ${external.length} external, ${personalDataInUrls.length} personal-data URLs, ${consoleMessages.length} console warnings/errors, ${pageErrors.length} page errors`);
    await context.close();
  }

  // ---------------------------------------------------------------------
  // G-04: automated accessibility across sections, states, themes
  // ---------------------------------------------------------------------
  const a11y = [];
  {
    // Seeded desktop, light and dark.
    {
      const { context, page } = await newContext(browser, { width: 1440, height: 900 });
      await seed(page, app.url);
      for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings']) {
        await navTo(page, section);
        await axe(page, `desktop-light-${section.toLowerCase()}`, a11y);
        if (section === 'Calendar') {
          await openDateDetail(page);
          await axe(page, 'desktop-light-calendar-date-detail', a11y);
        }
      }
      await page.getByText('Dark', { exact: true }).click();
      await page.waitForTimeout(150);
      for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings']) {
        await navTo(page, section);
        await axe(page, `desktop-dark-${section.toLowerCase()}`, a11y);
        if (section === 'Calendar') {
          await openDateDetail(page);
          await axe(page, 'desktop-dark-calendar-date-detail', a11y);
        }
      }
      // Import preview with rejected records (error state).
      await page.locator('#import-file').setInputFiles({
        name: 'bad.json',
        mimeType: 'application/json',
        buffer: Buffer.from(
          JSON.stringify({
            format: 'gekkabijin-export',
            formatVersion: 1,
            records: [{ date: '2026-02-30', journal: { notes: 'bad date' } }],
          }),
        ),
      });
      await page.getByText('Preview: bad.json').waitFor();
      await axe(page, 'desktop-dark-import-rejected', a11y);
      // Replace confirmation dialog.
      await page.locator('#import-file').setInputFiles({
        name: 'valid.json',
        mimeType: 'application/json',
        buffer: Buffer.from(
          JSON.stringify({
            format: 'gekkabijin-export',
            formatVersion: 1,
            records: [{ date: '2026-12-20', journal: { notes: 'Imported note.' } }],
          }),
        ),
      });
      await page.getByText('Preview: valid.json').waitFor();
      await page.getByText('Replace all records', { exact: true }).click();
      await page.getByRole('button', { name: 'Review permanent replacement…' }).click();
      await page.getByRole('dialog').waitFor();
      await axe(page, 'desktop-dark-replace-dialog', a11y);
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
      // Delete confirmation dialog.
      await page.getByRole('button', { name: 'Delete all data' }).click();
      await page.getByRole('dialog').waitFor();
      await axe(page, 'desktop-dark-delete-dialog', a11y);
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
      await context.close();
    }

    // Mobile 390 light and dark.
    {
      const { context, page } = await newContext(browser, { width: 390, height: 844, mobile: true });
      await seed(page, app.url);
      for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings']) {
        await navTo(page, section);
        await axe(page, `mobile-light-${section.toLowerCase()}`, a11y);
        if (section === 'Calendar') {
          await openDateDetail(page);
          await axe(page, 'mobile-light-calendar-date-detail', a11y);
        }
      }
      await navTo(page, 'Settings');
      await page.getByText('Dark', { exact: true }).click();
      await page.waitForTimeout(150);
      for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings']) {
        await navTo(page, section);
        await axe(page, `mobile-dark-${section.toLowerCase()}`, a11y);
        if (section === 'Calendar') {
          await openDateDetail(page);
          await axe(page, 'mobile-dark-calendar-date-detail', a11y);
        }
      }
      await navTo(page, 'Log');
      await page.locator('#log-notes').fill('Dirty draft for audit.');
      await axe(page, 'mobile-dark-log-dirty', a11y);
      await context.close();
    }

    // Empty database: empty and insufficient-data states.
    {
      const { context, page } = await newContext(browser, { width: 1440, height: 900 });
      await page.goto(`${app.url}/`, { waitUntil: 'networkidle' });
      await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
      await axe(page, 'empty-welcome', a11y);
      await page.getByRole('button', { name: 'I understand — continue to my journal' }).click();
      await page.waitForTimeout(150);
      await axe(page, 'empty-desktop-today', a11y);
      await navTo(page, 'Calendar');
      await axe(page, 'empty-desktop-calendar', a11y);
      await navTo(page, 'Insights');
      await axe(page, 'empty-desktop-insights', a11y);
      await context.close();
    }

    // Storage unavailable error state.
    {
      const { context, page } = await newContext(browser, { width: 1440, height: 900, noStorage: true });
      await page.goto(`${app.url}/`, { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: 'Local storage is not available' }).waitFor();
      await axe(page, 'storage-error', a11y);
      await context.close();
    }

    // Update notification banner and dirty-draft update dialog.
    {
      const { context, page } = await newContext(browser, { width: 1440, height: 900 });
      await seed(page, app.url, { records: [RECORDS[RECORDS.length - 1]], preferences: PREFERENCES });
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
      await navTo(page, 'Log');
      await page.locator('#log-notes').fill('Dirty draft for update dialog audit.');
      app.state.mutation = 'valid';
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        await registration?.update();
      });
      await page.getByText('A new version of Gekkabijin is ready.').waitFor({ timeout: 15000 });
      await axe(page, 'desktop-light-update-banner', a11y);
      await page.getByRole('button', { name: 'Update now' }).click();
      await page.getByRole('dialog').waitFor();
      await axe(page, 'desktop-light-update-dirty-dialog', a11y);
      await page.getByRole('dialog').getByRole('button', { name: 'Keep editing' }).click();
      app.state.mutation = 'none';
      await context.close();
    }

    // WO-06 draft durability states.
    {
      // Recovery dialog, per-date prompt, recovered editor: light and dark.
      const { context, page } = await newContext(browser, { width: 1440, height: 900 });
      await seed(page, app.url, { records: [RECORDS[RECORDS.length - 1]], preferences: PREFERENCES });
      await navTo(page, 'Log');
      await page.locator('#log-notes').fill('Draft for audit recovery dialog.');
      await waitForActiveDraft(page, AUDIT_LOG_DATE);
      await page.reload({ waitUntil: 'networkidle' });
      await page.getByRole('dialog').waitFor();
      await axe(page, 'desktop-light-recovery-dialog', a11y);
      await page.getByRole('dialog').getByRole('button', { name: 'Not now' }).click();
      // Reloading on #log mounts the Log after the startup list closes, so
      // the per-date prompt opens next. Dismiss it before leaving the Log.
      const lightPrompt = page.getByRole('dialog').filter({ hasText: 'Recover unsaved draft?' });
      await lightPrompt.waitFor();
      await lightPrompt.getByRole('button', { name: 'Not now' }).click();
      await navTo(page, 'Settings');
      await page.getByText('Dark', { exact: true }).click();
      await page.waitForTimeout(250);
      await page.reload({ waitUntil: 'networkidle' });
      await page.getByRole('dialog', { name: 'Unsaved drafts found' }).waitFor();
      await axe(page, 'desktop-dark-recovery-dialog', a11y);
      await page.getByRole('dialog').getByRole('button', { name: /Review draft for/ }).click();
      const darkPrompt = page.getByRole('dialog').filter({ hasText: 'Recover unsaved draft?' });
      await darkPrompt.waitFor();
      await axe(page, 'desktop-dark-recovery-prompt', a11y);
      await darkPrompt.getByRole('button', { name: 'Restore draft', exact: true }).click();
      await page.getByRole('status').filter({ hasText: /Recovered unsaved draft/ }).first().waitFor();
      await axe(page, 'desktop-dark-recovered-editor', a11y);
      await context.close();
    }

    {
      // Saved-record conflict prompt and overwrite dialog.
      const { context, page } = await newContext(browser, { width: 1440, height: 900 });
      await seed(page, app.url, { records: [RECORDS[RECORDS.length - 1]], preferences: PREFERENCES });
      await navTo(page, 'Log');
      await page.locator('#log-notes').fill('Draft for audit saved-record conflict.');
      await waitForActiveDraft(page, AUDIT_LOG_DATE);
      await putRecordRaw(page, AUDIT_LOG_DATE, 'Changed record for audit.');
      await page.reload({ waitUntil: 'networkidle' });
      await page.getByRole('dialog').getByRole('button', { name: /Review draft for/ }).click();
      await page.getByRole('dialog').filter({ hasText: 'Saved record changed' }).waitFor();
      await axe(page, 'desktop-light-saved-record-conflict-prompt', a11y);
      await page.getByRole('dialog').getByRole('button', { name: 'Restore draft (unsaved)' }).click();
      await page.getByRole('button', { name: 'Save record' }).click();
      await page.getByRole('dialog').filter({ hasText: 'This day was changed in another window' }).waitFor();
      await axe(page, 'desktop-light-record-conflict-dialog', a11y);
      await context.close();
    }

    {
      // Draft ownership conflict state (another writer bumped the slot).
      const { context, page } = await newContext(browser, { width: 1440, height: 900 });
      await seed(page, app.url, { records: [RECORDS[RECORDS.length - 1]], preferences: PREFERENCES });
      await navTo(page, 'Log');
      await page.locator('#log-notes').fill('Draft for audit draft conflict.');
      await waitForActiveDraft(page, AUDIT_LOG_DATE);
      await bumpDraftOwnerRaw(page, AUDIT_LOG_DATE);
      await page.locator('#log-notes').fill('Draft for audit draft conflict, edited later.');
      await page.getByRole('status').filter({ hasText: /changed in another window/ }).first().waitFor({ timeout: 8000 });
      await axe(page, 'desktop-light-draft-conflict', a11y);
      await context.close();
    }

    {
      // Pending/finalizing busy state, light and dark on desktop.
      for (const theme of ['light', 'dark']) {
        const { context, page } = await newContext(browser, { width: 1440, height: 900 });
        await seed(page, app.url, {
          records: [RECORDS[RECORDS.length - 1]],
          preferences: { ...PREFERENCES, theme },
        });
        await navTo(page, 'Log');
        await page.locator('#log-notes').fill(`Draft for audit finalizing busy state (${theme}).`);
        await page.evaluate(() => {
          const proto = IDBObjectStore.prototype;
          const original = proto.put;
          proto.put = function (...args) {
            if (this.name === 'records') return {};
            return original.apply(this, args);
          };
        });
        await page.getByRole('button', { name: 'Save record' }).click();
        await page.getByRole('status').filter({ hasText: 'Saving…' }).first().waitFor({ timeout: 5000 });
        await axe(page, `desktop-${theme}-log-finalizing-busy`, a11y);
        await context.close();
      }
    }

    {
      // 320 px viewport: startup recovery dialog and finalizing busy state.
      const { context, page } = await newContext(browser, { width: 320, height: 568, mobile: true });
      await seed(page, app.url, { records: [RECORDS[RECORDS.length - 1]], preferences: PREFERENCES });
      await navTo(page, 'Log');
      await page.locator('#log-notes').fill('Draft for audit 320 px recovery dialog.');
      await waitForActiveDraft(page, AUDIT_LOG_DATE);
      await page.reload({ waitUntil: 'networkidle' });
      await page.getByRole('dialog').waitFor();
      await axe(page, 'mobile-320-light-recovery-dialog', a11y);
      const dialogFits = await page.evaluate(() => {
        const el = document.querySelector('[role="dialog"]');
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight;
      });
      if (!dialogFits) throw new Error('Recovery dialog does not fit the 320 px viewport');
      await page.getByRole('dialog').getByRole('button', { name: 'Not now' }).click();
      const smallPrompt = page.getByRole('dialog').filter({ hasText: 'Recover unsaved draft?' });
      await smallPrompt.waitFor();
      await smallPrompt.getByRole('button', { name: 'Restore draft', exact: true }).click();
      await page.locator('#log-notes').fill('Draft for audit 320 px finalizing busy state.');
      await waitForActiveDraft(page, AUDIT_LOG_DATE);
      await page.evaluate(() => {
        const proto = IDBObjectStore.prototype;
        const original = proto.put;
        proto.put = function (...args) {
          if (this.name === 'records') return {};
          return original.apply(this, args);
        };
      });
      await page.getByRole('button', { name: 'Save record' }).click();
      await page.getByRole('status').filter({ hasText: 'Saving…' }).first().waitFor({ timeout: 5000 });
      await axe(page, 'mobile-320-light-log-finalizing-busy', a11y);
      await context.close();
    }
  }
  const serious = a11y.flatMap((entry) =>
    (entry.violations ?? [])
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({ state: entry.state, ...v })),
  );
  const totalViolations = a11y.flatMap((entry) => entry.violations ?? []);
  writeFileSync(
    join(OUT, 'a11y.json'),
    JSON.stringify({ statesAudited: a11y.length, totalViolationTypes: totalViolations.length, seriousOrCritical: serious, results: a11y }, null, 2),
  );
  console.log(`axe: ${a11y.length} states, ${totalViolations.length} violation types total, ${serious.length} serious/critical`);

  // ---------------------------------------------------------------------
  // G-05: responsive audit at nine widths, light and dark, + screenshots
  // ---------------------------------------------------------------------
  const widths = [320, 360, 390, 430, 768, 820, 1024, 1280, 1440];
  const responsive = [];
  for (const width of widths) {
    for (const theme of ['light', 'dark']) {
      const height = width <= 430 ? 844 : 900;
      const { context, page } = await newContext(browser, {
        width,
        height,
        theme,
        mobile: width <= 430,
      });
      try {
        await seed(page, app.url);
        if (theme === 'dark') {
          await navTo(page, 'Settings');
          await page.getByText('Dark', { exact: true }).click();
          await page.waitForTimeout(120);
        }
        for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings']) {
          await navTo(page, section);
          const metrics = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            bodyScrollWidth: document.body.scrollWidth,
          }));
          responsive.push({
            width,
            theme,
            section,
            overflow: metrics.scrollWidth - metrics.innerWidth,
            bodyOverflow: metrics.bodyScrollWidth - metrics.innerWidth,
          });
        }
        // Dialog fits within a 320 px viewport.
        if (width === 320) {
          await navTo(page, 'Settings');
          await page.getByRole('button', { name: 'Delete all data' }).click();
          await page.getByRole('dialog').waitFor();
          const rect = await page.getByRole('dialog').evaluate((el) => {
            const r = el.getBoundingClientRect();
            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width };
          });
          responsive.push({
            width,
            theme,
            section: 'delete-dialog',
            dialogFits: rect.left >= 0 && rect.right <= width && rect.width <= width,
            rect,
          });
          await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();

          // Dirty-draft update confirmation dialog at 320 px in this theme
          // (WO-05A, AUD-04): fits the viewport, no horizontal overflow, and
          // both actions and essential content stay visible and operable.
          await navTo(page, 'Log');
          const draftText = `Unsaved draft for the 320 px update dialog (${theme}).`;
          await page.locator('#log-notes').fill(draftText);
          await page.evaluate(async () => {
            await navigator.serviceWorker.ready;
          });
          await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
          app.state.mutation = 'valid';
          await page.evaluate(async () => {
            const registration = await navigator.serviceWorker.getRegistration();
            await registration?.update();
          });
          await page.getByText('A new version of Gekkabijin is ready.').waitFor({ timeout: 15000 });
          await page.getByRole('button', { name: 'Update now' }).click();
          const updateDialog = page.getByRole('dialog');
          await updateDialog.waitFor();
          const updateDialogCheck = await updateDialog.evaluate((el, viewport) => {
            const r = el.getBoundingClientRect();
            const buttons = Array.from(el.querySelectorAll('button')).map((button) => {
              const br = button.getBoundingClientRect();
              const style = getComputedStyle(button);
              const raw = (button.textContent ?? '').trim();
              return {
                label: raw === '✕' ? button.getAttribute('aria-label') ?? 'Close dialog' : raw,
                visible: br.width > 0 && br.height > 0 && style.visibility !== 'hidden' && style.display !== 'none',
                enabled: !button.disabled,
                insideViewport:
                  br.left >= 0 && br.right <= viewport.width && br.top >= 0 && br.bottom <= viewport.height,
                rect: { left: br.left, right: br.right, top: br.top, bottom: br.bottom, width: br.width, height: br.height },
              };
            });
            const keep = buttons.find((b) => b.label === 'Keep editing');
            const discard = buttons.find((b) => b.label === 'Discard draft and update');
            const essential = [el.querySelector('h2'), el.querySelector('.dialog__description'), el.querySelector('.dialog__body')];
            const essentialInsideViewport = essential.every((node) => {
              if (!node) return false;
              const nr = node.getBoundingClientRect();
              return nr.width > 0 && nr.height > 0 && nr.left >= 0 && nr.right <= viewport.width && nr.top >= 0 && nr.bottom <= viewport.height;
            });
            return {
              rect: { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height },
              dialogFits: r.left >= 0 && r.right <= viewport.width && r.top >= 0 && r.bottom <= viewport.height && r.width <= viewport.width,
              internalOverflowX: el.scrollWidth - el.clientWidth,
              contentClipped: el.scrollHeight > el.clientHeight + 1,
              actions: buttons.filter((b) => b.label === 'Keep editing' || b.label === 'Discard draft and update'),
              actionsVisible: Boolean(keep?.visible && discard?.visible),
              actionsEnabled: Boolean(keep?.enabled && discard?.enabled),
              actionsInsideViewport: Boolean(keep?.insideViewport && discard?.insideViewport),
              essentialContentInsideViewport: essentialInsideViewport,
            };
          }, { width, height });
          const dialogMetrics = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            bodyScrollWidth: document.body.scrollWidth,
          }));
          const keepButton = updateDialog.getByRole('button', { name: 'Keep editing' });
          const actionsOperable = await keepButton.isEnabled();
          await keepButton.click();
          await page.getByRole('dialog').waitFor({ state: 'detached' });
          responsive.push({
            width,
            theme,
            section: 'update-dirty-dialog',
            overflow: dialogMetrics.scrollWidth - dialogMetrics.innerWidth,
            bodyOverflow: dialogMetrics.bodyScrollWidth - dialogMetrics.innerWidth,
            ...updateDialogCheck,
            actionsOperable,
            closedAfterChoice: (await page.getByRole('dialog').count()) === 0,
            draftKept: (await page.locator('#log-notes').inputValue()) === draftText,
          });
          app.state.mutation = 'none';
        }
      } finally {
        await context.close();
      }
    }
  }
  const overflowRows = responsive.filter((r) => typeof r.overflow === 'number' && (r.overflow > 0 || r.bodyOverflow > 0));
  const dialogRows = responsive.filter((r) => 'dialogFits' in r);
  writeFileSync(
    join(OUT, 'responsive.json'),
    JSON.stringify({ widths, themes: ['light', 'dark'], checks: responsive.length, overflowRows, dialogRows, results: responsive }, null, 2),
  );
  console.log(`responsive: ${responsive.length} checks, ${overflowRows.length} horizontal overflow failures, ${dialogRows.filter((r) => r.dialogFits).length}/${dialogRows.length} dialogs fit at 320px`);
  const updateDialogRows = dialogRows.filter((r) => r.section === 'update-dirty-dialog');
  const updateDialogPass = updateDialogRows.filter(
    (r) =>
      r.dialogFits &&
      r.overflow <= 0 &&
      r.bodyOverflow <= 0 &&
      r.actionsVisible &&
      r.actionsEnabled &&
      r.actionsInsideViewport &&
      r.actionsOperable &&
      r.essentialContentInsideViewport &&
      r.closedAfterChoice &&
      r.draftKept,
  );
  console.log(`update dialog at 320px (light+dark): ${updateDialogPass.length}/${updateDialogRows.length} checks passed`);

  // Curated runtime screenshots.
  async function capture(name, options, setup) {
    const { context, page } = await newContext(browser, options);
    try {
      await setup(page);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      await page.screenshot({ path: join(SHOTS, name) });
      console.log(`screenshot: ${name}`);
    } finally {
      await context.close();
    }
  }

  await capture('desktop-1440-light-today.png', { width: 1440, height: 900, mobile: false }, async (page) => {
    await seed(page, app.url);
  });
  await capture('desktop-1440-light-calendar.png', { width: 1440, height: 900, mobile: false }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Calendar');
  });
  await capture('desktop-1440-light-log.png', { width: 1440, height: 900, mobile: false }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Log');
  });
  await capture('desktop-1440-light-insights.png', { width: 1440, height: 900, mobile: false }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Insights');
  });
  await capture('desktop-1440-light-settings.png', { width: 1440, height: 900, mobile: false }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Settings');
  });
  await capture('desktop-1440-light-delete-dialog.png', { width: 1440, height: 900, mobile: false }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Settings');
    await page.getByRole('button', { name: 'Delete all data' }).click();
    await page.getByRole('dialog').waitFor();
  });
  await capture('desktop-1440-light-empty.png', { width: 1440, height: 900, mobile: false }, async (page) => {
    await page.goto(`${app.url}/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'I understand — continue to my journal' }).click();
    await page.waitForTimeout(150);
  });
  await capture('desktop-1440-light-insufficient-insights.png', { width: 1440, height: 900, mobile: false }, async (page) => {
    await page.goto(`${app.url}/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'I understand — continue to my journal' }).click();
    await navTo(page, 'Insights');
  });
  await capture('desktop-1440-light-storage-error.png', { width: 1440, height: 900, mobile: false, noStorage: true }, async (page) => {
    await page.goto(`${app.url}/`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Local storage is not available' }).waitFor();
  });
  await capture('mobile-390-dark-today.png', { width: 390, height: 844, mobile: true }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Settings');
    await page.getByText('Dark', { exact: true }).click();
    await navTo(page, 'Today');
  });
  await capture('mobile-390-dark-calendar.png', { width: 390, height: 844, mobile: true }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Settings');
    await page.getByText('Dark', { exact: true }).click();
    await navTo(page, 'Calendar');
  });
  await capture('mobile-390-light-insights.png', { width: 390, height: 844, mobile: true }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Insights');
  });
  await capture('mobile-320-light-calendar.png', { width: 320, height: 568, mobile: true }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Calendar');
  });
  await capture('mobile-320-dark-today.png', { width: 320, height: 568, mobile: true }, async (page) => {
    await seed(page, app.url);
    await navTo(page, 'Settings');
    await page.getByText('Dark', { exact: true }).click();
    await navTo(page, 'Today');
  });

  // ---------------------------------------------------------------------
  // G-07: cache inventory with seeded records and offline use
  // ---------------------------------------------------------------------
  {
    const { context, page } = await newContext(browser, { width: 1440, height: 900 });
    await seed(page, app.url);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { level: 1, name: 'Today' }).waitFor();
    const todayRecordVisible = await page.getByText('Period recorded today').isVisible();
    const inventory = await page.evaluate(async () => {
      const names = await caches.keys();
      const entries = [];
      for (const name of names) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          entries.push({ cache: name, url: request.url });
        }
      }
      return { names, entries };
    });
    await context.setOffline(false);
    const personalData = inventory.entries.filter((e) =>
      /202\d-\d{2}-\d{2}|notes|Fixture|bleeding/i.test(decodeURIComponent(e.url)),
    );
    const nonSelf = inventory.entries.filter((e) => !e.url.startsWith(app.url));
    const expectedShell = /(^|\/)(index\.html|manifest\.webmanifest|sw\.js|icons\/|assets\/|_headers)/;
    const unexpected = inventory.entries.filter((e) => !expectedShell.test(new URL(e.url).pathname));
    writeFileSync(
      join(OUT, 'cache-inventory.json'),
      JSON.stringify(
        { cacheNames: inventory.names, entryCount: inventory.entries.length, personalDataEntries: personalData, nonSameOrigin: nonSelf, unexpectedEntries: unexpected, offlineTodayRecordVisible: todayRecordVisible, entries: inventory.entries.map((e) => e.url) },
        null,
        2,
      ),
    );
    console.log(`cache: ${inventory.names.length} cache(s), ${inventory.entries.length} entries, ${personalData.length} personal-data entries, ${nonSelf.length} non-same-origin, offline record visible=${todayRecordVisible}`);
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise((resolve) => app.server.close(() => resolve()));
}
