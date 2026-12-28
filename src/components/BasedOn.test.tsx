// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { TimersProvider } from '../lib/timers';
import { WakeLockProvider } from '../lib/wakeLock';
import { RecipeCard } from './RecipeCard';

const show = async (slug: string) => {
  render(
    <WakeLockProvider>
      <TimersProvider>
        <RecipeCard slug={slug} />
      </TimersProvider>
    </WakeLockProvider>,
  );
  await act(async () => {});
};
afterEach(cleanup);

it('links Garlic Parmesan Butter Rolls to Buttery Rolls and marks what differs', async () => {
  await show('garlic-parmesan-butter-rolls');
  expect(screen.getByRole('link', { name: 'Buttery Rolls' }).getAttribute('href')).toBe('/recipe/buttery-rolls');
  const marked = [...document.querySelectorAll('li.own-line')].map((li) => li.textContent);
  expect(marked.some((t) => t?.includes('Italian seasoning'))).toBe(true);
  expect(marked.some((t) => t?.includes('granulated sugar'))).toBe(false);
});

it('links Buttery Rolls to Garlic Parmesan Butter Rolls, with nothing marked', async () => {
  await show('buttery-rolls');
  expect(screen.getByRole('link', { name: 'Garlic Parmesan Butter Rolls' }).getAttribute('href')).toBe('/recipe/garlic-parmesan-butter-rolls');
  expect(document.querySelectorAll('.own-line')).toHaveLength(0);
});
