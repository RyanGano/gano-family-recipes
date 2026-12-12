import { describe, expect, it } from 'vitest';
import { peppermintBars } from '../api/recipes/peppermint-bars';
import { tripleLayerBrownies } from '../api/recipes/triple-layer-brownies';
import { inCategory } from './category';

describe('inCategory', () => {
  it('lists a recipe under its own category and every category it is also in', () => {
    expect(inCategory(peppermintBars, 'Holiday')).toBe(true);
    expect(inCategory(peppermintBars, 'Desserts')).toBe(true);
    expect(inCategory(peppermintBars, 'Cookies')).toBe(false);
  });

  it('lists a recipe with no extra categories only under its own', () => {
    expect(inCategory(tripleLayerBrownies, 'Desserts')).toBe(true);
    expect(inCategory(tripleLayerBrownies, 'Holiday')).toBe(false);
  });
});
