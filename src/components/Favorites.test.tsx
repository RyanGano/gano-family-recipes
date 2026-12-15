// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RecipeBox } from './RecipeBox';
import { RecipeCard } from './RecipeCard';
import { FavoriteNoticeBar } from './Favorites';
import { resetFavoritesForTest } from '../lib/favorites';
import { TimersProvider } from '../lib/timers';
import { WakeLockProvider } from '../lib/wakeLock';

const settle = () => act(async () => {});

const show = async (ui: React.ReactNode) => {
  render(
    <WakeLockProvider>
      <TimersProvider>
        {ui}
        <FavoriteNoticeBar />
      </TimersProvider>
    </WakeLockProvider>,
  );
  await settle();
};

const tap = (el: HTMLElement) => act(() => el.click());
const cardTitles = () => [...document.querySelectorAll('.card-stack .index-card__title')].map((t) => t.textContent);
const favoritesTab = () => screen.queryByRole('button', { name: /^Favorites/ });

beforeEach(() => {
  resetFavoritesForTest();
  window.history.replaceState(null, '', '/');
});
afterEach(cleanup);

describe('favorites in the recipe box', () => {
  it('has no Favorites tab until a recipe is hearted', async () => {
    await show(<RecipeBox />);
    expect(favoritesTab()).toBeNull();

    await tap(screen.getByRole('button', { name: 'Add Sugar Cookies to favorites' }));

    expect(favoritesTab()?.textContent).toBe('Favorites · 1');
    expect(screen.getByRole('status').textContent).toBe('Saved to FavoritesSee all');
  });

  it('shows only the favorites, in the order they were saved, on the Favorites tab', async () => {
    await show(<RecipeBox />);
    await tap(screen.getByRole('button', { name: 'Add Sugar Cookies to favorites' }));
    await tap(screen.getByRole('button', { name: 'Add Cinnamon Rolls to favorites' }));

    await tap(favoritesTab()!);

    expect(cardTitles()).toEqual(['Sugar Cookies', 'Cinnamon Rolls']);
  });

  it('takes a card off the tab when its heart is tapped, and Undo puts it back in its place', async () => {
    await show(<RecipeBox />);
    await tap(screen.getByRole('button', { name: 'Add Sugar Cookies to favorites' }));
    await tap(screen.getByRole('button', { name: 'Add Cinnamon Rolls to favorites' }));
    await tap(favoritesTab()!);

    await tap(screen.getByRole('button', { name: 'Remove Sugar Cookies from favorites' }));
    expect(cardTitles()).toEqual(['Cinnamon Rolls']);
    expect(screen.getByRole('status').textContent).toContain('Removed Sugar Cookies from Favorites');

    await tap(within(screen.getByRole('status')).getByRole('button', { name: 'Undo' }));
    expect(cardTitles()).toEqual(['Sugar Cookies', 'Cinnamon Rolls']);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says how to add one when the last favorite is removed, and keeps the tab open', async () => {
    await show(<RecipeBox />);
    await tap(screen.getByRole('button', { name: 'Add Sugar Cookies to favorites' }));
    await tap(favoritesTab()!);

    await tap(screen.getByRole('button', { name: 'Remove Sugar Cookies from favorites' }));

    expect(cardTitles()).toEqual([]);
    expect(screen.getByText('No favorites yet')).toBeTruthy();
    expect(favoritesTab()?.textContent).toBe('Favorites · 0');
  });

  it('remembers favorites across a reload', async () => {
    await show(<RecipeBox />);
    await tap(screen.getByRole('button', { name: 'Add Sugar Cookies to favorites' }));
    expect(JSON.parse(window.localStorage.getItem('favorites')!)).toEqual(['sugar-cookies']);
  });
});

describe('favorites on the recipe card', () => {
  it('toggles between Favorite and Favorited', async () => {
    await show(<RecipeCard slug="sugar-cookies" />);
    const pill = screen.getByRole('button', { name: 'Favorite' });
    expect(pill.getAttribute('aria-pressed')).toBe('false');

    await tap(pill);
    expect(screen.getByRole('button', { name: 'Favorited' }).getAttribute('aria-pressed')).toBe('true');

    await tap(screen.getByRole('button', { name: 'Favorited' }));
    expect(screen.getByRole('button', { name: 'Favorite' })).toBeTruthy();
  });

  it('"See all" opens the box on the Favorites tab', async () => {
    window.history.replaceState(null, '', '/recipe/sugar-cookies');
    await show(<RecipeCard slug="sugar-cookies" />);
    await tap(screen.getByRole('button', { name: 'Favorite' }));

    await tap(within(screen.getByRole('status')).getByRole('button', { name: 'See all' }));
    expect(window.location.pathname).toBe('/');
    cleanup();

    await show(<RecipeBox />);
    expect(favoritesTab()?.getAttribute('aria-pressed')).toBe('true');
    expect(cardTitles()).toEqual(['Sugar Cookies']);
  });
});
