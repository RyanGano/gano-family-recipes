import type { Cuisine, Meal, MealDish, Recipe } from '../api/types';

// Kept apart from meals.ts, which needs React, so scripts/validate-draft.mjs can run these checks.

/** Every cuisine a meal can have, in order. The type makes sure none is missing. */
const EVERY: Record<Cuisine, true> = {
  American: true,
  Chinese: true,
  French: true,
  German: true,
  Greek: true,
  Indian: true,
  Italian: true,
  Japanese: true,
  Korean: true,
  Mediterranean: true,
  Mexican: true,
  'Tex-Mex': true,
  Thai: true,
  Vietnamese: true,
};
export const CUISINES = Object.keys(EVERY) as Cuisine[];

/** Whether the dish offers "Make your own" and "Store-bought". */
export const hasDishChoice = (dish: MealDish) => Boolean(dish.recipe && dish.storeBought);

/** Everything wrong with a meal, in sentences; empty when it's fine. */
export function validateMeal(meal: Meal, meals: Meal[], recipes: Recipe[]): string[] {
  const problems: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(meal.slug)) problems.push(`The slug "${meal.slug}" isn't URL-safe (lowercase letters, digits and dashes).`);
  if (meals.some((m) => m !== meal && m.slug === meal.slug)) problems.push(`Another meal already uses the slug "${meal.slug}".`);
  if (!CUISINES.includes(meal.cuisine)) problems.push(`"${meal.cuisine}" isn't one of the cuisines: ${CUISINES.join(', ')}.`);
  if (meal.dishes.length < 2) problems.push('A meal needs at least two dishes.');
  const ids = meal.dishes.map((d) => d.id);
  for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) problems.push(`Two dishes share the id "${id}".`);
  for (const d of meal.dishes) {
    if (!d.recipe && !d.storeBought) problems.push(`Dish "${d.id}" has neither a recipe nor a store-bought item.`);
    if (d.recipe && !recipes.some((r) => r.slug === d.recipe)) problems.push(`Dish "${d.id}" uses the recipe "${d.recipe}", which isn't in the box.`);
    if (d.default && !hasDishChoice(d)) problems.push(`Dish "${d.id}" has a default but no choice to make.`);
  }
  if (!meal.dishes.some((d) => d.recipe)) problems.push('A meal needs at least one dish with a recipe in the box.');
  return problems;
}
