/**
 * The recipe "API".
 *
 * Recipes are written in code (src/api/recipes/*.ts), but the app doesn't bundle them: the
 * build writes them to /recipes.json and the page fetches that. So a new or changed recipe
 * shows up on a page that's already open, the next time it comes back into view, without
 * reloading the app. Meals (src/api/meals) work the same way, at /meals.json. Everything in the UI goes through this file, so moving to a real backend
 * later means changing only this file.
 */
import { useEffect, useState } from 'react';
import type { Meal, Recipe } from './types';
import { fillRecipeChoices } from '../lib/choices';

export type { Meal, Recipe } from './types';

/** Where a list comes from. Tests swap in the ones from code (see src/test-setup.ts). */
type Source<T> = (fresh: boolean) => Promise<T[]>;
export type RecipeSource = Source<Recipe>;
export type MealSource = Source<Meal>;

/** How often an open, visible page asks whether the box changed. */
const CHECK_EVERY_MS = 10 * 60 * 1000;
/** No closer together than this, however often the page is focused. */
const CHECK_AT_MOST_EVERY_MS = 30 * 1000;

let lastCheck = 0;
const listeners = new Set<() => void>();

/**
 * One of the build's JSON files, loaded once and kept current.
 *
 * `fresh` asks past the browser's cache (GitHub Pages lets it keep a copy for 10 minutes).
 * The first load takes the cached copy, which index.html has already started fetching.
 */
function feed<T>(path: string) {
  let source: Source<T> = async (fresh) => {
    const res = await fetch(path, fresh ? { cache: 'no-cache' } : {});
    if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
    return (await res.json()) as T[];
  };
  let wanted = false;
  let items: Promise<T[]> | undefined;
  let current: string | undefined;

  /** Fetches the list again and tells every page part that shows it if anything changed. */
  async function check(): Promise<void> {
    if (!wanted) return;
    let next: T[];
    try {
      next = await source(true);
    } catch {
      return; // Offline or mid-deploy: keep what the page has.
    }
    const text = JSON.stringify(next);
    if (text === current) return;
    current = text;
    items = Promise.resolve(next);
    for (const listener of listeners) listener();
  }

  /** The list as written. */
  function load(): Promise<T[]> {
    wanted = true;
    if (!items) {
      const loading = source(false).then((list) => {
        current = JSON.stringify(list);
        lastCheck = Date.now();
        // The cached copy may be a few minutes old: ask once more, past the cache.
        void check();
        return list;
      });
      // A failed load (offline) is tried again on the next call or check.
      loading.catch(() => {
        if (items === loading) items = undefined;
      });
      items = loading;
    }
    return items;
  }

  function setSource(next: Source<T>) {
    source = next;
    wanted = false;
    items = undefined;
    current = undefined;
  }

  return { load, check, setSource };
}

const recipeFeed = feed<Recipe>('/recipes.json');
const mealFeed = feed<Meal>('/meals.json');

export const setRecipeSource = (next: RecipeSource) => recipeFeed.setSource(next);
export const setMealSource = (next: MealSource) => mealFeed.setSource(next);

/** The recipes as written, before choices are filled in. */
const load = recipeFeed.load;

/** Asks whether the recipes or meals changed. */
export async function checkForChanges(force = false): Promise<void> {
  if (!force && Date.now() - lastCheck < CHECK_AT_MOST_EVERY_MS) return;
  lastCheck = Date.now();
  await Promise.all([recipeFeed.check(), mealFeed.check()]);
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

export async function listMeals(): Promise<Meal[]> {
  return [...(await mealFeed.load())].sort((a, b) => a.title.localeCompare(b.title));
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
