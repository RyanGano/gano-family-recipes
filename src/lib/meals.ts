import { useEffect, useState } from 'react';
import { listMeals, onRecipesChanged } from '../api';
import type { DishPick, Meal, MealDish } from '../api/types';
import { parsePicks, type Picks } from './choices';
import { useStored } from './storage';
import type { Loadable } from './useRecipes';
import { hasDishChoice } from './validateMeal';

export { hasDishChoice };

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

/** Make it or buy it: the cook's pick where there is a choice, else the only way the dish has. */
export function dishPick(dish: MealDish, picks: Picks): DishPick {
  if (!hasDishChoice(dish)) return dish.recipe ? 'make' : 'buy';
  const picked = picks[dish.id];
  return picked === 'make' || picked === 'buy' ? picked : (dish.default ?? 'make');
}
