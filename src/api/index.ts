/**
 * The recipe "API".
 *
 * For now recipes live in code (src/api/recipes/*.ts). Everything in the UI
 * goes through these async functions, so moving to a real backend or database
 * later means changing only this file.
 */
import type { Recipe } from './types';
import { allRecipes } from './recipes';
import { fillRecipeChoices } from '../lib/choices';

export type { Recipe } from './types';

export async function listRecipes(): Promise<Recipe[]> {
  return allRecipes.map((r) => fillRecipeChoices(r, allRecipes)).sort((a, b) => a.title.localeCompare(b.title));
}

export async function getRecipe(slug: string): Promise<Recipe | undefined> {
  const recipe = allRecipes.find((r) => r.slug === slug);
  return recipe && fillRecipeChoices(recipe, allRecipes);
}
