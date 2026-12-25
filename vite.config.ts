import { defineConfig, type HtmlTagDescriptor } from 'vite';
/** เฉพาะเว็บหลัก: ติดตั้งลงหน้าจอได้ และโหลดตัวละครพร้อมโค้ด ไม่ต้องรอโค้ดเสร็จก่อน */
const link = (attrs: Record<string, string | boolean>): HtmlTagDescriptor => ({ tag: 'link', attrs, injectTo: 'head' }), meta = (name: string, content: string): HtmlTagDescriptor => ({ tag: 'meta', attrs: { name, content }, injectTo: 'head' });
const site = () => (process.env.VITE_PREVIEW ? [] : [link({ rel: 'manifest', href: './app.webmanifest' }), link({ rel: 'apple-touch-icon', href: './apple-touch-icon.png' }), meta('mobile-web-app-capable', 'yes'), meta('apple-mobile-web-app-capable', 'yes'), meta('apple-mobile-web-app-title', 'เมฆาพันธะ'), meta('apple-mobile-web-app-status-bar-style', 'black-translucent'),
  ...['sword', 'bow', 'fan', 'qin'].map((c) => link({ rel: 'preload', as: 'fetch', href: `./heroes/${c}.glb`, crossorigin: true }))]);
export default defineConfig({
  root: 'client', base: './', plugins: [{ name: 'site-head', transformIndexHtml: site }],
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { host: '127.0.0.1', port: 5199, proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
});
