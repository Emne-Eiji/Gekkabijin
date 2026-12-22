import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...collectFiles(full));
    else out.push(full);
  }
  return out;
}

/**
 * Fills the production build's `dist/sw.js` with the hashed file list and a
 * version derived from that list, so the app-shell cache matches the build
 * exactly and changes with it. The source `public/sw.js` stays readable.
 */
function appShellServiceWorker(): Plugin {
  let outDir = '';
  return {
    name: 'gekkabijin-app-shell-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const swPath = join(outDir, 'sw.js');
      let source: string;
      try {
        source = readFileSync(swPath, 'utf8');
      } catch {
        return;
      }
      // Hosting configuration files (for example `_headers`) are copied to
      // the output for the host, not precached as application shell assets.
      const files = collectFiles(outDir).filter(
        (file) => file !== swPath && !basename(file).startsWith('_'),
      );
      const urls = files.map((file) => `/${relative(outDir, file).split(sep).join('/')}`).sort();
      const hash = createHash('sha256');
      for (const file of files.sort()) {
        hash.update(relative(outDir, file).split(sep).join('/'));
        hash.update(readFileSync(file));
      }
      hash.update(source);
      const version = hash.digest('hex').slice(0, 12);
      source = source
        .replace("'__BUILD_VERSION__'", JSON.stringify(version))
        .replace('/* __BUILD_ASSETS__ */ []', JSON.stringify(urls));
      writeFileSync(swPath, source);
    },
  };
}

export default defineConfig({
  plugins: [react(), appShellServiceWorker()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
  },
});
