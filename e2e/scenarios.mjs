// Edge cases found by the adversarial review: reloads on secret screens, double taps,
// pause and resume, corrupted saves, two tabs, interruptions, landscape, offline.
// Run after `npm run build`.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = 4183;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((res, rej) => {
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) res(); });
  server.on('exit', (c) => rej(new Error('preview exited ' + c)));
  setTimeout(() => rej(new Error('preview timeout')), 20000);
});

const results = [];
const errors = [];
const click = (page, name, exact = false) => page.getByRole('button', { name, exact }).first().click();
const browser = await chromium.launch();

async function fresh(viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, locale: 'fr-FR' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE);
  return { ctx, page };
}

async function withPlayers(page, game = 'mytho') {
  await page.locator(`.gamecard.g-${game}`).click();
  await click(page, 'Remplir avec 4 joueurs de démo');
  await page.getByRole('button', { name: /^Jouer à/ }).click();
}

async function scenario(name, fn) {
  try { await fn(); results.push(['OK', name]); } catch (e) { results.push(['ÉCHEC', name + ' : ' + e.message.split('\n')[0]]); }
}

await scenario('La Mèche : la mèche ne brûle pas pendant la question « pause ? »', async () => {
  const { ctx, page } = await fresh();
  await page.goto(BASE + '?fastfuse'); // 15 to 45 s of fuse burn in 0.6 to 1.8 s
  await withPlayers(page, 'meche');
  await click(page, 'Allumer la mèche');
  await page.locator('.ticket button:not([disabled])').click();
  await page.locator('.topbar button.back').click();
  await page.waitForTimeout(3000);
  if (await page.getByText('Boum !').count()) throw new Error('la mèche a brûlé pendant la pause');
  await click(page, 'Continuer à jouer');
  await page.getByText('Boum !').first().waitFor({ timeout: 5000 });
  await ctx.close();
});

await scenario('Rechargement sur un écran secret : retour au ticket « Passe le téléphone »', async () => {
  const { ctx, page } = await fresh();
  await withPlayers(page);
  await click(page, 'Lancer la partie');
  await click(page, 'On écrit !');
  await page.locator('.ticket button').click();
  await page.locator('#answer').waitFor();
  await page.waitForTimeout(400);
  await page.reload();
  await page.locator('.ticket').waitFor({ timeout: 5000 });
  if (await page.locator('#answer').count()) throw new Error('écran secret affiché après rechargement');
  await ctx.close();
});

await scenario('Double appui : le ticket du joueur suivant ne se passe pas tout seul', async () => {
  const { ctx, page } = await fresh();
  await withPlayers(page);
  await click(page, 'Lancer la partie');
  await click(page, 'On écrit !');
  await page.locator('.ticket button').click();
  await page.locator('#answer').fill('un mensonge');
  const btn = page.getByRole('button', { name: 'Valider en secret' });
  const box = await btn.boundingBox();
  // A real double tap: the second tap lands on the new ticket, which must not be armed yet.
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(100);
  if (!(await page.locator('.ticket').count())) throw new Error('le ticket a été sauté ; écran : ' + (await page.locator('main').innerText()).slice(0, 120).replace(/\n/g, ' | '));
  await ctx.close();
});

await scenario('Double appui sur « Réponse suivante » : aucune carte sautée', async () => {
  const { ctx, page } = await fresh();
  await withPlayers(page);
  await click(page, '5', true);
  await click(page, 'Lancer la partie');
  await click(page, 'On écrit !');
  for (let i = 0; i < 4; i++) {
    await page.locator('.ticket button').click();
    const label = await page.locator('label[for=answer]').innerText();
    await page.locator('#answer').fill(/VRAIE/.test(label) ? 'la vérité vraie' : 'mensonge unique ' + i);
    await click(page, 'Valider en secret');
    if (await page.getByRole('alert').count()) { await page.locator('#answer').fill('autre mensonge ' + i); await click(page, 'Valider en secret'); }
  }
  await click(page, 'Passer au vote');
  // Everyone votes for a lie, so several cards are revealed.
  while (await page.locator('.ticket').count()) {
    await page.locator('.ticket button').click();
    const opts = page.locator('.option:not([disabled])');
    const n = await opts.count();
    let picked = false;
    for (let k = 0; k < n && !picked; k++) {
      if (!/vérité vraie|alimentation|tête|lait|1911|38/.test(await opts.nth(k).innerText())) { await opts.nth(k).click(); picked = true; }
    }
    if (!picked) await opts.first().click();
    await click(page, 'Voter en secret');
  }
  const next = page.getByRole('button', { name: 'Réponse suivante' });
  if (await next.count()) {
    await next.dblclick();
    await page.waitForTimeout(200);
    const counter = await page.locator('.counter').innerText();
    if (!/Révélation 2 sur/.test(counter)) throw new Error('compteur après double appui : ' + counter);
  }
  await ctx.close();
});

await scenario('Pause puis reprise depuis l’accueil, sans perdre la partie', async () => {
  const { ctx, page } = await fresh();
  await withPlayers(page, 'coup');
  await click(page, 'Distribuer les missions');
  // Even from the "pass the phone" ticket, the group can pause.
  await click(page, 'Pause, retour à l’accueil');
  await page.locator('.gamecard.g-coup .resume').waitFor();
  await page.locator('.gamecard.g-coup').click();
  await page.locator('.ticket').waitFor();
  await ctx.close();
});

await scenario('Sauvegarde corrompue : écran de secours puis retour à l’accueil', async () => {
  const { ctx, page: first } = await fresh();
  await first.evaluate(() => localStorage.setItem('complices.intl.v1', JSON.stringify({
    v: 1, screen: 'mytho', players: [{ id: 'p1', name: 'A', color: '#000' }],
    mytho: { step: 'intro', mode: 'melange', packs: ['free'], total: 5, order: [], turn: 0, note: null, rev: 0, game: { players: null, round: { question: null } } },
  })));
  // Open in a new tab: reloading would make the app save its own state over the injected one.
  const page = await ctx.newPage();
  page.on('pageerror', () => {});
  await page.goto(BASE);
  await page.getByText('Cet écran a planté').waitFor({ timeout: 5000 });
  await click(page, 'Revenir à l’accueil');
  await page.getByRole('heading', { name: 'Complices' }).waitFor();
  await page.evaluate(() => localStorage.setItem('complices.intl.v1', '{pas du json'));
  const third = await ctx.newPage();
  await third.goto(BASE);
  await third.getByRole('heading', { name: 'Complices' }).waitFor();
  errors.length = 0; // the crash above is intentional
  await ctx.close();
});

await scenario('Prénom en double refusé, prénom avec emoji non coupé', async () => {
  const { ctx, page } = await fresh();
  await page.locator('.gamecard.g-synchro').click();
  const input = page.getByLabel('Prénom du joueur');
  await input.fill('Léa'); await input.press('Enter');
  await input.fill('léa'); await input.press('Enter');
  await page.getByText('Ce prénom est déjà pris').waitFor();
  await input.fill('🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉'); await input.press('Enter');
  const chips = await page.locator('.chip').allInnerTexts();
  if (chips.length !== 2) throw new Error('chips : ' + chips.join(','));
  if (chips.some((c) => c.includes('\ufffd'))) throw new Error('emoji coupé');
  await ctx.close();
});

await scenario('Secret masqué dès que la page perd le focus (appel, autre appli)', async () => {
  const { ctx, page } = await fresh();
  await withPlayers(page, 'trait');
  await click(page, 'Distribuer les mots');
  await page.locator('.ticket button').click();
  const hold = page.getByTestId('hold');
  const b = await hold.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => document.querySelector('[data-testid=hold]')?.getAttribute('aria-pressed') === 'true');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(100);
  const pressed = await hold.getAttribute('aria-pressed');
  await page.mouse.up();
  if (pressed !== 'false') throw new Error('secret encore visible');
  await ctx.close();
});

await scenario('Deux onglets : le second reprend la partie du premier au lieu de l’écraser', async () => {
  const { ctx, page } = await fresh();
  await withPlayers(page);
  const other = await ctx.newPage();
  await other.goto(BASE);
  await click(page, 'Lancer la partie');
  await other.waitForTimeout(800);
  await other.getByRole('button', { name: /Accueil/ }).first().click().catch(() => {});
  await other.locator('.gamecard.g-mytho .resume').waitFor({ timeout: 5000 });
  await ctx.close();
});

await scenario('Paysage : le dessin tient dans l’écran', async () => {
  const { ctx, page } = await fresh({ width: 844, height: 390 });
  await withPlayers(page, 'trait');
  await click(page, 'Distribuer les mots');
  for (let i = 0; i < 4; i++) {
    await page.locator('.ticket button').click();
    const hold = page.getByTestId('hold');
    // The screen resets its scroll after rendering: measure the hold once it has settled.
    await page.waitForTimeout(250);
    await page.evaluate(() => window.scrollTo(0, 0));
    const b = await hold.boundingBox();
    await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down(); await page.waitForTimeout(50); await page.mouse.up();
    await page.getByRole('button', { name: /J’ai retenu/ }).click();
  }
  const box = await page.getByTestId('board').boundingBox();
  await page.screenshot({ path: SHOTS + '50-landscape-draw.png' });
  if (box.height > 390 * 0.8) throw new Error('canvas trop haut : ' + Math.round(box.height));
  await ctx.close();
});

await scenario('Hors ligne après chargement : une manche de Synchro se joue', async () => {
  const { ctx, page } = await fresh();
  await withPlayers(page, 'synchro');
  await ctx.setOffline(true);
  await click(page, 'Premier duel');
  await click(page, '3, 2, 1');
  await page.getByRole('heading', { name: 'Même mot ?' }).waitFor({ timeout: 6000 });
  await click(page, 'Même mot !');
  await page.getByText('Synchro !').waitFor();
  await ctx.close();
});

await browser.close();
server.kill();
for (const [s, n] of results) console.log(`${s}  ${n}`);
const failed = results.filter(([s]) => s !== 'OK').length;
if (errors.length) console.log('Erreurs de page :\n' + errors.join('\n'));
console.log(`SCÉNARIOS : ${results.length - failed}/${results.length} OK`);
process.exit(failed || errors.length ? 1 : 0);
