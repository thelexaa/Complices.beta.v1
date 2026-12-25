// Beta native build (dist-native built with the default BETA): beta wording, simulated purchases, no store plugin.
// The production native behaviour is checked by native.mjs on a BETA=0 build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const FILE = new URL('../dist-native/index.html', import.meta.url);

const html = readFileSync(FILE, 'utf8');
assert.ok(!html.includes('NativePurchases'), 'the beta bundle must not carry the store purchase plugin');
// The store link is only used when STORE: the beta build must not even hold the production page (`.beta` would be fine).
assert.ok(!/id=io\.github\.thelexaa\.complices(?![.\w])/.test(html), 'the beta bundle must not share the production store page');

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(FILE.href);

  console.log('• beta wording on the home screen');
  await page.getByText('beta FR·EN·PT by TheLeXaa', { exact: true }).waitFor();
  await page.getByText(/achats sont simulés/).waitFor();

  console.log('• simulated purchase in the native beta');
  await page.getByRole('button', { name: 'Boutique', exact: true }).click();
  await page.locator('.pack').filter({ hasText: 'Potins & Dossiers' }).getByRole('button', { name: 'Acheter' }).click();
  await page.getByRole('button', { name: 'Confirmer l’achat' }).click();
  await page.locator('.pack').filter({ hasText: 'Potins & Dossiers' }).getByText('Débloqué').waitFor();

  assert.deepEqual(errors, []);
  console.log('BETA OK');
} finally {
  await browser.close();
}
