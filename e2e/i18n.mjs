// Interface languages: automatic detection, the picker, no French left in en and pt, narrow screens,
// and switching language in the middle of a game. Run after `npm run build`.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4184;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
const ready = new Promise((res, rej) => {
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) res(); });
  server.on('exit', (c) => rej(new Error('preview exited ' + c)));
  setTimeout(() => rej(new Error('preview timeout')), 20000);
});

const GAMES = {
  fr: ['Mytho', 'La Mèche', 'Le Grand Écart', 'Spécial Invités', 'Synchro', 'Trait pour Trait', 'Coup Monté'],
  en: ['Tall Tales', 'Short Fuse', 'Split Decision', 'Guest of Honor', 'In Sync', 'Line by Line', 'Inside Job'],
  pt: ['Petas', 'Rastilho', 'Ou Sim ou Sopas', 'Convidado de Honra', 'Em Sintonia', 'Traço a Traço', 'Cilada'],
};
const BETA_TITLE = 'Complices Beta FR·EN·PT';
const UI = {
  fr: { html: 'fr', title: BETA_TITLE },
  en: { html: 'en', title: BETA_TITLE, shop: 'Shop', fill: 'Fill in 4 demo players', pauseHome: 'Pause and go home', resume: 'Resume', crash: 'This screen crashed' },
  pt: { html: 'pt-PT', title: BETA_TITLE, shop: 'Loja', fill: 'Preencher com 4 jogadores de demo', pauseHome: 'Pausar e ir ao início', resume: 'Retomar', crash: 'Este ecrã foi abaixo' },
};
const FRENCH = ['Accueil', 'Boutique', 'joueur', 'joueurs', 'partie', 'téléphone', 'Passe le', 'Retour', 'Débloquer', 'Acheter', 'Ambiance', 'Langue', 'Jouer', 'Règles', 'Suivant', 'Valider'];

const errors = [];
let step = '';
const log = (s) => { step = s; console.log('•', s); };
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };

let browser;
async function open(locale, viewport = { width: 390, height: 844 }, clock = false) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale });
  const page = await ctx.newPage();
  if (clock) await page.clock.install();
  page.on('pageerror', (e) => errors.push(`[${step}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(`[${step}] console: ${m.text()}`); });
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'Complices' }).waitFor();
  return { ctx, page };
}

const click = (page, name, exact = false) => page.getByRole('button', { name, exact }).first().click();
const shot = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: SHOTS + name + '.png', fullPage: true }); };

async function assertHome(page, lang) {
  await page.locator('.gamecard.g-mytho .gc-name').filter({ hasText: GAMES[lang][0] }).waitFor({ timeout: 5000 });
  const names = await page.locator('.gc-name').allInnerTexts();
  assert([...names].map((n) => n.trim()).sort().join('|') === [...GAMES[lang]].sort().join('|'), `${lang} game names: ${names.join(', ')}`);
  const doc = await page.evaluate(() => ({ html: document.documentElement.lang, title: document.title }));
  assert(doc.html === UI[lang].html, `<html lang> is "${doc.html}", expected "${UI[lang].html}"`);
  assert(doc.title === UI[lang].title, `title is "${doc.title}", expected "${UI[lang].title}"`);
}

/**
 * Interface text only: visible text nodes and the labels read aloud or shown in empty fields, inside `selector`.
 * Whatever is marked lang="fr" (the language button, French fallback content) is left out.
 */
async function assertNoFrench(page, where, selector = 'body') {
  const text = await page.locator(selector).first().evaluate((root) => {
    const out = [];
    const skip = (el) => el.closest('[lang="fr"], script, style');
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!skip(el) && el.checkVisibility()) out.push(n.textContent);
    }
    for (const el of root.querySelectorAll('[aria-label], [placeholder], [title], img[alt]')) {
      if (!skip(el)) out.push(...['aria-label', 'placeholder', 'title', 'alt'].map((a) => el.getAttribute(a) ?? ''));
    }
    return out.join('\n');
  });
  const found = FRENCH.filter((w) => new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, 'u').test(text))
    .map((w) => `${w} (« ${text.split('\n').find((l) => l.includes(w))} »)`);
  assert(!found.length, `French left on ${where}: ${found.join(', ')}`);
}

async function assertFits(page, where) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(w <= 320, `${where} overflows: scrollWidth ${w} > 320`);
}

/** Home, shop and Mytho players setup (empty then filled), running `check` on each. */
async function tour(page, lang, check) {
  await check('home');
  await click(page, UI[lang].shop, true);
  await page.locator('.pack').first().waitFor();
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await check('shop');
  await page.locator('.topbar button.back').click();
  await page.locator('.gamecard.g-mytho').click();
  await page.getByRole('button', { name: UI[lang].fill }).waitFor();
  await check('players-empty');
  await click(page, UI[lang].fill);
  await page.locator('.chip').nth(3).waitFor();
  await check('players');
}

/** Every game is translated: no setup screen says its content is French. */
async function contentNotes(page, lang) {
  const note = { en: 'still in French', pt: 'ainda está em francês' }[lang];
  await page.locator('.gamecard.g-mytho').click();
  await click(page, UI[lang].fill);
  for (const game of ['mytho', 'meche', 'ecart', 'invites', 'synchro', 'trait', 'coup']) {
    if (game !== 'mytho') await page.locator(`.gamecard.g-${game}`).click();
    else await page.locator('.btn.block').last().click();
    await page.locator('.topbar button.back').waitFor();
    await page.locator('.sticky-cta, .btn.block').first().waitFor();
    assert((await page.getByText(note).count()) === 0, `${lang} ${game}: French content note shown`);
    await assertNoFrench(page, `${lang} ${game} setup`);
    await page.locator('.topbar button.back').click();
    if (game === 'mytho') await page.locator('.gamecard.g-mytho').waitFor();
  }
}

/** Starts a Synchro duel: a pause sheet reachable without any game content in it. */
async function startSynchro(page) {
  // The group is already there: the card opens the game.
  await page.locator('.gamecard.g-synchro').click();
  await page.locator('.sticky-cta').click();
  await page.locator('.vs').waitFor();
}

/** No text squashed into a narrow column: more than 3 words need at least 90 px. */
async function assertNotSquashed(page, where) {
  const bad = await page.evaluate(() => {
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (n.textContent.trim().split(/\s+/).length <= 3 || !el.checkVisibility() || el.closest('.sr, .mc-sr, .drawer-banner .hint, script, style')) continue; // (the lap counter is a narrow side label)
      const w = el.getBoundingClientRect().width;
      if (w < 90) out.push(`${Math.round(w)} px « ${n.textContent.trim()} »`);
    }
    return out;
  });
  assert(!bad.length, `squashed text on ${where}: ${bad.join(', ')}`);
}

/** A verdict or a name in a narrow place shrinks: no word of it is ever cut over two lines. */
async function assertWholeWords(page, where) {
  const cut = await page.evaluate(() => [...document.querySelectorAll('.stamp, .fitname')].flatMap((box) => {
    const out = [];
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      for (const w of n.textContent.matchAll(/[^\s-]+/g)) {
        const r = document.createRange();
        r.setStart(n, w.index);
        r.setEnd(n, w.index + w[0].length);
        if (r.getClientRects().length > 1) out.push(w[0]);
      }
    }
    return out;
  }));
  assert(!cut.length, `word cut on ${where}: ${cut.join(', ')}`);
  // A stamp is a short phrase: one line, shrunk if need be.
  const wrapped = await page.evaluate(() => [...document.querySelectorAll('.stamp .fitname')]
    .filter((el) => el.scrollWidth > el.clientWidth || el.offsetHeight > 1.8 * parseFloat(getComputedStyle(el).fontSize)).map((el) => el.textContent));
  assert(!wrapped.length, `stamp on two lines or overflowing on ${where}: ${wrapped.join(', ')}`);
}

/**
 * Plays whatever the screen asks (pass the phone, write, choose, main button) until `done` shows up,
 * calling `check` once per kind of screen.
 */
async function play(page, done, check) {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    await page.waitForTimeout(500); // human pace: taps closer than 450 ms are ignored on purpose
    const kind = await page.evaluate((d) => (document.querySelector(d) ? 'end'
      : ['.ticket', '.mc-boom', '.mc-play', '[data-testid=hold]', '.drawer-banner', '#q0', '.dash-grid', '#answer', '.duo', '.options .option', '.reveal-card', '.scores', '.ecart-stepper', '.vs', '.count', '.sticky-cta']
        .find((c) => document.querySelector(c))), done);
    if (kind && !seen.has(kind)) { seen.add(kind); await check(kind.replace(/[^a-z]+/g, '')); }
    if (kind === 'end') return;
    if (kind === '.ticket') await page.locator('.ticket button').click();
    else if (kind === '.mc-boom') await page.locator('.mc-boom button').click();
    else if (kind === '.mc-play') await page.clock.runFor(130_000); // the fuse burns out
    else if (kind === '[data-testid=hold]') {
      await page.getByTestId('hold').focus();
      await page.keyboard.down(' ');
      await page.keyboard.up(' ');
      await page.locator('button.sticky-cta').click();
    } else if (kind === '.drawer-banner') {
      const confirm = page.locator('.row .btn.nowrap');
      if (!(await confirm.count())) {
        const board = page.getByTestId('board');
        await board.scrollIntoViewIfNeeded();
        const b = await board.boundingBox();
        await page.mouse.move(b.x + 30, b.y + 30);
        await page.mouse.down();
        await page.mouse.move(b.x + b.width - 30, b.y + b.height - 30, { steps: 8 });
        await page.mouse.up();
      }
      await confirm.click();
    } else if (kind === '#q0') {
      for (const input of await page.locator('input[id^=q]').all()) await input.fill('zz ' + i);
      await page.locator('button.sticky-cta').click();
    } else if (kind === '.dash-grid') {
      await page.locator('.dash-grid ~ button.ghost').click(); // end the game
      await page.locator('.btn.red').click();
    }
    else if (kind === '#answer') {
      await page.locator('#answer').fill('zz ' + i);
      await page.locator('button.sticky-cta').click();
    } else if (kind === '.duo') {
      await page.locator('.duo input').nth(0).fill('zz');
      await page.locator('.duo input').nth(1).fill('yy');
      await page.locator('button.btn.mint').click();
    } else if (kind !== '.count') {
      // The accusation is a grid of players, and its verdict is a screen of its own.
      const accuse = page.locator('.choice-grid .option');
      if (await accuse.count()) { await accuse.first().click(); continue; }
      // A duel ends on two name buttons.
      const option = page.locator('.options .option:not([disabled])');
      if (await option.count()) await option.first().click();
      const cta = page.locator('button.sticky-cta, .sticky-cta button');
      if (await cta.count()) await cta.first().click();
    }
  }
  throw new Error('never reached ' + done);
}

/** The share image hides the real names everywhere (title included) until the box is ticked. */
async function assertShareNames(page, where) {
  const names = (await page.locator('.podium .n').allInnerTexts()).map((n) => n.trim()).filter(Boolean);
  const leaked = () => page.evaluate((ns) => window.drawn.filter((t) => ns.some((n) => t.includes(n))), names);
  assert(names.length && await page.evaluate(() => window.drawn.some((t) => t.includes('•••'))), `${where}: share image not drawn`);
  assert(!(await leaked()).length, `${where}: names on the share image: ${await leaked()}`);
  await page.locator('.sharecard summary').click();
  await page.locator('.sharecard input[type=checkbox]').check();
  await page.waitForTimeout(300);
  assert((await leaked()).length, `${where}: names missing once asked for`);
}

/** Smallest phone: with a long name and the longest category, the drawing banner leaves the whole canvas on screen. */
async function assertCanvasFits(locale, lang) {
  const file = new URL(`../src/content/data/${lang === 'fr' ? '' : lang + '/'}trait.json`, import.meta.url);
  const category = readFileSync(file, 'utf8').match(/"category":\s*"[^"]*"/g).map((m) => JSON.parse(`{${m}}`).category)
    .sort((a, b) => b.length - a.length)[0];
  const { ctx, page } = await open(locale, { width: 320, height: 640 });
  await page.locator('.gamecard.g-trait').click();
  await click(page, lang === 'fr' ? 'Remplir avec 4 joueurs de démo' : UI[lang].fill);
  await page.locator('.btn.block').last().click(); // "Play <game>"
  await page.locator('.sticky-cta').click(); // deal
  await page.locator('.ticket').waitFor();
  await page.waitForTimeout(800); // saved
  const saved = await page.evaluate(() => localStorage.getItem('complices.intl.v1'));
  const state = JSON.parse(saved);
  for (const p of [...state.players, ...state.trait.t.players]) p.name = 'Anne-Sophie';
  state.trait.t.category = category;
  state.trait.step = 'draw';
  await page.addInitScript((v) => localStorage.setItem('complices.intl.v1', v), JSON.stringify(state));
  await page.reload();
  if (!(await page.locator('.drawer-banner').count())) await page.locator('.gamecard.g-trait').click();
  await page.locator('.drawer-banner').getByText(category).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await shot(page, `i18n-${lang}-trait-long-banner`);
  await page.evaluate(() => scrollTo(0, 0));
  const b = await page.getByTestId('board').boundingBox();
  assert(b.y + b.height <= 640, `${lang} trait: canvas bottom ${Math.round(b.y + b.height)} > 640`);
  await assertFits(page, `${lang} trait long banner`);
  await ctx.close();
}

/** Every game to its end screen; one round where a whole game would not bring a new screen. */
async function rounds(locale, lang) {
  const games = [
    ['ecart', '.paper[role=status] .bigword'],
    ['synchro', '.meter'],
    ['mytho', '.offer'],
    ['meche', '.stack.sticky-cta .btn.pink'],
    ['invites', '.podium'],
    ['trait', '.sharecard'],
    ['coup', '.paper .scores'],
  ];
  for (const [game, done] of games) {
    log(`width 320: ${locale} ${game} to the end`);
    const { ctx, page } = await open(locale, { width: 320, height: 640 }, game === 'meche');
    await page.evaluate(() => {
      window.drawn = [];
      const draw = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...at) { window.drawn.push(String(text)); return draw.call(this, text, ...at); };
    });
    await page.locator(`.gamecard.g-${game}`).click();
    await click(page, UI[lang].fill);
    await page.locator('.btn.block').last().click(); // "Play <game>"
    if (game === 'mytho') await click(page, '5', true);
    await play(page, done, async (screen) => {
      const where = `${lang} ${game} ${screen}`;
      await assertFits(page, where);
      await assertNotSquashed(page, where);
      await assertNoFrench(page, where);
      await assertWholeWords(page, where);
      await shot(page, `i18n-${lang}-${game}-${screen}`);
    });
    if (game === 'mytho') await assertShareNames(page, `${lang} ${game}`);
    await ctx.close();
  }
}

async function main() {
  await ready;
  browser = await chromium.launch();

  for (const [locale, lang] of [['en-US', 'en'], ['pt-PT', 'pt'], ['pt-BR', 'pt'], ['de-DE', 'en'], ['fr-FR', 'fr']]) {
    log(`auto language: ${locale} -> ${lang}`);
    const { ctx, page } = await open(locale);
    await assertHome(page, lang);
    await ctx.close();
  }

  log('picker: choose, persist, back to auto, arrow keys');
  {
    const { ctx, page } = await open('fr-FR');
    const radio = (group, name) => page.getByRole('radiogroup', { name: group }).getByRole('radio', { name, exact: true });
    const checked = async (group, name) => {
      assert(await radio(group, name).getAttribute('aria-checked') === 'true', `radio ${name} not checked`);
      assert(await page.getByRole('radiogroup', { name: group }).locator('[aria-checked=true]').count() === 1, 'one radio must be checked');
    };
    await checked('Langue', 'Auto');
    await radio('Langue', 'English').click();
    await assertHome(page, 'en');
    await checked('Language', 'English');
    await page.waitForTimeout(800);
    await page.reload();
    await assertHome(page, 'en');
    await checked('Language', 'English');
    await radio('Language', 'Auto').click();
    await assertHome(page, 'fr');
    await checked('Langue', 'Auto');
    await radio('Langue', 'Auto').focus();
    for (const [key, group, name, lang] of [['ArrowRight', 'Langue', 'Français', 'fr'], ['ArrowRight', 'Language', 'English', 'en'], ['ArrowRight', 'Idioma', 'Português', 'pt'],
      ['ArrowRight', 'Langue', 'Auto', 'fr'], ['ArrowLeft', 'Idioma', 'Português', 'pt']]) {
      await page.keyboard.press(key);
      await assertHome(page, lang);
      await checked(group, name);
      assert(await radio(group, name).evaluate((el) => el === document.activeElement), `focus did not follow to ${name}`);
    }
    await ctx.close();
  }

  for (const [locale, lang] of [['en-US', 'en'], ['pt-PT', 'pt']]) {
    log(`no French left, screenshots: ${lang}`);
    const { ctx, page } = await open(locale);
    await tour(page, lang, async (screen) => {
      await assertNoFrench(page, `${lang} ${screen}`);
      if (screen !== 'players-empty') await shot(page, `i18n-${lang}-${screen}`);
    });
    log(`no French left: ${lang} pause sheet`);
    await page.locator('.topbar button.back').click();
    await startSynchro(page);
    await page.locator('.topbar button.back').click();
    await page.getByRole('dialog').waitFor();
    await assertNoFrench(page, `${lang} pause sheet`, '[role=dialog]');
    await ctx.close();

    log(`no French content note on the 7 games: ${lang}`);
    const notes = await open(locale);
    await contentNotes(notes.page, lang);
    await notes.ctx.close();

    log(`width 320: ${locale}`);
    const narrow = await open(locale, { width: 320, height: 640 });
    await tour(narrow.page, lang, (screen) => assertFits(narrow.page, `${lang} ${screen}`));
    await narrow.ctx.close();
    await rounds(locale, lang);
  }

  for (const [locale, lang] of [['fr-FR', 'fr'], ['en-US', 'en'], ['pt-PT', 'pt']]) {
    log(`width 320: ${lang} whole canvas under a long drawing banner`);
    await assertCanvasFits(locale, lang);
  }

  for (const [game, to, option] of [['mytho', 'en', 'English'], ['synchro', 'pt', 'Português']]) {
    log(`language switch mid-game: ${game}, fr -> ${to}`);
    const { ctx, page } = await open('fr-FR');
    await page.locator('.gamecard.g-mytho').click();
    await click(page, 'Remplir avec 4 joueurs de démo');
    await click(page, 'Jouer à Mytho');
    if (game === 'mytho') {
      await click(page, 'Lancer la partie');
      await page.getByRole('button', { name: 'On écrit !' }).waitFor();
    } else {
      await page.locator('.topbar button.back').click();
      await startSynchro(page);
    }
    await page.locator('.topbar button.back').click();
    await click(page, 'Pause, retour à l’accueil');
    await page.getByRole('radio', { name: option, exact: true }).click();
    await assertHome(page, to);
    const card = page.locator(`.gamecard.g-${game}`);
    assert((await card.locator('.resume').innerText()).trim().toLowerCase() === UI[to].resume.toLowerCase(), 'no localized resume label');
    await card.click();
    await page.locator('.topbar button.back').waitFor();
    await page.waitForTimeout(500);
    assert(!(await page.getByText(UI[to].crash).count()), 'crash screen after switching language');
    // Still the game in progress, not its setup screen.
    // The word and rule already dealt stay French, and are read as such.
    if (game === 'synchro') await page.locator('.vs').waitFor();
    if (game === 'synchro') assert(await page.locator('.pill[lang=fr]').count() === 1, 'the dealt rule lost its lang="fr"');
    else await page.locator('.paper .q').waitFor();
    await ctx.close();
  }

  await browser.close();
}

let code = 0;
try {
  await main();
  if (errors.length) { console.error('Errors:\n' + errors.join('\n')); code = 1; } else console.log('I18N OK');
} catch (e) {
  console.error(`FAILED at step "${step}":`, e.message.split('\n').slice(0, 6).join('\n'));
  if (errors.length) console.error('Errors:\n' + errors.join('\n'));
  code = 1;
} finally {
  server.kill();
}
process.exit(code);
