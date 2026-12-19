// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Recipe } from '../api/types';
import { orangeTwists } from '../api/recipes/orange-twists';
import { BoxCard } from './BoxCard';

afterEach(cleanup);

const photos: Recipe['photos'] = [{ src: 'photos/x.jpg', caption: 'Twists' }];
const planAhead = () => screen.queryByRole('button', { name: 'Plan ahead for Orange Twists' });
const buyLink = () => screen.queryByRole('button', { name: /What you might need to buy/ });

it('swaps the stamps and buy link for one Plan ahead stamp when the card has a photo', () => {
  render(<BoxCard recipe={{ ...orangeTwists, photos }} to="/recipe/orange-twists" />);
  expect(screen.queryByText('Start the night before')).toBeNull();
  expect(buyLink()).toBeNull();

  act(() => planAhead()!.click());
  const sheet = within(screen.getByRole('dialog'));
  expect(sheet.getByText('Start the night before')).toBeTruthy();
  expect(sheet.getByText('What you might need to buy')).toBeTruthy();
  expect(sheet.getByText('½ cup orange juice')).toBeTruthy();

  act(() => sheet.getByRole('button', { name: 'Close' }).click());
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('keeps the stamps and buy link on a card with no photo', () => {
  render(<BoxCard recipe={{ ...orangeTwists, photos: undefined }} to="/recipe/orange-twists" />);
  expect(screen.getByText('Start the night before')).toBeTruthy();
  expect(buyLink()).toBeTruthy();
  expect(planAhead()).toBeNull();
});

it('keeps the buy link on a card with a photo but no stamps', () => {
  render(<BoxCard recipe={{ ...orangeTwists, photos, steps: orangeTwists.steps.map((s) => ({ ...s, nightBefore: undefined })) }} />);
  expect(buyLink()).toBeTruthy();
  expect(planAhead()).toBeNull();
});
