import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  define: { __SHARE_URL__: JSON.stringify(process.env.SHARE_URL ?? '') },
  plugins: [preact(), viteSingleFile()],
  build: { target: 'es2020', assetsInlineLimit: 100000000, cssCodeSplit: false },
  test: { include: ['tests/**/*.test.ts'] },
});
