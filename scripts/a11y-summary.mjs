import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
await page.goto('http://localhost:5173/');

async function nav(label) {
  await page.locator('.sidebar__nav').getByText(label, { exact: true }).click();
  await page.getByRole('heading', { level: 1, name: label }).waitFor();
}

for (const section of ['Today', 'Calendar', 'Log', 'Insights', 'Settings']) {
  await nav(section);
  const { violations } = await new AxeBuilder({ page }).analyze();
  console.log(`\n${section}: ${violations.length} violation types`);
  for (const v of violations) {
    console.log(`- ${v.id} (${v.impact}) nodes=${v.nodes.length}`);
    for (const n of v.nodes.slice(0, 4)) {
      console.log(`  ${n.target.join(' ')} :: ${n.failureSummary?.split('\n')[1] ?? ''}`);
    }
  }
}
await browser.close();
