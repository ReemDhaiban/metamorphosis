// Walks the whole flow in a real browser and saves screenshots to shots/.
// Usage: node scripts/walkthrough.mjs [baseUrl]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173/';
const out = new URL('../shots/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const errors = [];

async function session(name, viewport, fn) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && errors.push(`[${name}] ${m.text()}`));
  page.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  await page.goto(base);
  await fn(page);
  await ctx.close();
}

const shot = (page, n) => page.screenshot({ path: `${out}${n}.png` });

await session('desktop', { width: 1440, height: 900 }, async (page) => {
  await page.waitForTimeout(600);
  await shot(page, '01-onboarding-start');
  await page.waitForTimeout(2600);
  await shot(page, '02-onboarding');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(500);
  await shot(page, '03-garden-empty');

  await page.getByRole('button', { name: 'Write a heavy thought' }).click();
  await page.waitForTimeout(500);
  await page.locator('#thought').fill('I always mess things up and everyone thinks I am stupid. I should be better at this by now.');
  await page.locator('input[placeholder^="My manager"]').fill('I gave the wrong number in a meeting.');
  await page.getByRole('button', { name: 'Anxious' }).click();
  await page.waitForTimeout(1400);
  await page.locator('.flow').evaluate((e) => e.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await shot(page, '04-caterpillar');

  await page.getByRole('button', { name: 'Spin the cocoon' }).click();
  await page.waitForTimeout(700);
  await shot(page, '05-cocoon-empty');
  const answers = page.locator('.questions textarea');
  await answers.nth(0).fill('My manager just said thanks and moved on to the next slide.');
  await answers.nth(1).fill('Last month I fixed a bug nobody else could find.');
  await page.waitForTimeout(1000);
  await shot(page, '06-cocoon');

  await page.getByRole('button', { name: 'Find a balanced thought' }).click();
  await page.waitForTimeout(700);
  const slider = page.locator('#belief-after');
  await slider.fill('25');
  await page.waitForTimeout(700);
  await shot(page, '07-butterfly');

  await page.getByRole('button', { name: 'Let it fly' }).click();
  await page.waitForTimeout(1200);
  await shot(page, '08-hatch-open');
  await page.waitForTimeout(1200);
  await shot(page, '09-hatch-wings');
  await page.waitForTimeout(2600);
  await shot(page, '10-garden-one');

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.waitForTimeout(500);
  await shot(page, '11-settings');
  await page.getByRole('button', { name: 'Add sample butterflies' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(2500);
  await shot(page, '12-garden-full');

  await page.locator('.garden-butterfly').first().click({ force: true });
  await page.waitForTimeout(700);
  await shot(page, '13-sheet');
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Migration' }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /Send the pattern|Write the letter/ }).click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /Show the exact data/ }).click();
  await page.waitForTimeout(300);
  await shot(page, '14-migration');
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Write a heavy thought' }).click();
  await page.locator('#thought').fill('Sometimes I just want to die.');
  await page.waitForTimeout(500);
  await shot(page, '15-crisis-notice');
  await page.getByRole('button', { name: 'See support options' }).click();
  await page.waitForTimeout(400);
  await shot(page, '16-safety');
});

await session('mobile', { width: 390, height: 844 }, async (page) => {
  await page.waitForTimeout(3000);
  await shot(page, 'm01-onboarding');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('metamorphosis.v1') || '{}');
    localStorage.setItem('metamorphosis.v1', JSON.stringify({ ...raw, onboarded: true }));
  });
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Add sample butterflies' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(2000);
  await shot(page, 'm02-garden');
  await page.getByRole('button', { name: 'Write a heavy thought' }).click();
  await page.locator('#thought').fill('Everyone at the party thought I was boring and they will never invite me again.');
  await page.waitForTimeout(1200);
  await shot(page, 'm03-caterpillar');
  await page.screenshot({ path: `${out}m04-caterpillar-full.png`, fullPage: true });
});

await browser.close();
console.log(errors.length ? `Console errors:\n${errors.join('\n')}` : 'No console errors');
