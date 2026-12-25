// End-to-end smoke test: plays every game on a phone-sized viewport and an online Mytho round across three tabs.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

// Playwright is preinstalled globally (resolved through require, not ESM).
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
const ready = new Promise((res, rej) => {
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) res(); });
  server.on('exit', (c) => rej(new Error('preview exited ' + c)));
  setTimeout(() => rej(new Error('preview timeout')), 20000);
});

const errors = [];
let step = '';
const log = (s) => { step = s; console.log('•', s); };

async function newPage(ctx, url = BASE, theme) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${step}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g/.test(m.text())) errors.push(`[${step}] console: ${m.text()}`); });
  await page.goto(url);
  if (theme) await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
  return page;
}

// Let entrance animations finish before capturing.
const shot = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: SHOTS + name + '.png', fullPage: true }); };
const click = (page, name, opts = {}) => page.getByRole('button', { name, exact: opts.exact ?? false }).first().click();

async function hold(page) {
  const box = await page.getByTestId('hold').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(60);
  await page.mouse.up();
}

async function passReady(page) {
  await page.locator('.ticket button').click();
}

async function main() {
  await ready;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'fr-FR' });

  /* ---------------- Home & players ---------------- */
  log('home');
  const page = await newPage(ctx);
  await page.getByRole('heading', { name: 'Complices' }).waitFor();
  await shot(page, '01-home-empty');
  // Choosing a game first leads to the players, then straight into that game.
  await page.locator('.gamecard.g-mytho').click();
  await shot(page, '01b-players');
  await click(page, 'Remplir avec 4 joueurs de démo');
  await click(page, 'Jouer à Mytho');

  /* ---------------- Mytho, pass and play ---------------- */
  log('mytho setup');
  await click(page, '5', { exact: true });
  await shot(page, '03-mytho-setup');
  await click(page, 'Lancer la partie');
  for (let round = 0; round < 5; round++) {
    log('mytho round ' + (round + 1));
    await click(page, 'On écrit !');
    for (let i = 0; i < 4; i++) {
      await passReady(page);
      if (round === 0 && i === 0) await shot(page, '04-mytho-write');
      const label = await page.locator('label[for=answer]').innerText();
      const box = page.locator('#answer');
      if (/VRAIE/.test(label)) await box.fill('la vraie réponse ' + round);
      else {
        const lie = page.getByRole('button', { name: 'Mens pour moi' });
        if (await lie.count()) await lie.click(); else await box.fill('mensonge ' + i);
        if (!(await box.inputValue())) await box.fill('mensonge ' + i);
      }
      await click(page, 'Valider en secret');
      // Found the truth by chance: write a lie.
      if (await page.getByRole('alert').count()) { await page.locator('#answer').fill('autre mensonge ' + i); await click(page, 'Valider en secret'); }
    }
    await click(page, 'Passer au vote');
    while (await page.locator('.ticket').count()) {
      await passReady(page);
      if (round === 0) await shot(page, '05-mytho-vote');
      await page.locator('.option:not([disabled])').first().click();
      await click(page, 'Voter en secret');
    }
    let guard = 0;
    while (await page.getByRole('button', { name: 'Réponse suivante' }).count()) {
      if (round === 0 && guard === 0) { await page.waitForTimeout(900); await shot(page, '06-mytho-reveal'); }
      await page.waitForTimeout(500); // human pace: taps closer than 450 ms are ignored on purpose
      await click(page, 'Réponse suivante');
      if (++guard > 20) throw new Error('reveal loop');
    }
    await page.waitForTimeout(500);
    await click(page, 'Voir les points');
    if (round === 0) await shot(page, '07-mytho-scores');
    if (round < 4) await page.getByRole('button', { name: /Manche suivante|Dernière manche/ }).click();
  }
  await click(page, 'Voir le podium');
  await page.waitForTimeout(300);
  await shot(page, '08-mytho-end');
  await click(page, 'Accueil');
  await shot(page, '02-home');

  /* ---------------- Synchro ---------------- */
  log('synchro');
  await page.locator('.gamecard.g-synchro').click();
  await click(page, 'Premier duel');
  await shot(page, '09-synchro-duel');
  await click(page, '3, 2, 1');
  await page.waitForTimeout(1300);
  await shot(page, '10-synchro-count');
  await page.getByRole('heading', { name: 'Même mot ?' }).waitFor({ timeout: 5000 });
  await page.getByPlaceholder(/Mot d/).first().fill('soleil');
  await page.getByPlaceholder(/Mot d/).nth(1).fill('mer');
  await click(page, 'Pas le même');
  await shot(page, '11-synchro-second');
  await click(page, '3, 2, 1');
  await page.getByRole('heading', { name: 'Même mot ?' }).waitFor({ timeout: 5000 });
  await click(page, 'Même mot !');
  await shot(page, '12-synchro-result');
  await click(page, 'Tableau des duos');
  await click(page, 'Accueil');

  /* ---------------- Trait pour Trait ---------------- */
  log('trait');
  await page.locator('.gamecard.g-trait').click();
  await click(page, 'Distribuer les mots');
  for (let i = 0; i < 4; i++) {
    await passReady(page);
    await hold(page);
    if (i === 0) {
      const box = await page.getByTestId('hold').boundingBox();
      await page.mouse.move(box.x + 20, box.y + 20); await page.mouse.down();
      await shot(page, '13-trait-secret');
      await page.mouse.up();
    }
    await click(page, 'J’ai retenu');
  }
  for (let i = 0; i < 8; i++) {
    const b = await page.getByTestId('board').boundingBox();
    const x0 = b.x + 40 + (i * 37) % 250, y0 = b.y + 60 + (i * 53) % 220;
    await page.mouse.move(x0, y0); await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(x0 + k * 9, y0 + Math.sin(k + i) * 30 + k * 4);
    await page.mouse.up();
    if (i === 5) await shot(page, '14-trait-draw');
    await click(page, 'Valider mon trait');
  }
  await page.getByRole('heading', { name: 'Qui est le faussaire ?' }).waitFor();
  await page.locator('.choice-grid .option').first().click();
  await shot(page, '15-trait-reveal');
  if (await page.getByRole('button', { name: 'Raté' }).count()) await click(page, 'Raté', { exact: true });
  else await click(page, 'Voir le résultat');
  await click(page, 'Revoir le dessin');
  await page.waitForTimeout(400);
  await shot(page, '16-trait-result');
  await click(page, 'Accueil');

  /* ---------------- La Mèche (fast fuse on localhost) ---------------- */
  log('meche');
  await page.goto(BASE + '?fastfuse');
  await page.locator('.gamecard.g-meche').click();
  await shot(page, '33-meche-setup');
  await click(page, 'Allumer la mèche');
  for (let r = 0; r < 2; r++) {
    await passReady(page);
    await page.getByRole('button', { name: 'Réponse donnée, je passe' }).waitFor();
    if (r === 0) await shot(page, '34-meche-play');
    for (let k = 0; k < 3 && await page.getByRole('button', { name: 'Réponse donnée, je passe' }).count(); k++) {
      await page.getByRole('button', { name: 'Réponse donnée, je passe' }).click({ timeout: 2000 }).catch(() => {});
    }
    await page.getByText('Boum !').first().waitFor({ timeout: 10000 });
    if (r === 0) await shot(page, '35-meche-boom');
    await page.getByRole('button', { name: /Manche suivante|Voir le résultat/ }).click();
  }
  // Pause from the top bar, then the home screen offers to resume.
  await passReady(page);
  await page.getByRole('button', { name: /Pause/ }).first().click();
  await click(page, 'Pause, retour à l’accueil');
  await page.locator('.gamecard.g-meche .resume').waitFor();
  await shot(page, '36-home-resume');

  /* ---------------- Le Grand Écart ---------------- */
  log('ecart');
  await page.locator('.gamecard.g-ecart').click();
  await shot(page, '37-ecart-setup');
  await click(page, 'Commencer');
  await shot(page, '38-ecart-guess');
  await click(page, 'Pronostic fait');
  await page.getByText('Combien ont choisi A ?').waitFor({ timeout: 8000 });
  await click(page, 'Valider', { exact: true });
  // « Seul contre tous » is skipped unless exactly one voter is alone on a side.
  if (await page.getByRole('button', { name: 'Personne', exact: true }).count()) await click(page, 'Personne', { exact: true });
  await shot(page, '39-ecart-result');
  await page.getByRole('button', { name: /Accueil/ }).first().click();

  /* ---------------- Spécial Invités ---------------- */
  log('invites');
  await page.locator('.gamecard.g-invites').click();
  await shot(page, '17-invites-intro');
  await click(page, 'Répondre aux questions');
  for (let i = 0; i < 4; i++) {
    await passReady(page);
    const inputs = page.locator('input.field');
    for (let k = 0; k < 3; k++) await inputs.nth(k).fill(`réponse ${i}-${k}`);
    await click(page, 'Valider en secret');
  }
  await click(page, 'Lancer le show');
  let n = 0;
  while (await page.getByRole('button', { name: 'Révéler' }).count()) {
    await click(page, 'Révéler');
    if (n === 0) await shot(page, '18-invites-show');
    const who = page.getByRole('button', { name: 'Personne n’a trouvé' });
    if (await who.count()) {
      await page.locator('.choice-grid .ghost').first().click();
      await click(page, 'Valider');
    } else {
      if (n < 6) await shot(page, '19-invites-duel');
      await page.locator('.row .btn').first().click();
    }
    if (++n > 20) throw new Error('show loop');
  }
  await shot(page, '20-invites-end');
  await click(page, 'Accueil');

  /* ---------------- Coup Monté ---------------- */
  log('coup');
  await page.locator('.gamecard.g-coup').click();
  await shot(page, '21-coup-setup');
  await click(page, 'Distribuer les missions');
  for (let i = 0; i < 4; i++) { await passReady(page); await hold(page); await click(page, 'J’ai retenu'); }
  await shot(page, '22-coup-dash');
  await click(page, 'Voir ma mission');
  await page.locator('.choice-grid .option').first().click();
  await passReady(page); await hold(page); await click(page, 'J’ai retenu');
  await click(page, 'Je me suis fait piéger');
  await page.locator('.choice-grid .option').first().click();
  await click(page, 'Oui, je me suis fait avoir');
  await click(page, 'J’accuse');
  await page.locator('.choice-grid .option').first().click();
  await page.locator('.choice-grid .option').first().click();
  await shot(page, '23-coup-accuse');
  await page.locator('.options .option').first().click();
  await click(page, 'Événement flash');
  await click(page, 'Points doubles');
  await shot(page, '24-coup-dash2');
  await click(page, 'Terminer la partie');
  await click(page, 'Terminer maintenant');
  await shot(page, '25-coup-end');
  await click(page, 'Accueil');

  /* ---------------- Shop & paywall ---------------- */
  log('shop');
  await click(page, 'Boutique');
  await shot(page, '26-shop');
  await page.locator('.pack').filter({ hasText: 'Potins & Dossiers' }).getByRole('button', { name: 'Acheter' }).click();
  await click(page, 'Confirmer l’achat');
  await page.locator('.pack').filter({ hasText: 'Potins & Dossiers' }).getByText('Débloqué').waitFor();
  await click(page, 'Accueil');
  await page.locator('.gamecard.g-mytho').click();
  await page.locator('.row').filter({ hasText: 'Famille & fêtes' }).getByRole('button', { name: 'Débloquer' }).click();
  await shot(page, '27-paywall');
  await click(page, 'Plus tard');
  await page.locator('.row').filter({ hasText: 'Potins & Dossiers' }).getByRole('button', { name: 'Activer' }).click();
  await page.getByPlaceholder(/souvenir/).fill('Le plat préféré de {nom} : ___');
  await click(page, 'Ajouter');
  await shot(page, '28-custom-questions');

  /* ---------------- Online Mytho across three tabs ---------------- */
  log('online host');
  // The same-browser demo room (?local): one identity per tab.
  const host = page;
  await host.goto(BASE + '?local');
  if (await host.locator('.gamecard.g-mytho').count()) await host.locator('.gamecard.g-mytho').click();
  await click(host, 'Jouer chacun sur son téléphone');
  await host.getByTestId('room-code').waitFor();
  const code = (await host.getByTestId('room-code').innerText()).trim().toLowerCase();
  await host.locator('#hostname').fill('Inès');
  const guests = [];
  for (const name of ['Hugo', 'Maya']) {
    log('online join ' + name);
    const g = await newPage(ctx, `${BASE}?local#salle-${code}`, name === 'Maya' ? 'dark' : undefined);
    await g.locator('#name').fill(name);
    await click(g, 'Entrer dans la salle');
    guests.push(g);
  }
  await host.getByTestId('lobby').getByText('Maya').waitFor({ timeout: 10000 });
  await guests[1].getByTestId('guest-lobby').getByText('Hugo').waitFor({ timeout: 10000 });
  await shot(host, '29-online-lobby');
  await click(host, 'Insolite');
  await click(host, '5', { exact: true });
  await click(host, 'Lancer la partie');
  log('online write');
  for (const [p, i] of [[host, 0], [guests[0], 1], [guests[1], 2]]) {
    await p.locator('#answer').waitFor({ timeout: 10000 });
    await p.locator('#answer').fill('invention numéro ' + i);
    await click(p, 'Valider en secret');
  }
  await shot(guests[1], '30-online-guest-wait');
  log('online vote');
  for (const p of [host, guests[0], guests[1]]) {
    await p.locator('.option:not([disabled])').first().waitFor({ timeout: 10000 });
    await p.locator('.option:not([disabled])').first().click();
    await click(p, 'Voter en secret');
  }
  log('online reveal');
  await host.getByTestId('reveal').waitFor({ timeout: 10000 });
  await guests[0].getByTestId('reveal').waitFor({ timeout: 10000 });
  await page.waitForTimeout(900);
  await shot(guests[0], '31-online-guest-reveal');
  while (await host.getByRole('button', { name: 'Réponse suivante' }).count()) await click(host, 'Réponse suivante');
  await click(host, 'Voir les points');
  await guests[1].getByRole('heading', { name: 'Les points' }).waitFor({ timeout: 10000 });
  await shot(guests[1], '32-online-guest-scores-dark');

  await browser.close();
}

let code = 0;
try {
  await main();
  if (errors.length) { console.error('Errors:\n' + errors.join('\n')); code = 1; } else console.log('SMOKE OK');
} catch (e) {
  console.error(`FAILED at step "${step}":`, e.message.split('\n').slice(0, 6).join('\n'));
  if (errors.length) console.error('Errors:\n' + errors.join('\n'));
  code = 1;
} finally {
  server.kill();
}
process.exit(code);
