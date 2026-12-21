import { defineConfig } from 'vite';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const rootDir = process.cwd();
const MIME: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
};

/** Serves the canonical /data and /assets folders from the project root during `vite dev`. */
function rootStatic() {
  return {
    name: 'pixel-escape-root-static',
    configureServer(server: { middlewares: { use: (fn: (req: any, res: any, next: () => void) => void) => void } }) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url || '').split('?')[0] || '';
        if (!url.startsWith('/data/') && !url.startsWith('/assets/')) return next();
        const clean = normalize(url).replace(/^([/\\])+/, '');
        const file = resolve(join(rootDir, clean));
        const base = resolve(join(rootDir, url.startsWith('/data/') ? 'data' : 'assets'));
        if (!file.startsWith(base) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.statusCode = 200;
        res.setHeader('Content-Type', MIME[extname(file)] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        createReadStream(file).pipe(res);
      });
    },
  };
}

export default defineConfig({
  root: 'client',
  publicDir: false,
  plugins: [rootStatic()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${process.env.API_PORT || 3000}`,
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      input: 'client/index.html',
    },
  },
});
