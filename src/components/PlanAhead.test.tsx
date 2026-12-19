// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Recipe } from '../api/types';
import { orangeTwists } from '../api/recipes/orange-twists';
import { BoxCard } from './BoxCard';

afterEach(cleanup);

const planAhead = () => screen.queryByRole('button', { name: 'Plan ahead for Orange Twists' });
const noStamps: Recipe = { ...orangeTwists, stamps: undefined, steps: orangeTwists.steps.map((s) => ({ ...s, nightBefore: undefined })) };
const nothingToBuy = (r: Recipe): Recipe => ({ ...r, ingredients: r.ingredients.map((i) => ({ ...i, buy: undefined })) });
const open = () => {
  act(() => planAhead()!.click());
  return within(screen.getByRole('dialog'));
};

it('keeps the stamps and the buy list behind one Plan ahead stamp', () => {
  render(<BoxCard recipe={orangeTwists} to="/recipe/orange-twists" />);
  expect(screen.queryByText('Start the night before')).toBeNull();
  expect(screen.queryByText(/What you might need to buy/)).toBeNull();

  const sheet = open();
  expect(sheet.getByText('Start the night before')).toBeTruthy();
  expect(sheet.getByText('What you might need to buy')).toBeTruthy();
  expect(sheet.getByText('½ cup orange juice')).toBeTruthy();

  act(() => sheet.getByRole('button', { name: 'Close' }).click());
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('shows for a recipe with things to buy but no stamps', () => {
  render(<BoxCard recipe={noStamps} />);
  const sheet = open();
  expect(sheet.queryByText('Start the night before')).toBeNull();
  expect(sheet.getByText('½ cup orange juice')).toBeTruthy();
});

it('shows for a recipe with stamps but nothing to buy', () => {
  render(<BoxCard recipe={nothingToBuy(orangeTwists)} />);
  const sheet = open();
  expect(sheet.getByText('Start the night before')).toBeTruthy();
  expect(sheet.queryByText('What you might need to buy')).toBeNull();
});

it('is left off a recipe with neither', () => {
  render(<BoxCard recipe={nothingToBuy(noStamps)} />);
  expect(planAhead()).toBeNull();
});
