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
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, locale: 'pt-PT', permissions: ['clipboard-read', 'clipboard-write'] });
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
  await click('Retirar a nota');
  assert.equal(await dialog.locator('[role=radio][aria-checked=true]').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('role')), 'radio', 'focus stays in the dialog');
  assert.match(await dialog.innerText(), /Versão: \d+\.\d+\.\d+/);
  assert.equal(await dialog.locator('[role=status].sr').textContent(), '', 'live region present before it has text');
  await radio('4').click();
  await dialog.locator('textarea').fill('Os preços estão claros.');
  await page.waitForTimeout(300); // the sheet listens once painted
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  await page.reload();
  await click('Dar a minha opinião');
  assert.equal(await dialog.locator('textarea').inputValue(), 'Os preços estão claros.', 'a typed comment must not be lost');
  assert.equal(await radio('4').getAttribute('aria-checked'), 'true');
  assert.equal(await dialog.locator('select').inputValue(), 'shop');
  await fits('feedback sheet');
  await shot('feedback-pt-sheet');
  await dialog.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await shot('feedback-pt-sheet-bottom');
  await click('Guardar');
  await dialog.getByText('Opinião guardada neste telemóvel.').waitFor();
  assert.equal(await dialog.locator('select').inputValue(), 'texts', 'next area preselected');
  assert.equal(await dialog.locator('textarea').inputValue(), '');
  await page.waitForTimeout(300);
  for (const sel of ['[role=status].paper', 'select', 'textarea']) {
    const b = await dialog.locator(sel).first().boundingBox();
    assert.ok(b.y >= 0 && b.y + b.height <= 568, `${sel} in view after saving: ${b.y} + ${b.height}`);
  }
  await click('Fechar');

  console.log('• report a text while writing in Petas, then while drawing in Traço a Traço: no secret shown');
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('complices.intl.v1')));
  const secretFree = async (secret, where) => {
    const shown = await dialog.evaluate((el) => el.textContent + [...el.querySelectorAll('textarea')].map((x) => x.value).join(' '));
    assert.doesNotMatch(shown, new RegExp(`(?<![\\p{L}])${secret.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu'), `${where} shows « ${secret} »`);
  };
  const report = async (area, secret) => {
    await page.locator('.topbar button.back').click();
    await click('Assinalar um texto');
    assert.equal(await dialog.locator('select').inputValue(), area);
    assert.ok(await dialog.getByRole('checkbox').isChecked(), 'wording already ticked');
    assert.match(await dialog.innerText(), /A referência do ecrã atual fica anexada, sem mostrar a resposta\./);
    await secretFree(secret, area);
    await fits('report sheet');
    assert.equal(await dialog.getByRole('button', { name: 'Apagar as minhas opiniões' }).count(), 0);
    assert.equal(await dialog.getByRole('button', { name: 'Copiar as minhas opiniões' }).count(), 0);
    await page.waitForTimeout(400); // the sheet slides up
    const field = await dialog.locator('textarea').boundingBox();
    assert.ok(field.y + field.height <= 568, `comment field visible without scrolling: ${field.y + field.height}`);
    assert.equal(await page.locator('.toast').count(), 0, 'no toast over the sheet title');
  };
  const saveFromPause = async () => {
    await click('Guardar');
    const toast = page.locator('.toast');
    await toast.waitFor();
    assert.equal(await toast.evaluate((el) => !!el.closest('[inert]')), false, 'toast is announced');
    await click('Pausar e ir ao início');
  };
  await page.locator('.gamecard.g-mytho').click();
  await click('Preencher com 4 jogadores de demo');
  await page.locator('.btn.block').last().click();
  await page.locator('.option').filter({ hasText: 'Factos verdadeiros' }).click();
  await page.locator('.btn.sticky-cta').click();
  await page.locator('.paper .q').waitFor();
  await page.waitForTimeout(400);
  const truth = (await state()).mytho.game.round.question.truth;
  assert.ok(truth);
  await shot('feedback-pt-pause');
  await report('mytho', truth);
  await dialog.locator('textarea').fill('Gralha na pergunta.');
  await shot('feedback-pt-report');
  await saveFromPause();

  console.log('• a draft left open stays with its question');
  const newGame = async () => {
    await page.locator('.gamecard.g-mytho').click();
    await page.locator('.topbar button.back').click();
    await click('Desistir do jogo'); // back to the setup of the game, players kept
    await page.locator('.option').filter({ hasText: 'Factos verdadeiros' }).click();
    await page.locator('.btn.sticky-cta').click();
    await page.locator('.paper .q').waitFor();
    await page.waitForTimeout(400);
  };
  const question = async () => (await state()).mytho.game.round.question.id;
  await page.locator('.gamecard.g-mytho').click();
  await page.locator('.topbar button.back').waitFor();
  const questionA = await question();
  await report('mytho', (await state()).mytho.game.round.question.truth);
  await dialog.locator('textarea').fill('Rascunho.');
  await click('Fechar');
  await click('Pausar e ir ao início');
  await page.locator('.gamecard.g-mytho').click();
  await report('mytho', (await state()).mytho.game.round.question.truth);
  assert.equal(await dialog.locator('textarea').inputValue(), 'Rascunho.', 'same question: the draft is back');
  await click('Fechar');
  await click('Pausar e ir ao início');
  await newGame();
  assert.notEqual(await question(), questionA);
  await report('mytho', (await state()).mytho.game.round.question.truth);
  assert.equal(await dialog.locator('textarea').inputValue(), '', 'another question: nothing from the old one');
  await dialog.locator('textarea').fill('Sobre B.');
  await click('Guardar');
  await click('Pausar e ir ao início');
  const [first, second] = (await state()).feedback.slice(-2);
  assert.match(second.ref, /^pt\/faits#\d+$/);
  assert.notEqual(second.ref, first.ref, 'the reference must be the new question’s');
  assert.equal(second.text, 'Sobre B.');
  assert.ok(second.build);

  await page.locator('.gamecard.g-trait').click();
  await page.locator('.btn.block').last().click();
  await page.locator('.ticket button:not([disabled])').click(); // the pass screen, then the secret one
  await page.locator('.topbar button.back').waitFor();
  await page.waitForTimeout(400);
  const word = (await state()).trait.t.word;
  await report('trait', word);
  await dialog.locator('textarea').fill('Palavra estranha.');
  await saveFromPause();
  // Same game, on the drawing board.
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('complices.intl.v1'));
    Object.assign(s, { screen: 'trait', rev: s.rev + 1e6, trait: { ...s.trait, step: 'draw', turn: 0 } });
    window.addEventListener('pagehide', () => localStorage.setItem('complices.intl.v1', JSON.stringify(s)));
  });
  await page.reload();
  await page.locator('canvas').waitFor();
  await report('trait', word);
  await click('Fechar');
  await click('Pausar e ir ao início');

  console.log('• a screen with no reference (Cilada board): the draft is back');
  await page.locator('.gamecard.g-coup').click();
  await page.locator('.btn.sticky-cta').click();
  await page.locator('.ticket').waitFor();
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('complices.intl.v1'));
    Object.assign(s, { screen: 'coup', rev: s.rev + 1e6, coup: { ...s.coup, step: 'dash' } });
    window.addEventListener('pagehide', () => localStorage.setItem('complices.intl.v1', JSON.stringify(s)));
  });
  await page.reload();
  const openBoard = async () => {
    await page.locator('.topbar button.back').click();
    await click('Assinalar um texto');
  };
  await openBoard();
  assert.doesNotMatch(await dialog.innerText(), /fica anexada/);
  await dialog.locator('textarea').fill('No quadro.');
  await click('Fechar'); // back to the pause sheet
  await click('Continuar a jogar');
  await openBoard();
  assert.equal(await dialog.locator('textarea').inputValue(), 'No quadro.', 'same screen: the draft is back');
  await click('Fechar');
  await click('Pausar e ir ao início');

  console.log('• reload, copy, share, erase');
  await page.waitForTimeout(800);
  await page.reload();
  await click('Dar a minha opinião');
  await dialog.getByText('4 opiniões guardadas').waitFor();
  await click('Copiar as minhas opiniões');
  await dialog.getByText('Opiniões copiadas.').waitFor();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(text, /^Complices beta: as minhas opiniões \(4\)\nVersão: \d+\.\d+\.\d+ \(\w/);
  assert.match(text, / · Versão: [^·]+ · pt · Loja e preços \(area=shop\) · 4\/5\nOs preços estão claros\./);
  assert.match(text, / · pt · Petas \(area=mytho\) · Problema de tradução ou de texto\nRef\.: pt\/faits#\d+\nGralha na pergunta\./);
  assert.match(text, /Traço a Traço \(area=trait\)[^\n]*\nRef\.: pt\/trait#\d+/);
  await click('Partilhar');
  assert.equal(await page.evaluate(() => window.shared), text);
  await dialog.locator('textarea').fill('rascunho privado');
  await click('Fechar');
  await page.waitForTimeout(800); // the store is written after a short delay
  assert.equal((await state()).feedbackDrafts.first.text, 'rascunho privado');
  await click('Loja');
  await page.getByText('Métricas da beta').click();
  const doubleTap = async (target, name) => {
    const button = target.getByRole('button', { name, exact: true });
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    const tap = () => target.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await tap();
    await target.waitForTimeout(150);
    await tap();
    await target.waitForTimeout(300);
  };
  await doubleTap(page, 'Apagar as minhas opiniões');
  assert.equal((await state()).feedback.length, 4, 'a double tap must not erase');
  const link = page.getByRole('button', { name: 'Apagar as minhas opiniões', exact: true });
  if (await link.count()) await link.click(); // else the question is still open
  await click('Apagar todas as opiniões');
  await page.getByText('Ainda não há opiniões guardadas.').waitFor();
  await page.waitForFunction(() => document.activeElement.textContent === 'Ainda não há opiniões guardadas.');
  await page.waitForTimeout(400);
  assert.deepEqual((await state()).feedbackDrafts, {}, 'erasing also erases the drafts');

  console.log('• the quick grid ends on the last area');
  await page.reload();
  await page.locator('.topbar button.back').click();
  await click('Dar a minha opinião');
  await dialog.locator('select').selectOption('online');
  await dialog.locator('textarea').fill('Último tema.');
  await click('Guardar');
  await dialog.getByText('Era o último tema').waitFor();
  assert.equal(await dialog.locator('select').inputValue(), 'online');

  console.log('• storage full: never says saved');
  await page.reload();
  await click('Dar a minha opinião');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await dialog.locator('textarea').fill('Sem espaço.');
  await click('Guardar');
  await dialog.getByText('Não foi possível guardar neste telemóvel.').waitFor();
  const rescued = async (comment, entries) => {
    await page.waitForTimeout(500); // the delayed save has raised its toast by now
    assert.equal(await page.getByText('Opinião guardada neste telemóvel.').count(), 0);
    assert.equal(await page.locator('.toast').count(), 0, 'nothing over the error');
    assert.equal(await dialog.locator('textarea.field:not([readonly])').inputValue(), comment, 'the text stays');
    const copy = dialog.getByRole('button', { name: 'Copiar', exact: true });
    const b = await dialog.getByRole('alert').boundingBox();
    assert.ok(b.y >= 0 && b.y + b.height <= 568, `error in view: ${b.y}`);
    await copy.click();
    await dialog.getByText('Opiniões copiadas.').waitFor();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(copied.includes(comment) && copied.includes(`(${entries})`), copied);
  };
  await rescued('Sem espaço.', 2);
  await shot('feedback-pt-full');
  assert.equal(await dialog.getByRole('button', { name: 'Copiar as minhas opiniões' }).count(), 0, 'one copy button');
  const alert = await dialog.getByRole('alert').elementHandle();
  await click('Guardar');
  await page.waitForFunction((old) => !old.isConnected && !!document.querySelector('[role=alert]'), alert);
  await rescued('Sem espaço.', 2);
  await click('Fechar');
  await click('Dar a minha opinião');
  await click('Copiar as minhas opiniões');
  await dialog.getByText('Opiniões copiadas.').waitFor();
  assert.ok((await page.evaluate(() => navigator.clipboard.readText())).includes('Sem espaço.'), 'still recoverable after closing');

  console.log('• two refusals then a save: nothing is dropped');
  await page.reload();
  await click('Dar a minha opinião');
  await page.evaluate(() => { window.realSetItem = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  for (const [area, comment] of [['first', 'Recusada um.'], ['shop', 'Recusada dois.']]) {
    await dialog.locator('select').selectOption(area);
    await dialog.locator('textarea').fill(comment);
    await page.waitForTimeout(700); // armed again
    await click('Guardar');
    await dialog.getByRole('alert').waitFor();
  }
  await page.evaluate(() => { Storage.prototype.setItem = window.realSetItem; });
  await dialog.locator('select').selectOption('online');
  await dialog.locator('textarea').fill('Agora guardada.');
  await page.waitForTimeout(700);
  await click('Guardar');
  await dialog.getByText('Era o último tema').waitFor();
  await dialog.getByText('Ainda por guardar neste telemóvel').waitFor();
  await page.waitForTimeout(700);
  await click('Copiar as minhas opiniões');
  await dialog.getByText('Opiniões copiadas.').waitFor();
  const all = await page.evaluate(() => navigator.clipboard.readText());
  for (const comment of ['Recusada um.', 'Recusada dois.', 'Agora guardada.']) assert.ok(all.includes(comment), `${comment} lost: ${all}`);

  console.log('• erasing also clears the storage-full alert');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await dialog.locator('textarea').fill('Para apagar.');
  await click('Guardar');
  await dialog.getByRole('alert').waitFor();
  await page.waitForTimeout(700);
  await click('Apagar as minhas opiniões');
  await click('Apagar todas as opiniões');
  await dialog.getByText('Ainda não há opiniões guardadas.').waitFor();
  assert.equal(await dialog.getByRole('alert').count(), 0, 'the alert goes with the entry');

  console.log('• storage full while reporting from a game');
  await page.reload();
  await page.locator('.gamecard.g-mytho').click();
  await page.locator('.topbar button.back').waitFor();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.locator('.topbar button.back').click();
  await click('Assinalar um texto');
  await dialog.locator('textarea').fill('Sem espaço no jogo.');
  await click('Guardar');
  await dialog.getByRole('alert').waitFor();
  await rescued('Sem espaço no jogo.', 3);
  await click('Fechar');
  await click('Pausar e ir ao início');
  await click('Dar a minha opinião');
  await dialog.getByText('Ainda por guardar neste telemóvel').waitFor();
  await click('Copiar as minhas opiniões');
  await dialog.getByText('Opiniões copiadas.').waitFor();
  assert.ok((await page.evaluate(() => navigator.clipboard.readText())).includes('Sem espaço no jogo.'), 'a refused report is offered from home');

  console.log('• double tap on « Guardar » from the pause sheet keeps the game (touch)');
  for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 664 }]) {
    const touch = await browser.newContext({ viewport, locale: 'pt-PT', hasTouch: true, isMobile: true });
    const p = await touch.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(BASE);
    const press = (name) => p.getByRole('button', { name, exact: true }).first().tap();
    await p.locator('.gamecard.g-mytho').tap();
    await press('Preencher com 4 jogadores de demo');
    await p.locator('.btn.block').last().tap();
    await p.locator('.btn.sticky-cta').tap();
    await p.locator('.paper .q').waitFor();
    await p.locator('.topbar button.back').tap();
    await press('Assinalar um texto');
    await p.waitForTimeout(400); // the sheet slides up
    const save = p.getByRole('button', { name: 'Guardar', exact: true });
    await save.scrollIntoViewIfNeeded();
    const box = await save.boundingBox();
    for (let i = 0; i < 2; i++) {
      await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await p.waitForTimeout(150);
    }
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => JSON.parse(localStorage.getItem('complices.intl.v1')));
    assert.ok(after.mytho.game, `${viewport.width}x${viewport.height}: the game was quit`);
    assert.equal(after.screen, 'mytho', `${viewport.width}x${viewport.height}: the second tap left the game for home`);
    assert.equal(after.feedback.length, 1);
    await touch.close();
  }

  console.log('• double tap on « Guardar » from home leaves the next area alone (touch)');
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 664 }]) {
    const touch = await browser.newContext({ viewport, locale: 'pt-PT', hasTouch: true, isMobile: true });
    const p = await touch.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(BASE);
    await p.getByRole('button', { name: 'Dar a minha opinião', exact: true }).tap();
    const sheet = p.getByRole('dialog');
    const save = sheet.getByRole('button', { name: 'Guardar', exact: true });
    for (const gap of [120, 300, 450]) {
      const where = `${viewport.width}x${viewport.height}, ${gap} ms`;
      await sheet.locator('textarea').fill('Toque duplo.');
      await p.waitForTimeout(400);
      await save.scrollIntoViewIfNeeded();
      const box = await save.boundingBox();
      await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await p.waitForTimeout(gap);
      await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await p.waitForTimeout(700);
      assert.equal(await sheet.count(), 1, `${where}: the sheet stays`);
      assert.equal(await sheet.locator('[role=radio][aria-checked=true]').count(), 0, `${where}: no rating picked`);
      assert.equal(await sheet.getByRole('checkbox').isChecked(), false, `${where}: nothing ticked`);
      assert.equal(await sheet.locator('textarea.field:not([readonly])').inputValue(), '', where);
      assert.match(await sheet.locator('[role=status].paper').innerText(), /Opinião guardada/, `${where}: the confirmation stays`);
    }
    await touch.close();
  }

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
