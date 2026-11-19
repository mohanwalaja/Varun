import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';

const API_TARGET = process.env.API_ORIGIN || 'http://127.0.0.1:3000';

/**
 * Production builds emit static assets only; the Express server mounts them.
 * In `vite dev` the API lives on another origin, so requests are proxied.
 * Anything else (fonts, uploads) is served from the copied public folder.
 */
function apiProxyDevShell() {
  return {
    name: 'astro-sivam-api-proxy',
    apply: 'serve' as const,
    configureServer(server: any) {
      server.middlewares.use((req: any, _res: any, next: any) => {
        if (!fs.existsSync(path.resolve(__dirname, '../public/fonts/fonts.css'))) {
          server.config.logger.warn('public/fonts/fonts.css missing — run `npm run assets`');
        }
        next();
      });
    },
  };
}

export default defineConfig({
  root: path.resolve(__dirname),
  // The repo-level public/ folder holds the self-hosted fonts, the favicon and
  // runtime uploads. Vite copies it into the build so the SPA works offline of
  // the API for static assets.
  publicDir: path.resolve(__dirname, '../public'),
  plugins: [react(), apiProxyDevShell()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@shared': path.resolve(__dirname, '../shared'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: Number(process.env.WEB_PORT || 5173),
    strictPort: true,
    allowedHosts: true,
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: false },
      '/uploads': { target: API_TARGET },
      '/brand': { target: API_TARGET },
      '/fonts': { target: API_TARGET },
    },
  },
  build: {
    outDir: path.resolve(__dirname, '../dist'),
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
});
