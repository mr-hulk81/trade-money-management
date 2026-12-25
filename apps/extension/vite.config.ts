import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({ build: { rollupOptions: { input: { sidepanel: resolve(import.meta.dirname, 'sidepanel.html'), 'service-worker': resolve(import.meta.dirname, 'src/service-worker.ts') }, output: { entryFileNames: '[name].js' } } } });
