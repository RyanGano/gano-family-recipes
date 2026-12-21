import { useEffect, useState } from 'react';
import { listMeals, onRecipesChanged } from '../api';
import type { DishPick, Meal, MealDish, Recipe } from '../api/types';
import { parsePicks, type Picks } from './choices';
import { useStored } from './storage';
import type { Loadable } from './useRecipes';

/** Every meal in the box, kept current like the recipes. */
export function useMealList(): Loadable<Meal[]> {
  const [state, setState] = useState<Loadable<Meal[]>>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    const read = () => void listMeals().then((value) => live && setState({ kind: 'ready', value }), () => {});
    read();
    const stop = onRecipesChanged(read);
    return () => {
      live = false;
      stop();
    };
  }, []);
  return state;
}

/** Which dishes the cook makes and which they buy (dish id → pick); remembered per meal. */
export const useDishPicks = (slug: string) => useStored<Picks>(`meal.${slug}`, parsePicks, {});

/** Whether the dish offers "Make your own" and "Store-bought". */
export const hasDishChoice = (dish: MealDish) => Boolean(dish.recipe && dish.storeBought);

/** Make it or buy it: the cook's pick where there is a choice, else the only way the dish has. */
export function dishPick(dish: MealDish, picks: Picks): DishPick {
  if (!hasDishChoice(dish)) return dish.recipe ? 'make' : 'buy';
  const picked = picks[dish.id];
  return picked === 'make' || picked === 'buy' ? picked : (dish.default ?? 'make');
}

/** Everything wrong with a meal, in sentences; empty when it's fine. */
export function validateMeal(meal: Meal, meals: Meal[], recipes: Recipe[]): string[] {
  const problems: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(meal.slug)) problems.push(`The slug "${meal.slug}" isn't URL-safe (lowercase letters, digits and dashes).`);
  if (meals.some((m) => m !== meal && m.slug === meal.slug)) problems.push(`Another meal already uses the slug "${meal.slug}".`);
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
