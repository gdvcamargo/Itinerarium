import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' => caminhos relativos: funciona no GitHub Pages (subpasta) e no Artifacts.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 2500,
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
