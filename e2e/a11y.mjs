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
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-FR' });
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await audit(page, `${theme}: accueil vide`);
    // Beta only: a build with BETA=0 has no feedback.
    if (await page.getByRole('button', { name: 'Donner mon avis' }).count()) {
      await click(page, 'Donner mon avis');
      await page.getByRole('radio', { name: '4', exact: true }).click();
      await page.locator('#fb-text').fill('Test');
      await audit(page, `${theme}: feuille avis`);
      await click(page, 'Enregistrer');
      await page.getByRole('button', { name: 'Effacer mes avis' }).click();
      await audit(page, `${theme}: feuille avis, effacement`);
      await click(page, 'Oui, effacer');
      await click(page, 'Fermer');
    }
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

    // A sheet open over a game (pause or abandon), then back to the settings.
    await page.getByRole('button', { name: /Pause/ }).first().click();
    await audit(page, `${theme}: feuille Pause`);
    if (await page.getByRole('button', { name: 'Signaler un texte' }).count()) {
      await click(page, 'Signaler un texte');
      await audit(page, `${theme}: feuille signaler un texte`);
      await click(page, 'Fermer');
    }
    await page.getByRole('button', { name: 'Abandonner la partie' }).click();

    // Mytho: a verdict stamp, then the podium (5 rounds, 4 players).
    await page.getByRole('button', { name: '5', exact: true }).click();
    await click(page, 'Lancer la partie');
    for (let round = 0; round < 5; round++) {
      await click(page, 'On écrit !');
      for (let i = 0; i < 4; i++) {
        await page.locator('.ticket button').click();
        const label = await page.locator('label[for=answer]').innerText();
        await page.locator('#answer').fill(/VRAIE/.test(label) ? 'la vraie réponse ' + round : 'mensonge ' + i);
        await click(page, 'Valider en secret');
        if (await page.getByRole('alert').count()) { await page.locator('#answer').fill('autre mensonge ' + i); await click(page, 'Valider en secret'); }
      }
      await click(page, 'Passer au vote');
      while (await page.locator('.ticket').count()) {
        await page.locator('.ticket button').click();
        await page.locator('.option:not([disabled])').first().click();
        await click(page, 'Voter en secret');
      }
      let first = true;
      while (await page.getByRole('button', { name: 'Réponse suivante' }).count()) {
        if (round === 0 && first) await audit(page, `${theme}: mytho tampon`);
        first = false;
        await page.waitForTimeout(500);
        await click(page, 'Réponse suivante');
      }
      await page.waitForTimeout(500);
      await click(page, 'Voir les points');
      if (round < 4) await page.getByRole('button', { name: /Manche suivante|Dernière manche/ }).click();
    }
    await click(page, 'Voir le podium');
    await audit(page, `${theme}: mytho podium`);
    await click(page, 'Accueil');

    // La Mèche in play (normal fuse), with its sheet, then the boom screen (fast fuse).
    await page.locator('.gamecard.g-meche').click();
    await click(page, 'Allumer la mèche');
    await page.locator('.ticket button').click();
    await page.getByRole('button', { name: 'Réponse donnée, je passe' }).waitFor();
    await audit(page, `${theme}: mèche en jeu`);
    await page.getByRole('button', { name: /Pause/ }).first().click();
    await page.getByRole('button', { name: 'Abandonner la partie' }).click();
    await page.goto(BASE + '?fastfuse');
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    // The app resumes on the screen it was left on (the Mèche settings).
    if (await page.locator('.gamecard.g-meche').count()) await page.locator('.gamecard.g-meche').click();
    await click(page, 'Allumer la mèche');
    await page.locator('.ticket button').click();
    await page.getByText('Boum !').first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(1400);
    const focused = await page.evaluate(() => document.activeElement?.textContent ?? '');
    if (!/Manche suivante|Voir le résultat/.test(focused)) { console.error('BOUM: the focus did not reach the armed button'); failed = true; }
    await audit(page, `${theme}: mèche boum`);
    await ctx.close();
  }
  await browser.close();
} catch (e) {
  console.error('A11Y RUN FAILED:', e.message.split('\n').slice(0, 6).join(' / '));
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
