// Tests read the recipes and meals straight from code, not from /recipes.json and /meals.json, which only a build or the
// dev server makes.
import { setMealSource, setRecipeSource } from './api';
import { allMeals } from './api/meals';
import { allRecipes } from './api/recipes';

setRecipeSource(async () => allRecipes);
setMealSource(async () => allMeals);
