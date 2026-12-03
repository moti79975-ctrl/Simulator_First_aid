/**
 * scripts/build-offline.mjs
 * Builds a 100% self-contained single-file offline HTML bundle (classic IIFE, ZERO ES module CORS issues)
 * that runs directly via file:// by double-clicking on any computer with ZERO internet and ZERO server!
 * Output: dist/downloads/Human_Body_Atlas_Offline.html
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tmpOutDir = path.resolve(rootDir, 'dist-offline-tmp');
const targetDir = path.resolve(rootDir, 'dist/downloads');
const targetFile = path.resolve(targetDir, 'Human_Body_Atlas_Offline.html');

async function main() {
  console.log('📦 Building 100% self-contained offline single-file HTML (IIFE, file:// compatible)...');
  fs.rmSync(tmpOutDir, { recursive: true, force: true });

  await build({
    root: rootDir,
    configFile: false,
    base: './',
    plugins: [react()],
    define: {
      'process.env.NODE_ENV': '"production"',
      __IS_OFFLINE_SINGLE_FILE__: 'true',
    },
    build: {
      outDir: tmpOutDir,
      emptyOutDir: true,
      copyPublicDir: false,
      sourcemap: false,
      minify: 'esbuild',
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      chunkSizeWarningLimit: 5000,
      rollupOptions: {
        input: path.resolve(rootDir, 'src/main.jsx'),
        output: {
          format: 'iife',
          name: 'HumanBodyAtlasOfflineApp',
          inlineDynamicImports: true,
          entryFileNames: 'bundle.js',
          assetFileNames: 'bundle.[ext]',
        },
      },
    },
  });

  const jsPath = path.resolve(tmpOutDir, 'bundle.js');
  const cssPath = path.resolve(tmpOutDir, 'bundle.css');
  const iconPath = path.resolve(rootDir, 'public/icon.svg');

  if (!fs.existsSync(jsPath)) {
    throw new Error('Offline build failed: bundle.js was not produced.');
  }

  const rawJs = fs.readFileSync(jsPath, 'utf8');
  const rawCss = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
  const iconSvg = fs.existsSync(iconPath) ? fs.readFileSync(iconPath, 'utf8') : '';
  const iconDataUri = iconSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvg)}`
    : '';

  // Safely escape any closing script/style tags inside inline payload
  const safeJs = rawJs.replace(/<\/(script)/gi, '<\\/$1');
  const safeCss = rawCss.replace(/<\/(style)/gi, '<\\/$1');

  const html = `<!DOCTYPE html>
<html lang="he" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#0b1220" />
    <title>אטלס ומעבדת גוף האדם (גרסת אופליין מלאה — ללא אינטרנט)</title>
    ${iconDataUri ? `<link rel="icon" type="image/svg+xml" href="${iconDataUri}" />` : ''}
    <style>${safeCss}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>window.__HUMAN_BODY_ATLAS_OFFLINE_FILE__ = true;</script>
    <script>${safeJs}</script>
  </body>
</html>
`;

  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(targetFile, html, 'utf8');
  fs.rmSync(tmpOutDir, { recursive: true, force: true });

  const sizeMb = (Buffer.byteLength(html, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`✅ Created standalone offline HTML: ${targetFile} (${sizeMb} MB)`);
}

main().catch((err) => {
  console.error('❌ Offline single-file build failed:', err);
  process.exit(1);
});
