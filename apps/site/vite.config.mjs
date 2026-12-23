import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Two static pages: Arabic at / and English at /en/ (written by scripts/pages.mjs).
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        ar: resolve(import.meta.dirname, 'index.html'),
        en: resolve(import.meta.dirname, 'en/index.html'),
      },
    },
  },
});
