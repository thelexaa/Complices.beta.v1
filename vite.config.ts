import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  define: {
    __SHARE_URL__: JSON.stringify(process.env.SHARE_URL ?? ''),
    __NET__: JSON.stringify(process.env.NET ?? 'room'),
  },
  plugins: [preact(), viteSingleFile()],
  build: { target: 'es2020', assetsInlineLimit: 100000000, cssCodeSplit: false, outDir: process.env.NET === 'peer' ? 'dist-web' : 'dist' },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: { provider: 'v8', include: ['src/core/**', 'src/net/mythoNet.ts', 'src/store.ts'], reporter: ['text-summary', 'text'] },
  },
});
