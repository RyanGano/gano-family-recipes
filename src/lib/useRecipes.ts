import { useEffect, useMemo, useState } from 'react';
import { getRecipe, listRecipes, onRecipesChanged } from '../api';
import type { Recipe } from '../api/types';
import { cookSteps, type CookStep } from './cookSteps';

export type Loadable<T> = { kind: 'loading' } | { kind: 'ready'; value: T } | { kind: 'missing' };

/** Every recipe in the box, kept current: a recipe added or changed while the page is open shows up. */
export function useRecipeList(): Loadable<Recipe[]> {
  const [state, setState] = useState<Loadable<Recipe[]>>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    const read = () => void listRecipes().then((value) => live && setState({ kind: 'ready', value }), () => {});
    read();
    const stop = onRecipesChanged(read);
    return () => {
      live = false;
      stop();
    };
  }, []);
  return state;
}

/** The cook-mode step list for a recipe, with linked recipes folded in. Undefined while loading. */
export function useCookSteps(recipe: Recipe | undefined): CookStep[] | undefined {
  const list = useRecipeList();
  return useMemo(
    () => (recipe && list.kind === 'ready' ? cookSteps(recipe, list.value) : undefined),
    [recipe, list],
  );
}

/** One recipe, kept current like the list. */
export function useRecipe(slug: string): Loadable<Recipe> {
  const [state, setState] = useState<Loadable<Recipe>>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    setState({ kind: 'loading' });
    const read = () =>
      void getRecipe(slug).then(
        (value) => live && setState(value ? { kind: 'ready', value } : { kind: 'missing' }),
        () => {},
      );
    read();
    const stop = onRecipesChanged(read);
    return () => {
      live = false;
      stop();
    };
  }, [slug]);
  return state;
}
