import type { Meal } from '../types';
import { potstickersAndEggFlowerSoup } from './potstickers-and-egg-flower-soup';
import { spaghetti } from './spaghetti';

/** Every meal in the box. Add new meals here; the Meals tab appears with the first one. */
export const allMeals: Meal[] = [potstickersAndEggFlowerSoup, spaghetti];
