// Website build (NET=peer): one online Mytho round between three separate browsers,
// connected through a local PeerJS signalling server. Run after `npm run build:web`.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { PeerServer } = require('peer');

const PORT = 4180;
const SIGNAL = 9123;
const BASE = `http://localhost:${PORT}/`;
const Q = `?peerhost=127.0.0.1:${SIGNAL}`;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const signal = PeerServer({ port: SIGNAL, path: '/', host: '127.0.0.1' });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', 'dist-web', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
const ready = new Promise((res, rej) => {
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) res(); });
  server.on('exit', (c) => rej(new Error('preview exited ' + c)));
  setTimeout(() => rej(new Error('preview timeout')), 20000);
});

const errors = [];
let step = '';
const log = (s) => { step = s; console.log('•', s); };
const click = (page, name) => page.getByRole('button', { name }).first().click();
const shot = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: SHOTS + name + '.png', fullPage: true }); };

async function main() {
  await ready;
  // Same-machine WebRTC needs real local candidates instead of mDNS names.
  const browser = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const open = async (url) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'fr-FR' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[${step}] pageerror: ${e.message}`));
    await page.goto(url);
    return page;
  };

  log('host opens a room');
  const host = await open(BASE + Q);
  await host.locator('.gamecard.g-mytho').click();
  await click(host, 'Remplir avec 4 joueurs de démo');
  await click(host, 'Jouer à Mytho');
  await click(host, 'Jouer chacun sur son téléphone');
  await host.getByTestId('room-code').waitFor();
  const code = (await host.getByTestId('room-code').innerText()).trim().toLowerCase();
  await host.locator('#hostname').fill('Inès');
  await host.getByText('Connecté.').waitFor({ timeout: 15000 });

  const guests = [];
  for (const name of ['Hugo', 'Maya']) {
    log('guest joins: ' + name);
    const g = await open(`${BASE}${Q}#salle-${code}`);
    await g.locator('#name').fill(name);
    await click(g, 'Entrer dans la salle');
    guests.push(g);
  }
  await host.getByTestId('lobby').getByText('Maya').waitFor({ timeout: 20000 });
  await host.getByTestId('lobby').getByText('Hugo').waitFor({ timeout: 20000 });

  log('guest reloads and comes back');
  await guests[0].reload();
  await guests[0].getByTestId('guest-lobby').getByText('Maya').waitFor({ timeout: 20000 });
  await host.getByTestId('lobby').getByText('Hugo').waitFor({ timeout: 20000 });
  await shot(host, '40-web-lobby');

  log('play a round');
  await click(host, 'Insolite');
  await host.getByRole('button', { name: '5', exact: true }).click();
  await click(host, 'Lancer la partie');
  for (const [p, i] of [[host, 0], [guests[0], 1], [guests[1], 2]]) {
    await p.locator('#answer').waitFor({ timeout: 15000 });
    await p.locator('#answer').fill('invention numéro ' + i);
    await click(p, 'Valider en secret');
  }
  for (const p of [host, guests[0], guests[1]]) {
    await p.locator('.option:not([disabled])').first().waitFor({ timeout: 15000 });
    await p.locator('.option:not([disabled])').first().click();
    await click(p, 'Voter en secret');
  }
  await guests[1].getByTestId('reveal').waitFor({ timeout: 15000 });
  await shot(guests[1], '41-web-guest-reveal');
  while (await host.getByRole('button', { name: 'Réponse suivante' }).count()) await click(host, 'Réponse suivante');
  await click(host, 'Voir les points');
  // The app saves at most 250 ms after a change (and at once when the page is hidden).
  await host.waitForTimeout(1000);
  await guests[0].getByRole('heading', { name: 'Les points' }).waitFor({ timeout: 15000 });

  log('host opens the app in a new tab and is still a player');
  const tab = await host.context().newPage();
  tab.on('pageerror', (e) => errors.push(`[${step}] pageerror: ${e.message}`));
  await tab.goto(BASE + Q);
  await tab.getByRole('heading', { name: 'Les points' }).waitFor({ timeout: 15000 })
    .catch(async (e) => { throw new Error(e.message.split('\n')[0] + ' ; écran : ' + (await tab.locator('main').innerText()).slice(0, 160).replace(/\n/g, ' | ')); });
  await tab.waitForTimeout(2000);
  if (await tab.getByText('Cette partie a commencé sans toi').count()) throw new Error('host lost its seat in a second tab');

  log('browser back during a game goes home and never leaves the app');
  const back = await open(BASE + Q);
  await back.locator('.gamecard.g-synchro').click();
  await click(back, 'Remplir avec 4 joueurs de démo');
  await click(back, 'Jouer à Synchro');
  await back.locator('h1', { hasText: 'Synchro' }).waitFor();
  await back.goBack();
  await back.getByRole('button', { name: 'Boutique' }).waitFor({ timeout: 5000 });
  if (!back.url().startsWith(BASE)) throw new Error('back left the app: ' + back.url());
  await browser.close();
}

let exit = 0;
try {
  await main();
  if (errors.length) { console.error('Errors:\n' + errors.join('\n')); exit = 1; } else console.log('WEB OK');
} catch (e) {
  console.error(`FAILED at step "${step}":`, e.message.split('\n').slice(0, 6).join('\n'));
  if (errors.length) console.error('Errors:\n' + errors.join('\n'));
  exit = 1;
} finally {
  server.kill();
  signal.close?.();
}
process.exit(exit);
