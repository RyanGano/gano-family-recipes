import { describe, expect, it } from 'vitest';
import { mealPreviewPage } from '../lib/linkPreview';
import { validateMeal } from '../lib/validateMeal';
import { allMeals } from './meals';
import { allRecipes } from './recipes';
import type { Meal } from './types';
import indexHtml from '../../index.html?raw';

// The add-meal skill relies on these checks to catch mistakes.
it('has only meals that pass every meal check', () => {
  expect(allMeals.flatMap((m) => validateMeal(m, allMeals, allRecipes).map((p) => `${m.slug}: ${p}`))).toEqual([]);
});

const pastaNight: Meal = {
  slug: 'pasta-night',
  title: 'Pasta Night',
  cuisine: 'Italian',
  dishes: [
    { id: 'noodles', name: 'Noodles', recipe: 'homemade-pasta-noodles', storeBought: { buy: '1 pound of fettuccine' } },
    { id: 'sauce', name: 'Red sauce', recipe: 'red-pasta-sauce' },
  ],
};
const problems = (change: Partial<Meal>) => {
  const meal = { ...pastaNight, ...change };
  return validateMeal(meal, [meal], allRecipes);
};

describe('meal checks', () => {
  it('accepts a good meal', () => {
    expect(problems({})).toEqual([]);
  });

  it('catches a recipe that is not in the box', () => {
    expect(problems({ dishes: [pastaNight.dishes[0], { id: 'sauce', name: 'Sauce', recipe: 'nope' }] })).toEqual([
      'Dish "sauce" uses the recipe "nope", which isn\'t in the box.',
    ]);
  });

  it('catches a dish with no way to get it, and a default with nothing to choose', () => {
    expect(problems({ dishes: [...pastaNight.dishes, { id: 'salad', name: 'Salad' }] })).toEqual([
      'Dish "salad" has neither a recipe nor a store-bought item.',
    ]);
    expect(problems({ dishes: [pastaNight.dishes[0], { ...pastaNight.dishes[1], default: 'buy' }] })).toEqual([
      'Dish "sauce" has a default but no choice to make.',
    ]);
  });
});

it('gives a shared meal link its own preview', () => {
  const html = mealPreviewPage(indexHtml, pastaNight);
  expect(html).toContain('<title>Pasta Night · Gano Family Recipe Box</title>');
  expect(html).toContain('<meta property="og:url" content="https://recipes.ryangano.com/meal/pasta-night" />');
  expect(html).toContain('<meta property="og:description" content="Italian meal: Noodles, Red sauce." />');
});
