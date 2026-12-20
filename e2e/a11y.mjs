// Accessibility audit (axe-core) of the main screens, light and dark theme, phone viewport.
// Run after `npm run build`. Exits 1 on serious or critical violations.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');

const PORT = 4182;
const BASE = `http://localhost:${PORT}/`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((res, rej) => {
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) res(); });
  server.on('exit', (c) => rej(new Error('preview exited ' + c)));
  setTimeout(() => rej(new Error('preview timeout')), 20000);
});

const results = [];
async function audit(page, name) {
  await page.waitForTimeout(500);
  await page.addScriptTag({ path: AXE });
  const r = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const out = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] });
    return out.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') }));
  });
  results.push({ name, violations: r });
}

const click = (page, name) => page.getByRole('button', { name }).first().click();
let failed = false;
try {
  const browser = await chromium.launch();
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await audit(page, `${theme}: accueil vide`);
    await page.locator('.gamecard.g-synchro').click();
    await audit(page, `${theme}: joueurs`);
    await click(page, 'Remplir avec 4 joueurs de démo');
    await click(page, 'Jouer à Synchro');
    await page.getByRole('button', { name: /Accueil/ }).first().click();
    await audit(page, `${theme}: accueil`);
    for (const g of ['mytho', 'meche', 'ecart', 'synchro', 'trait', 'invites', 'coup']) {
      await page.locator(`.gamecard.g-${g}`).click();
      await audit(page, `${theme}: réglages ${g}`);
      await page.getByRole('button', { name: /Accueil/ }).first().click();
    }
    await page.locator('.gamecard.g-mytho').click();
    await click(page, 'Lancer la partie');
    await audit(page, `${theme}: mytho question`);
    await click(page, 'On écrit !');
    await audit(page, `${theme}: écran passe le téléphone`);
    await page.locator('.ticket button').click();
    await audit(page, `${theme}: mytho écriture`);
    await ctx.close();
  }
  await browser.close();
} catch (e) {
  console.error('A11Y RUN FAILED:', e.message.split('\n')[0]);
  failed = true;
} finally {
  server.kill();
}

const counts = {};
for (const r of results) for (const v of r.violations) {
  const k = `${v.impact} ${v.id}: ${v.help}`;
  counts[k] ??= { screens: [], nodes: 0, sample: v.sample };
  counts[k].screens.push(r.name);
  counts[k].nodes += v.nodes;
}
const keys = Object.keys(counts).sort();
if (!keys.length) console.log('A11Y: aucune violation');
for (const k of keys) console.log(`${k}\n   ${counts[k].nodes} éléments, ${counts[k].screens.length} écrans (ex. ${counts[k].screens[0]} ; ${counts[k].sample})`);
const blocking = keys.filter((k) => /^(serious|critical) /.test(k));
console.log(`A11Y écrans audités : ${results.length}, violations graves : ${blocking.length}`);
process.exit(failed || blocking.length ? 1 : 0);
