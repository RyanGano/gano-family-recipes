// Tests read the recipes straight from code, not from /recipes.json, which only a build or the
// dev server makes.
import { setRecipeSource } from './api';
import { allRecipes } from './api/recipes';

setRecipeSource(async () => allRecipes);
