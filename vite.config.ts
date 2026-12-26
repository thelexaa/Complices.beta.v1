import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import type { HtmlTagDescriptor, Plugin } from 'vite';

/**
 * Content files keep editorial QA fields (proof quotes, sample answers, vote tests, drawing hints…)
 * so tests/content.test.ts can check them. The app never shows them: drop them from the build.
 */
const QA_FIELDS: Record<string, string[]> = {
  'faits.json': ['quote', 'checkedAt', 'theme', 'difficulty'],
  'potins.json': ['theme'],
  'invites.json': ['theme'],
  'meche.json': ['sample', 'size', 'theme'],
  'ecart.json': ['votes', 'theme'],
  'synchro.json': ['difficulty', 'theme'],
  'trait.json': ['features', 'difficulty'],
  'coup.json': ['kind'],
};

function stripContentQa(): Plugin {
  const strip = (node: unknown, keys: string[]): unknown => {
    if (Array.isArray(node)) return node.map((n) => strip(n, keys));
    if (node && typeof node === 'object') {
      return Object.fromEntries(Object.entries(node).filter(([k]) => !keys.includes(k)).map(([k, v]) => [k, strip(v, keys)]));
    }
    return node;
  };
  return {
    name: 'strip-content-qa',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      const m = /\/src\/content\/data\/(?:[a-z]{2}\/)?([a-z]+\.json)$/.exec(id.split('?')[0]);
      if (!m || !QA_FIELDS[m[1]]) return null;
      return { code: JSON.stringify(strip(JSON.parse(code), QA_FIELDS[m[1]])), map: null };
    },
  };
}

/** GitHub Pages build only: link previews (Open Graph), install as an app (manifest), home screen icon. */
function webMeta(): Plugin {
  // The beta lives in /beta/ under its own name, and is not indexed: nobody must take it for the real site.
  const beta = process.env.BETA !== '0';
  const site = 'https://thelexaa.github.io/Complices.beta.v1/' + (beta ? 'beta/' : '');
  const name = beta ? 'Complices Beta FR·EN·PT' : 'Complices';
  const title = beta ? name : 'Complices, jeux de soirée';
  const desc = (beta ? name + ', version de test. ' : '') + '7 jeux de soirée sur un seul téléphone qu’on se passe : bluff, dilemmes, dessin, missions secrètes. Gratuit, sans compte.';
  let outDir = '';
  return {
    name: 'web-meta',
    apply: () => process.env.NET === 'peer',
    configResolved: (c) => { outDir = resolve(c.root, c.build.outDir); },
    closeBundle() {
      if (!beta) return;
      const file = resolve(outDir, 'manifest.webmanifest');
      const manifest = JSON.parse(readFileSync(file, 'utf8'));
      writeFileSync(file, JSON.stringify({ ...manifest, name, short_name: 'Complices Beta', description: desc }, null, 2) + '\n');
      // The legal pages are static files copied from public/: keep search engines off these copies too.
      const legal = resolve(outDir, 'legal');
      for (const page of readdirSync(legal).filter((f) => f.endsWith('.html'))) {
        const path = resolve(legal, page);
        writeFileSync(path, readFileSync(path, 'utf8').replace('<head>', '<head>\n<meta name="robots" content="noindex">'));
      }
    },
    transformIndexHtml: (html): { html: string; tags: HtmlTagDescriptor[] } => ({ html: html.replace(/<title>.*<\/title>/, `<title>${title}</title>`), tags: [
      ...(beta ? [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' } as HtmlTagDescriptor] : []),
      ...[
        ['og:type', 'website'], ['og:locale', 'fr_FR'], ['og:site_name', name], ['og:title', title],
        ['og:description', desc], ['og:url', site], ['og:image', site + 'og.jpg'], ['og:image:width', '1200'],
        ['og:image:height', '630'], ['og:image:alt', 'Logo Complices : deux disques de lumière qui se croisent'],
      ].map(([property, content]): HtmlTagDescriptor => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' })),
      { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
      { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './apple-touch-icon.png' }, injectTo: 'head' },
    ] }),
  };
}

/** Shown in the beta feedback export: the APK's version name, else package version and commit (or build date). */
function buildId(): string {
  if (process.env.VERSION_NAME) return process.env.VERSION_NAME;
  const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  let commit = '';
  try { commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a git checkout */ }
  return `${version} (${commit || new Date().toISOString().slice(0, 10)})`;
}

export default defineConfig({
  define: {
    __BUILD__: JSON.stringify(buildId()),
    __SHARE_URL__: JSON.stringify(process.env.SHARE_URL ?? ''),
    __NET__: JSON.stringify(process.env.NET ?? 'room'),
    // Beta branch (beta/i18n): purchases stay simulated in every build, beta wording everywhere.
    __BETA__: JSON.stringify(process.env.BETA !== '0'),
  },
  plugins: [stripContentQa(), webMeta(), preact(), viteSingleFile()],
  build: { target: 'es2020', assetsInlineLimit: 100000000, cssCodeSplit: false, outDir: process.env.NET === 'peer' ? 'dist-web' : process.env.NET === 'native' ? 'dist-native' : 'dist' },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/core/**', 'src/net/mythoNet.ts', 'src/store.ts', 'src/feedback.ts'], reporter: ['text-summary', 'text'] },
  },
});
