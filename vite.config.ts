import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Each build gets its own id. The page carries it in its code, and /version.json holds
// the id of what is live now, so a page left open can tell when a newer site went up.
const buildId = Date.now().toString(36);

// Served at the root of the custom domain recipes.ryangano.com (see public/CNAME).
// Routes are plain paths (/recipe/<slug>); GitHub Pages answers unknown paths with
// 404.html, so ship a copy of index.html there and the app routes itself.
export default defineConfig(({ command }) => ({
  base: '/',
  define: {
    // The dev server reloads itself, so it has nothing to check.
    __BUILD_ID__: JSON.stringify(command === 'build' ? buildId : 'dev'),
  },
  plugins: [
    react(),
    {
      name: 'spa-404-fallback',
      apply: 'build',
      enforce: 'post',
      generateBundle(_options, bundle) {
        const page = bundle['index.html'];
        if (page?.type !== 'asset') throw new Error('index.html missing from the bundle');
        this.emitFile({ type: 'asset', fileName: '404.html', source: page.source });
      },
    },
    {
      name: 'version-file',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: buildId }) });
      },
    },
  ],
}));
