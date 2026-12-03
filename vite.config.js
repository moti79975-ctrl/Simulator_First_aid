import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function offlinePwaManifestPlugin() {
  return {
    name: 'offline-pwa-manifest-plugin',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(distDir)) return;

      const assets = ['./', './index.html', './manifest.webmanifest', './icon.svg'];
      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        const files = fs.readdirSync(assetsDir).sort();
        for (const f of files) {
          if (f.endsWith('.js') || f.endsWith('.css') || f.endsWith('.svg') || f.endsWith('.png')) {
            assets.push(`./assets/${f}`);
          }
        }
      }

      const versionHash = crypto
        .createHash('sha1')
        .update(assets.join('|'))
        .digest('hex')
        .slice(0, 10);

      fs.writeFileSync(
        path.join(distDir, 'offline-manifest.json'),
        JSON.stringify({ version: versionHash, generatedAt: new Date().toISOString(), assets }, null, 2),
        'utf8'
      );

      const swPath = path.join(distDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const swContent = fs.readFileSync(swPath, 'utf8').replace(/__CACHE_VERSION__/g, versionHash);
        fs.writeFileSync(swPath, swContent, 'utf8');
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), offlinePwaManifestPlugin()],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three';
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/lucide-react')) return 'vendor-icons';
          if (
            id.includes('/src/data/atlas3DDatabase') ||
            id.includes('/src/data/canonicalAnatomyRegistry')
          ) {
            return 'atlas-data';
          }
          if (id.includes('/src/components/atlas3d/HumanBody3DBuilder')) {
            return 'atlas-3d-builder';
          }
          if (id.includes('/src/content/systems/neuroCardioRespArticles')) {
            return 'content-neuro-cardio-resp';
          }
          if (id.includes('/src/content/systems/digestUrinaryEndoReproArticles')) {
            return 'content-digest-urinary-endo-repro';
          }
          if (id.includes('/src/content/systems/musculoSkeletalLymphSkinArticles')) {
            return 'content-musculo-lymph-skin';
          }
          if (id.includes('/src/content/guidedJourneysAndCompare')) {
            return 'content-journeys-compare';
          }
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
});
