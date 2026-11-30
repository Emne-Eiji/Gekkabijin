import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const svg = readFileSync(resolve('public/icons/gekkabijin.svg'), 'utf8');

async function renderIcon(size, file, maskable = false) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const padding = maskable ? Math.round(size * 0.12) : 0;
  const inner = size - padding * 2;
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#FAF6EF;display:grid;place-items:center;width:${size}px;height:${size}px;">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</body></html>`);
  await page.screenshot({ path: file, omitBackground: false });
  await browser.close();
  console.log(`Wrote ${file}`);
}

await renderIcon(192, 'public/icons/gekkabijin-192.png');
await renderIcon(512, 'public/icons/gekkabijin-512.png');
await renderIcon(512, 'public/icons/gekkabijin-maskable-512.png', true);
