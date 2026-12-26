// Beta tester feedback in pt-PT at 320 px: give it from home and from a pause sheet, reload, copy, share, erase.
// Run after `npm run build`.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4185;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });

const errors = [];
let browser;
let code = 0;
try {
  await new Promise((res, rej) => {
    server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) res(); });
    server.on('exit', (c) => rej(new Error('preview exited ' + c)));
    setTimeout(() => rej(new Error('preview timeout')), 20000);
  });
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, locale: 'pt-PT', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { navigator.share = async (data) => { window.shared = data.text; }; });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE);
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
  const dialog = page.getByRole('dialog');
  const radio = (name) => dialog.getByRole('radio', { name, exact: true });
  const fits = async (where) => {
    const [w, s] = await page.evaluate(() => [document.documentElement.scrollWidth, document.querySelector('.sheet')?.scrollWidth ?? 0]);
    assert.ok(w <= 320 && s <= 320, `${where} overflows: ${w}, ${s}`);
  };
  const shot = async (name) => { await page.waitForTimeout(600); await page.screenshot({ path: SHOTS + name + '.png' }); };

  console.log('• feedback from home, rating by keyboard');
  await shot('feedback-pt-home');
  await click('Dar a minha opinião');
  assert.ok(await dialog.getByRole('button', { name: 'Guardar' }).isDisabled());
  await dialog.locator('select').selectOption({ label: 'Loja e preços' });
  await radio('1').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  assert.equal(await radio('4').getAttribute('aria-checked'), 'true');
  await dialog.locator('textarea').fill('Os preços estão claros.');
  await page.waitForTimeout(300); // the sheet listens once painted
  await page.keyboard.press('Escape');
  assert.equal(await dialog.count(), 1, 'a typed comment must not be lost');
  await fits('feedback sheet');
  await shot('feedback-pt-sheet');
  await dialog.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await shot('feedback-pt-sheet-bottom');
  await click('Guardar');
  await dialog.waitFor({ state: 'detached' });

  console.log('• report a text from the pause sheet, then back to it');
  await page.locator('.gamecard.g-mytho').click();
  await click('Preencher com 4 jogadores de demo');
  await page.locator('.btn.block').last().click();
  await page.locator('.btn.sticky-cta').click();
  await page.locator('.paper .q').waitFor();
  await page.locator('.topbar button.back').click();
  await shot('feedback-pt-pause');
  await click('Assinalar um texto');
  assert.equal(await dialog.locator('select').inputValue(), 'mytho');
  assert.match(await dialog.innerText(), /Ref\.: pt-/);
  await dialog.getByRole('checkbox').check();
  await dialog.locator('textarea').fill('Gralha na pergunta.');
  await fits('report sheet');
  await shot('feedback-pt-report');
  await click('Guardar');
  await click('Pausar e ir ao início');

  console.log('• reload, copy, share, erase');
  await page.waitForTimeout(800);
  await page.reload();
  await click('Dar a minha opinião');
  await dialog.getByText('2 opiniões guardadas').waitFor();
  await click('Copiar as minhas opiniões');
  await dialog.getByText('Opiniões copiadas.').waitFor();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(text, /^Complices beta: as minhas opiniões \(2\)\nVersão: \d+\.\d+\.\d+ \(\w/);
  assert.match(text, / · pt · Loja e preços · 4\/5\nOs preços estão claros\./);
  assert.match(text, / · pt · Petas · Problema de tradução ou de texto\nRef\.: pt-\S+\nGralha na pergunta\./);
  await click('Partilhar');
  assert.equal(await page.evaluate(() => window.shared), text);
  await click('Fechar');
  await click('Loja');
  await page.getByText('Métricas da beta').click();
  await click('Apagar as minhas opiniões');
  await click('Sim, apagar');
  await page.getByText('0 opiniões guardadas').waitFor();

  assert.deepEqual(errors, []);
  console.log('FEEDBACK OK');
} catch (e) {
  console.error('FAILED:', e.message.split('\n').slice(0, 8).join('\n'), errors.join('\n'));
  code = 1;
} finally {
  await browser?.close();
  server.kill();
}
process.exit(code);
