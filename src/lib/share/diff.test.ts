import { describe, expect, it } from 'vitest';
import type { Recipe } from '../../api/types';
import { recipeChanges } from './diff';

const live: Recipe = {
  slug: 'pot-roast',
  title: 'Pot Roast',
  category: 'Mains',
  yield: { amount: 6, unit: 'servings' },
  sections: ['Roast'],
  ingredients: [
    { id: 'roast', section: 'Roast', quantity: 3, unit: 'pound', name: 'chuck roast' },
    { id: 'soup', section: 'Roast', quantity: 1, unit: 'can', name: 'mushroom soup' },
  ],
  steps: [
    { id: 'heat', section: 'Roast', title: 'Heat the oven', text: 'Heat to 325°F.' },
    { id: 'roast', section: 'Roast', title: 'Roast', text: 'Roast 3 hours.', uses: [{ ref: 'roast' }, { ref: 'soup' }] },
  ],
  photos: [{ src: 'photos/pot-roast-dish.jpg', caption: 'The finished dish' }],
};

describe('recipeChanges', () => {
  it('finds nothing when only the photos differ', () => {
    expect(recipeChanges(live, { ...live, photos: [] })).toEqual({ fields: [], ingredients: [], steps: [], quickSteps: [] });
  });

  it('lists changed fields, ingredients and screens, with new and removed ones', () => {
    const fixed: Recipe = {
      ...live,
      yield: { amount: 8, unit: 'servings' },
      ingredients: [live.ingredients[0], { ...live.ingredients[1], quantity: 2 }],
      steps: [
        { id: 'roast', section: 'Roast', title: 'Roast', text: 'Roast 3 hours at 325°F.', uses: [{ ref: 'roast' }, { ref: 'soup' }] },
        { id: 'rest', section: 'Roast', title: 'Rest', text: 'Rest 10 minutes.' },
      ],
    };
    const changes = recipeChanges(live, fixed);
    expect(changes.fields).toEqual([{ id: 'yield', before: { amount: 6, unit: 'servings' }, after: { amount: 8, unit: 'servings' } }]);
    expect(changes.ingredients.map((p) => [p.id, p.before?.quantity, p.after?.quantity])).toEqual([['soup', 1, 2]]);
    expect(changes.steps.map((p) => [p.id, !!p.before, !!p.after])).toEqual([
      ['roast', true, true],
      ['rest', false, true],
      ['heat', true, false],
    ]);
  });

  it('lists quick screens on their own, never as a card field', () => {
    const quick = { id: 'quick-roast', section: 'Roast', title: 'Roast', text: 'Heat to 325°F and roast 3 hours.', uses: [{ ref: 'roast' }, { ref: 'soup' }] };
    const changes = recipeChanges(live, { ...live, quickSteps: [quick] });
    expect(changes.fields).toEqual([]);
    expect(changes.quickSteps).toEqual([{ id: 'quick-roast', after: quick }]);
  });
});
