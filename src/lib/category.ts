import type { Recipe } from '../api/types';

/** Whether the recipe belongs under a recipe box tab: its category or one it is `alsoIn`. */
export function inCategory(r: Recipe, category: string): boolean {
  return r.category === category || (r.alsoIn ?? []).includes(category as Recipe['category']);
}
