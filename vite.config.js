import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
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
