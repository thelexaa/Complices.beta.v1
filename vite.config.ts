import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import type { Plugin } from 'vite';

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
      const m = /\/src\/content\/data\/([a-z]+\.json)$/.exec(id.split('?')[0]);
      if (!m || !QA_FIELDS[m[1]]) return null;
      return { code: JSON.stringify(strip(JSON.parse(code), QA_FIELDS[m[1]])), map: null };
    },
  };
}

export default defineConfig({
  define: {
    __SHARE_URL__: JSON.stringify(process.env.SHARE_URL ?? ''),
    __NET__: JSON.stringify(process.env.NET ?? 'room'),
  },
  plugins: [stripContentQa(), preact(), viteSingleFile()],
  build: { target: 'es2020', assetsInlineLimit: 100000000, cssCodeSplit: false, outDir: process.env.NET === 'peer' ? 'dist-web' : 'dist' },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/core/**', 'src/net/mythoNet.ts', 'src/store.ts'], reporter: ['text-summary', 'text'] },
  },
});
