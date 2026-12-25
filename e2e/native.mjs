// The native build (NET=native) in Chromium: no online mode, a local game starts, and, with a fake
// Capacitor bridge posing as Android, the native layer is really called (back button, haptics, bars).
// Run after `npm run build:native`.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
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
    ],
    nativePromise: async (plugin, method, options) => { window.calls.push([plugin + '.' + method, options ?? null]); return {}; },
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
  await click(page, 'Remplir avec 4 joueurs de démo');
  await click(page, 'Jouer à Mytho');
  await none(page, /chacun sur son téléphone|Rejoindre/);
  await click(page, 'Lancer la partie');
  await page.getByRole('button', { name: 'On écrit !' }).waitFor();
  // A room link must not lead anywhere.
  page = await open(null, BASE + '#salle-abcd');
  await none(page, /Rejoindre|Entrer dans la salle/);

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
  await page.locator('.pack').first().getByRole('button', { name: 'Acheter' }).click();
  await page.waitForTimeout(300); // the sheet listens once painted
  await back();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await back();
  await page.locator('.gamecard.g-meche').waitFor();
  // During a game: the pause sheet; on a pass screen: straight home, game kept.
  await page.locator('.gamecard.g-meche').click();
  await click(page, 'Remplir avec 4 joueurs de démo');
  await click(page, 'Jouer à La Mèche');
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
