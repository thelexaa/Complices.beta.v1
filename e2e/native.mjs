// The native build (NET=native) in Chromium: no online mode, a local game starts, and, with a fake
// Capacitor bridge posing as Android, the native layer is really called (back button, haptics, bars).
// Run after `npm run build:native`.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4187;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', env: { ...process.env, NET: 'native' } });

/** Just enough of what the Android runtime injects for the plugins to talk to it. */
function fakeAndroid() {
  const header = (name, methods, callbacks = []) => ({ name, methods: [...methods.map((m) => ({ name: m, rtype: 'promise' })), ...callbacks.map((m) => ({ name: m, rtype: 'callback' }))] });
  window.calls = [];
  window.listeners = {};
  window.androidBridge = { postMessage() {} };
  window.Capacitor = {
    PluginHeaders: [
      header('App', ['exitApp', 'removeListener'], ['addListener']),
      header('Haptics', ['impact', 'notification', 'vibrate']),
      header('SplashScreen', ['hide']),
      header('StatusBar', ['setBackgroundColor']),
      header('SystemBars', ['setStyle']),
      header('Browser', ['open']),
      header('InAppReview', ['requestReview']),
      header('LocalNotifications', ['requestPermissions', 'cancel', 'schedule']),
    ],
    nativePromise: async (plugin, method, options) => { window.calls.push([plugin + '.' + method, options ?? null]); return method === 'requestPermissions' ? { display: 'granted' } : {}; },
    nativeCallback: (plugin, method, options, callback) => { window.listeners[options.eventName] = callback; return Promise.resolve('1'); },
  };
}

const errors = [];
const click = (page, name) => page.getByRole('button', { name }).first().click();
const none = async (page, name) => assert.equal(await page.getByRole('button', { name }).count(), 0, `« ${name} » must not appear`);

async function main() {
  await new Promise((res, rej) => {
    server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) res(); });
    server.on('exit', (c) => rej(new Error('preview exited ' + c)));
    setTimeout(() => rej(new Error('preview timeout')), 20000);
  });
  const browser = await chromium.launch();
  const open = async (init, url = BASE) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url);
    await page.getByRole('heading', { name: 'Complices' }).waitFor();
    return page;
  };

  console.log('• no online mode, a local game starts');
  let page = await open();
  await none(page, /Rejoindre/);
  await page.screenshot({ path: SHOTS + 'native-home.png', fullPage: true });
  await page.locator('.gamecard.g-mytho').click();
  await click(page, 'Remplir avec 4 joueurs d’exemple');
  await click(page, 'Jouer à Mytho');
  await none(page, /chacun sur son téléphone|Rejoindre/);
  await click(page, 'Lancer la partie');
  await page.getByRole('button', { name: 'On écrit !' }).waitFor();
  // A room link must not lead anywhere.
  page = await open(null, BASE + '#salle-abcd');
  await none(page, /Rejoindre|Entrer dans la salle/);

  console.log('• store: Complices+, restore, fallback prices, error without the store');
  page = await open();
  await page.getByText('by TheLeXaa', { exact: true }).waitFor();
  await click(page, 'Boutique');
  await page.getByRole('heading', { name: 'Complices+' }).waitFor();
  await page.getByRole('button', { name: 'Restaurer mes achats' }).waitFor();
  for (const price of ['14,99 € par an', '2,99 €', '19,99 €']) await page.getByText(price).first().waitFor();
  await none(page, /Ça m’intéresse|mesures|démo/i);
  assert.doesNotMatch(await page.locator('main').innerText(), /bêta|démo|simulé|bientôt|18 \+/i);
  await click(page, 'Essayer Complices+ gratuitement');
  await page.getByRole('alert').filter({ hasText: 'n’a pas abouti' }).waitFor();
  await click(page, 'Restaurer mes achats');
  await page.getByRole('alert').filter({ hasText: 'Restauration impossible' }).waitFor();
  await page.locator('.pack:not(.pass)').first().getByRole('button', { name: 'Acheter' }).click();
  await page.getByRole('alert').filter({ hasText: 'n’a pas abouti' }).waitFor();

  console.log('• no beta, demo or simulation wording in the native bundle');
  // The repository name in the site's address is not interface text.
  const html = readFileSync(new URL('../dist-native/index.html', import.meta.url), 'utf8').replaceAll('Complices.beta.v1', 'Complices');
  // Whole words only ("beta" inside an identifier of a library is not interface text).
  const banned = /(?<![\p{L}\p{N}_])(b[êe]ta|démos?|simulée?s?)(?![\p{L}\p{N}_])/giu;
  assert.deepEqual([...html.matchAll(banned)].map((m) => html.slice(m.index - 40, m.index + 40)), []);
  for (const text of ['Après minuit', 'Ça m’intéresse', 'Mesures de la', 'lien d’invitation']) assert.ok(!html.includes(text), text);

  console.log('• fake Android: splash, bars, back button, haptics');
  page = await open(fakeAndroid, BASE + '?fastfuse');
  const calls = (name) => page.evaluate((n) => window.calls.filter((c) => c[0] === n).map((c) => c[1]), name);
  const called = (name) => page.waitForFunction((n) => window.calls.some((c) => c[0] === n), name);
  const back = () => page.evaluate(() => window.listeners.backButton({ canGoBack: false }));
  await called('SplashScreen.hide');
  await called('SystemBars.setStyle');
  assert.equal((await calls('SystemBars.setStyle')).at(-1).style, 'DARK');
  await page.getByRole('radio', { name: 'Jour' }).click();
  await page.waitForFunction(() => window.calls.filter((c) => c[0] === 'SystemBars.setStyle').at(-1)[1].style === 'LIGHT');
  await page.waitForFunction(() => window.listeners.backButton);
  // Sheet first, then the previous screen.
  await click(page, 'Boutique');
  await page.getByRole('heading', { name: 'Complices+' }).waitFor();
  await back();
  await page.locator('.gamecard.g-mytho').click();
  await click(page, 'Remplir avec 4 joueurs d’exemple');
  await click(page, 'Jouer à Mytho');
  await click(page, 'Débloquer');
  await page.getByRole('dialog').waitFor();
  await page.waitForTimeout(300); // the sheet listens once painted
  await back();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await back();
  await page.locator('.gamecard.g-meche').waitFor();
  // During a game: the pause sheet; on a pass screen: straight home, game kept.
  await page.locator('.gamecard.g-meche').click();
  await click(page, 'Allumer la mèche');
  await back();
  await page.getByRole('dialog', { name: 'Quitter la partie' }).waitFor();
  await page.waitForTimeout(300);
  await back();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.locator('.ticket button:not([disabled])').click();
  await called('Haptics.impact');
  await page.getByText('Boum !').first().waitFor({ timeout: 10000 });
  await called('Haptics.vibrate');
  assert.deepEqual(await calls('Haptics.vibrate'), [{ duration: 400 }]);
  await back();
  await page.locator('.gamecard.g-meche .resume').waitFor();
  // Home: the app quits.
  await back();
  await called('App.exitApp');

  console.log('• legal links, evening reminder');
  const count = async (name) => (await calls(name)).length;
  for (const name of ['Confidentialité', 'Conditions', 'Mentions légales']) {
    const box = await page.getByRole('link', { name }).boundingBox();
    assert.ok(box.height >= 48, name);
  }
  await page.getByRole('link', { name: 'Mentions légales' }).click();
  await called('Browser.open');
  assert.match((await calls('Browser.open'))[0].url, /^https:\/\/.*\/legal\/mentions-legales\.html$/);
  assert.equal(await count('LocalNotifications.requestPermissions'), 0);
  await click(page, 'Me rappeler une soirée');
  assert.equal(await page.getByLabel('Jour').last().inputValue(), '5');
  assert.equal(await page.getByLabel('Heure').inputValue(), '20:00');
  await click(page, 'Programmer le rappel');
  await page.getByText(/Rappel prévu vendredi .*20/).waitFor();
  const [{ notifications: [n] }] = await calls('LocalNotifications.schedule');
  assert.equal(n.isExactNotification, false);
  assert.equal(new Date(n.schedule.at).getDay(), 5);
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + 'native-reminder.png' });
  await click(page, 'Annuler le rappel');
  await page.getByText('Aucun rappel prévu.').waitFor();
  assert.equal(await count('LocalNotifications.cancel'), 2);

  console.log('• paywall in a game: the 24 h pass then Complices+, both visible without scrolling');
  page = await open(fakeAndroid);
  await page.locator('.gamecard.g-mytho').click();
  await click(page, 'Remplir avec 4 joueurs d’exemple');
  await click(page, 'Jouer à Mytho');
  await click(page, 'Débloquer');
  await page.getByRole('dialog').waitFor();
  await page.getByText('pour tout le groupe').first().waitFor();
  await page.waitForTimeout(400);
  const passBox = await page.getByRole('button', { name: /^Tout débloquer ce soir/ }).boundingBox();
  const plusBox = await page.getByRole('button', { name: 'Essayer Complices+ gratuitement' }).boundingBox();
  assert.ok(passBox.y < plusBox.y && plusBox.y + plusBox.height <= 844, `pass ${passBox.y}, plus ${plusBox.y}`);
  await page.screenshot({ path: SHOTS + 'native-paywall.png' });

  console.log('• store rating: on a podium, not in the first session, once');
  const podium = (opens) => `(${fakeAndroid})(); if (!localStorage.getItem('complices.v1')) localStorage.setItem('complices.v1', JSON.stringify({ v: 1, rev: 1, screen: 'invites',
    stats: { opens: ${opens} }, review: { finished: 2, askedAt: 0 },
    invites: { step: 'end', players: [{ id: 'a', name: 'Inès', color: '#ff8a5b' }, { id: 'b', name: 'Hugo', color: '#5ec8ff' }, { id: 'c', name: 'Maya', color: '#c6f168' }], common: [], personal: {}, answers: [], turn: 0, show: [], idx: 0, scores: { a: 3, b: 2, c: 1 } } }));`;
  for (const [opens, expected] of [[0, 0], [1, 1]]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(podium(opens));
    page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE);
    await page.locator('.podium').waitFor();
    await page.waitForTimeout(3500);
    assert.equal(await count('InAppReview.requestReview'), expected, `session ${opens + 1}`);
    if (expected) {
      await page.reload();
      await page.locator('.podium').waitFor();
      await page.waitForTimeout(3500);
      assert.equal(await count('InAppReview.requestReview'), 0, 'not twice within 60 days');
    }
  }
  await browser.close();
}

let code = 0;
try {
  await main();
  assert.deepEqual(errors, []);
  console.log('NATIVE OK');
} catch (e) {
  console.error('FAILED:', e.message, errors.join('\n'));
  code = 1;
} finally {
  server.kill();
}
process.exit(code);
