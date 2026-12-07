// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DraftCookMode } from './CookMode';
import { DraftRecipeCard } from './RecipeCard';
import { TimersProvider } from '../lib/timers';
import { WakeLockProvider } from '../lib/wakeLock';
import type { RecipeHost } from '../lib/recipeHost';
import type { Recipe } from '../api/types';

const draft: Recipe = {
  slug: 'moms-pot-roast',
  title: "Mom's Pot Roast",
  from: 'Grandma Ruth',
  sharedBy: 'Jenny',
  category: 'Mains',
  yield: { amount: 6, maxAmount: 8, unit: 'servings' },
  sections: ['Roast'],
  ingredients: [{ id: 'roast', section: 'Roast', quantity: 3, unit: 'pound', name: 'chuck roast' }],
  steps: [
    { id: 'heat', section: 'Roast', title: 'Heat the oven', text: 'Heat the oven to 325°F.', temperature: { degrees: 325, unit: 'F' } },
    { id: 'roast', section: 'Roast', title: 'Roast it', text: 'Roast the meat until fork tender.', uses: [{ ref: 'roast' }] },
  ],
};

const host: RecipeHost = {
  key: 'draft:test',
  draft: true,
  card: { kind: 'box' },
  cook: () => ({ kind: 'box' }),
  back: { label: '← Back to review', to: { kind: 'box' } },
};

const wrap = (ui: React.ReactNode) =>
  render(
    <WakeLockProvider>
      <TimersProvider>{ui}</TimersProvider>
    </WakeLockProvider>,
  );

// jsdom has no layout, so scrolling is a no-op.
Element.prototype.scrollTo = () => {};
window.scrollTo = () => {};

afterEach(cleanup);

describe('draft views', () => {
  it('shows a recipe that is not in the box in cook mode, marked as a draft', async () => {
    wrap(<DraftCookMode recipe={draft} host={host} step={2} />);
    expect(await screen.findByText('Roast it')).toBeTruthy();
    expect(screen.getByText('Draft · not in the recipe box yet')).toBeTruthy();
  });

  it('shows the draft recipe card with who shared it', async () => {
    wrap(<DraftRecipeCard recipe={draft} host={host} />);
    expect(await screen.findByText("Mom's Pot Roast")).toBeTruthy();
    expect(screen.getAllByText('Jenny').length).toBeGreaterThan(0);
    expect(screen.getByText('← Back to review')).toBeTruthy();
  });
});
