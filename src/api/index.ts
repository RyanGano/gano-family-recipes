/**
 * The recipe "API".
 *
 * Recipes are written in code (src/api/recipes/*.ts), but the app doesn't bundle them: the
 * build writes them to /recipes.json and the page fetches that. So a new or changed recipe
 * shows up on a page that's already open, the next time it comes back into view, without
 * reloading the app. Everything in the UI goes through this file, so moving to a real backend
 * later means changing only this file.
 */
import { useEffect, useState } from 'react';
import type { Recipe } from './types';
import { fillRecipeChoices } from '../lib/choices';

export type { Recipe } from './types';

/** Where the box comes from. Tests swap in the recipes from code (see src/test-setup.ts). */
export type RecipeSource = (fresh: boolean) => Promise<Recipe[]>;

/** How often an open, visible page asks whether the box changed. */
const CHECK_EVERY_MS = 10 * 60 * 1000;
/** No closer together than this, however often the page is focused. */
const CHECK_AT_MOST_EVERY_MS = 30 * 1000;

/**
 * `fresh` asks past the browser's cache (GitHub Pages lets it keep a copy for 10 minutes).
 * The first load takes the cached copy, which index.html has already started fetching.
 */
const fetchBox: RecipeSource = async (fresh) => {
  const res = await fetch('/recipes.json', fresh ? { cache: 'no-cache' } : {});
  if (!res.ok) throw new Error(`GET /recipes.json → ${res.status}`);
  return (await res.json()) as Recipe[];
};

let source: RecipeSource = fetchBox;
let box: Promise<Recipe[]> | undefined;
let current: string | undefined;
let lastCheck = 0;
const listeners = new Set<() => void>();

export function setRecipeSource(next: RecipeSource) {
  source = next;
  box = undefined;
  current = undefined;
}

/** The box as written, before choices are filled in. */
function load(): Promise<Recipe[]> {
  if (!box) {
    const loading = source(false).then((recipes) => {
      current = JSON.stringify(recipes);
      lastCheck = Date.now();
      // The cached copy may be a few minutes old: ask once more, past the cache.
      void checkForChanges(true);
      return recipes;
    });
    // A failed load (offline) is tried again on the next call or check.
    loading.catch(() => {
      if (box === loading) box = undefined;
    });
    box = loading;
  }
  return box;
}

/** Fetches the box again and tells every page part that shows recipes if anything changed. */
export async function checkForChanges(force = false): Promise<void> {
  if (!force && Date.now() - lastCheck < CHECK_AT_MOST_EVERY_MS) return;
  lastCheck = Date.now();
  let recipes: Recipe[];
  try {
    recipes = await source(true);
  } catch {
    return; // Offline or mid-deploy: keep what the page has.
  }
  const text = JSON.stringify(recipes);
  if (text === current) return;
  current = text;
  box = Promise.resolve(recipes);
  for (const listener of listeners) listener();
}

/** Calls `listener` whenever the box changes. Returns the unsubscribe. */
export function onRecipesChanged(listener: () => void): () => void {
  if (listeners.size === 0) watch();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) unwatch?.();
  };
}

let unwatch: (() => void) | undefined;

function watch() {
  const check = () => {
    if (document.visibilityState === 'visible') void checkForChanges();
  };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  window.addEventListener('online', check);
  const timer = window.setInterval(check, CHECK_EVERY_MS);
  unwatch = () => {
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('focus', check);
    window.removeEventListener('online', check);
    window.clearInterval(timer);
    unwatch = undefined;
  };
}

/** The box as written, for checks against what's live (validation, what a change does). */
export function liveRecipes(): Promise<Recipe[]> {
  return load();
}

export async function listRecipes(): Promise<Recipe[]> {
  const all = await load();
  return all.map((r) => fillRecipeChoices(r, all)).sort((a, b) => a.title.localeCompare(b.title));
}

export async function getRecipe(slug: string): Promise<Recipe | undefined> {
  const all = await load();
  const recipe = all.find((r) => r.slug === slug);
  return recipe && fillRecipeChoices(recipe, all);
}

/** The box as written, kept current; undefined until it loads. */
export function useLiveRecipes(): Recipe[] | undefined {
  const [recipes, setRecipes] = useState<Recipe[]>();
  useEffect(() => {
    let live = true;
    const read = () => void liveRecipes().then((value) => live && setRecipes(value), () => {});
    read();
    const stop = onRecipesChanged(read);
    return () => {
      live = false;
      stop();
    };
  }, []);
  return recipes;
}
