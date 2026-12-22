// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setMealSource } from '../api';
import { allMeals } from '../api/meals';
import type { Meal } from '../api/types';
import { ALL_TAB, setBoxTab } from '../lib/favorites';
import { TimersProvider } from '../lib/timers';
import { WakeLockProvider } from '../lib/wakeLock';
import { MealCard } from './MealCard';
import { RecipeBox } from './RecipeBox';
import { RecipeCard } from './RecipeCard';

const pastaNight: Meal = {
  slug: 'pasta-night',
  title: 'Pasta Night',
  cuisine: 'Italian',
  dishes: [
    { id: 'noodles', name: 'Noodles', recipe: 'homemade-pasta-noodles', storeBought: { buy: '1 pound of fettuccine' } },
    { id: 'sauce', name: 'Red sauce', recipe: 'red-pasta-sauce' },
    { id: 'bread', name: 'Garlic bread', storeBought: { buy: '1 frozen loaf' } },
  ],
};

const show = async (ui: React.ReactNode) => {
  render(
    <WakeLockProvider>
      <TimersProvider>{ui}</TimersProvider>
    </WakeLockProvider>,
  );
  await act(async () => {});
};
const tap = (el: HTMLElement) => act(() => el.click());
const mealsTab = () => screen.queryByRole('button', { name: 'Meals' });
const cardTitles = () => [...document.querySelectorAll('.card-stack .index-card:not(.share-add-card) .index-card__title')].map((t) => t.textContent);
const search = (text: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } });

beforeEach(() => {
  window.localStorage.clear();
  setBoxTab(ALL_TAB);
  setMealSource(async () => [pastaNight]);
});
afterEach(cleanup);
afterAll(() => setMealSource(async () => allMeals));

describe('the Meals tab', () => {
  it('is not there until the box has a meal', async () => {
    setMealSource(async () => []);
    await show(<RecipeBox />);
    expect(screen.getByRole('button', { name: 'Cookies' })).toBeTruthy();
    expect(mealsTab()).toBeNull();
  });

  it('lists each meal by name with its cuisine, and no recipes', async () => {
    await show(<RecipeBox />);
    await tap(mealsTab()!);
    expect(cardTitles()).toEqual(['Pasta Night']);
    const card = screen.getByRole('link', { name: /Pasta Night/ });
    expect(card.textContent).toContain('Italian');
    expect(card.getAttribute('href')).toBe('/meal/pasta-night');
  });

  it('leaves meals off All until a search finds one', async () => {
    await show(<RecipeBox />);
    expect(cardTitles()).not.toContain('Pasta Night');
    search('italian');
    expect(cardTitles()).toContain('Pasta Night');
  });

  it('counts a matching meal when a search in another tab misses it', async () => {
    await show(<RecipeBox />);
    await tap(screen.getByRole('button', { name: 'Cookies' }));
    search('pasta night');
    expect(screen.getByRole('button', { name: /Search all recipes/ }).textContent).toContain('1 more card matches');
  });
});

describe('a meal', () => {
  it('lets the cook buy a dish that has a recipe, and remembers it', async () => {
    await show(<MealCard slug="pasta-night" />);
    expect(screen.getByRole('link', { name: /Homemade Pasta Noodles/ }).getAttribute('href')).toBe('/recipe/homemade-pasta-noodles');
    expect(screen.queryByText('1 pound of fettuccine')).toBeNull();

    await tap(screen.getByRole('radio', { name: 'Store-bought' }));
    expect(screen.getByText('1 pound of fettuccine')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Homemade Pasta Noodles/ })).toBeNull();

    cleanup();
    await show(<MealCard slug="pasta-night" />);
    expect(screen.getByRole('radio', { name: 'Store-bought' }).getAttribute('aria-checked')).toBe('true');
  });

  it('offers no choice where there is only one way to get the dish', async () => {
    await show(<MealCard slug="pasta-night" />);
    expect(screen.getAllByRole('radiogroup').map((g) => g.getAttribute('aria-label'))).toEqual(['Noodles']);
    expect(screen.getByText('1 frozen loaf')).toBeTruthy();
  });

  it('says so when it is not in the box', async () => {
    await show(<MealCard slug="nope" />);
    expect(screen.getByText('Meal not found')).toBeTruthy();
  });

  it('is linked from the cards of its recipes', async () => {
    await show(<RecipeCard slug="red-pasta-sauce" />);
    expect(screen.getByRole('link', { name: 'Pasta Night' }).getAttribute('href')).toBe('/meal/pasta-night');
  });
});
