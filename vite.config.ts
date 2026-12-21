/// <reference types="vitest/config" />
import { defineConfig, runnerImport, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';

/** The recipes as written in src/api/recipes, loaded through Vite: they are app code, not config code. */
async function loadRecipes(): Promise<typeof import('./src/api/recipes').allRecipes> {
  const { module } = await runnerImport<typeof import('./src/api/recipes')>('/src/api/recipes/index.ts', { configFile: false });
  return module.allRecipes;
}

/** The meals, the same way. */
async function loadMeals(): Promise<typeof import('./src/api/meals').allMeals> {
  const { module } = await runnerImport<typeof import('./src/api/meals')>('/src/api/meals/index.ts', { configFile: false });
  return module.allMeals;
}

// Served at the root of the custom domain recipes.ryangano.com (see public/CNAME).
// Routes are plain paths (/recipe/<slug>); GitHub Pages answers unknown paths with
// 404.html, so ship a copy of index.html there and the app routes itself.
export default defineConfig({
  base: '/',
  test: {
    setupFiles: ['src/test-setup.ts'],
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
      // A page per recipe and meal with its own link preview: see src/lib/linkPreview.ts.
      name: 'recipe-link-previews',
      apply: 'build',
      enforce: 'post',
      async generateBundle(_options, bundle) {
        const page = bundle['index.html'];
        if (page?.type !== 'asset') throw new Error('index.html missing from the bundle');
        const indexHtml = String(page.source);
        const { module } = await runnerImport<typeof import('./src/lib/linkPreview')>('/src/lib/linkPreview.ts', {
          configFile: false,
        });
        for (const recipe of await loadRecipes()) {
          this.emitFile({
            type: 'asset',
            fileName: `recipe/${recipe.slug}.html`,
            source: module.recipePreviewPage(indexHtml, recipe),
          });
        }
        for (const meal of await loadMeals()) {
          this.emitFile({ type: 'asset', fileName: `meal/${meal.slug}.html`, source: module.mealPreviewPage(indexHtml, meal) });
        }
      },
    },
    {
      // The recipes and meals live outside the app's code, at /recipes.json and /meals.json: a new one needs no new
      // code, and a page already open picks it up (see src/api/index.ts).
      name: 'recipes-file',
      async generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'recipes.json', source: JSON.stringify(await loadRecipes()) });
        this.emitFile({ type: 'asset', fileName: 'meals.json', source: JSON.stringify(await loadMeals()) });
      },
      configureServer(server: ViteDevServer) {
        server.middlewares.use('/recipes.json', (_req, res, next) => {
          server
            .ssrLoadModule('/src/api/recipes/index.ts')
            .then(({ allRecipes }) => {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(allRecipes));
            })
            .catch(next);
        });
        server.middlewares.use('/meals.json', (_req, res, next) => {
          server
            .ssrLoadModule('/src/api/meals/index.ts')
            .then(({ allMeals }) => {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(allMeals));
            })
            .catch(next);
        });
      },
      // The page doesn't import the recipes, so an edit to one reloads it instead.
      hotUpdate({ file }) {
        if (this.environment.name === 'client' && /[\\/]src[\\/]api[\\/](recipes|meals)[\\/]/.test(file)) {
          this.environment.hot.send({ type: 'full-reload' });
          return [];
        }
      },
    },
    {
      // /version.json names the app's code that is live now, by its entry file, whose name is a
      // hash of the code. A page left open compares it with its own (src/lib/update.ts), so new
      // code offers a refresh while a new or changed recipe, which changes no code, doesn't.
      name: 'version-file',
      apply: 'build',
      generateBundle(_options, bundle) {
        const entry = Object.values(bundle).find((file) => file.type === 'chunk' && file.isEntry);
        if (!entry) throw new Error('No entry chunk in the bundle');
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: `/${entry.fileName}` }) });
      },
    },
  ],
});
