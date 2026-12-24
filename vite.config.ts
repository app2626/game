import { defineConfig } from 'vite';
export default defineConfig({
  root: 'client', base: './',
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { host: '127.0.0.1', port: 5199, proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
});
