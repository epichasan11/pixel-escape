// Bundles the Cloudflare Worker (Express-kompatible API auf D1) für Sites.
import { build } from 'esbuild';
import { statSync } from 'node:fs';

try {
  await build({
    entryPoints: ['worker/index.js'],
    outfile: 'worker-dist/worker.js',
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    minify: false,
    sourcemap: false,
    alias: { crypto: './scripts/worker-crypto-shim.js' },
    logLevel: 'warning',
  });
  const bytes = statSync('worker-dist/worker.js').size;
  console.log(`worker-dist/worker.js  ${(bytes / 1024).toFixed(1)} KiB`);
} catch (error) {
  console.error('Worker build failed:', error?.message || error);
  process.exit(1);
}
