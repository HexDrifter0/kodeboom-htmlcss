import { defineConfig } from 'vite';

// The preview script is built on its own, to a fixed path (/preview.js), because it runs
// inside /preview.html (its own CSP: inline styles allowed for the learner, no other scripts).
export default defineConfig({
  publicDir: false,
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: false,
    lib: { entry: 'src/preview.ts', formats: ['iife'], name: 'kbPreview', fileName: () => 'preview.js' },
  },
});
