// Run against a started portfolio with: node tests/intro-loader.mjs http://localhost:3000
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  // Cross a freshness-label minute boundary between the server and hydration.
  await page.clock.setFixedTime(new Date(Date.now() + 60_000));
  const url = process.argv[2] || 'http://localhost:3000';
  let releaseScripts;
  const scripts = new Promise((resolve) => { releaseScripts = resolve; });
  await page.route('**/_next/**/*.js*', async (route) => {
    await scripts;
    await route.continue();
  });
  await page.goto(url, { waitUntil: 'commit' });
  const loader = page.locator('#intro-loader');
  await loader.waitFor();
  const main = await page.waitForSelector('main', { state: 'attached' });
  assert.equal(await main.isVisible(), false);
  assert.equal(await loader.locator('.tnum').textContent(), '000');

  releaseScripts();
  await page.waitForFunction(() => document.querySelector('#intro-loader .tnum')?.textContent === '100');
  await loader.waitFor({ state: 'detached' });
  assert.ok(await main.evaluate((node) => node === document.querySelector('main')));
  assert.ok(await main.isVisible());

  await page.reload({ waitUntil: 'domcontentloaded' });
  assert.equal(await page.locator('html').getAttribute('data-loading'), 'false');
  assert.equal(await loader.isVisible(), false);
} finally {
  await browser.close();
}
