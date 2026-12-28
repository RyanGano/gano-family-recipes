// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { basedOn, ownLines, variationOf } from './basedOn';
import { allRecipes } from './recipes';
import { butteryRolls } from './recipes/buttery-rolls';
import type { Recipe } from './types';

const garlic = allRecipes.find((r) => r.slug === 'garlic-parmesan-butter-rolls')!;
const step = (r: Recipe, id: string) => r.steps.find((s) => s.id === id)!;
/** Garlic Parmesan as it would be if Buttery Rolls were changed. */
const garlicAfter = (change: (base: Recipe) => void) => {
  const base = structuredClone(butteryRolls);
  change(base);
  return basedOn(base, variationOf(butteryRolls, garlic));
};

describe('the two rolls', () => {
  it('are linked', () => {
    expect(garlic.basedOn).toBe('buttery-rolls');
  });

  it('share a better way to shape the rolls', () => {
    const after = garlicAfter((base) => (step(base, 'shape').text = 'Roll each piece under a cupped hand.'));
    expect(step(after, 'shape').text).toBe('Roll each piece under a cupped hand.');
  });

  it('share a new tip on the first rise, while the garlic dough keeps its longer time', () => {
    const after = garlicAfter((base) => {
      step(base, 'rise-1').tip = 'Mark the bowl.';
      step(base, 'rise-1').text = 'Let it rise about 50 minutes.';
    });
    expect(step(after, 'rise-1').tip).toBe('Mark the bowl.');
    expect(step(after, 'rise-1').text).toContain('1 to 1½ hours');
    expect(step(after, 'rise-1').timers![0].maxSeconds).toBe(5400);
  });

  it('share a step, an ingredient amount and equipment added to Buttery Rolls', () => {
    const after = garlicAfter((base) => {
      base.steps.splice(base.steps.findIndex((s) => s.id === 'shape') + 1, 0, { id: 'gap', section: 'Rolls', title: 'Space them', text: 'Leave a gap.' });
      base.ingredients.find((i) => i.id === 'sugar')!.quantity = 0.5;
      base.equipment!.push('Bench scraper');
    });
    const ids = after.steps.map((s) => s.id);
    expect(ids.slice(ids.indexOf('shape'), ids.indexOf('shape') + 3)).toEqual(['shape', 'gap', 'rise-2']);
    expect(after.ingredients.find((i) => i.id === 'sugar')!.quantity).toBe(0.5);
    expect(after.equipment).toContain('Bench scraper');
    expect(after.equipment).toContain('Fine grater');
  });

  it("don't share their notes, story or who they're from", () => {
    const after = garlicAfter((base) => (base.story = 'Every Thanksgiving.'));
    expect([after.story, after.from]).toEqual([undefined, undefined]);
    expect(after.notes).toHaveLength(1);
  });

  it('fail loudly when Buttery Rolls loses a step the garlic rolls change', () => {
    expect(() => garlicAfter((base) => (base.steps = base.steps.filter((s) => s.id !== 'rise-1')))).toThrow(/garlic-parmesan-butter-rolls is based on buttery-rolls.*"rise-1"/);
  });

  it('mark only the lines that read differently on the card', () => {
    const own = ownLines(butteryRolls, garlic);
    expect(own.ingredients.has('garlic')).toBe(true);
    expect(own.ingredients.has('flour')).toBe(false);
    expect([...own.steps]).toEqual(['grate-cheese', 'flavor', 'rise-1', 'rise-2', 'melt-butter', 'garlic-butter', 'brush-1', 'bake', 'brush-2', 'cool']);
  });
});

describe('basedOn', () => {
  it('refuses a recipe based on one that is itself based on another', () => {
    expect(() => basedOn(garlic, { slug: 'x', title: 'X' })).toThrow('Base it on buttery-rolls');
  });

  it('gets any recipe back from its differences: moved, removed and dropped fields too', () => {
    const recipe = structuredClone(butteryRolls);
    recipe.basedOn = 'buttery-rolls';
    recipe.steps.reverse();
    recipe.ingredients.shift();
    delete recipe.steps[0].tip;
    delete recipe.waitTime;
    delete recipe.quickSteps;
    expect(basedOn(butteryRolls, variationOf(butteryRolls, recipe))).toEqual(recipe);
  });

  it("doesn't count reordered fields as a difference", () => {
    const flipped = { ...butteryRolls, steps: butteryRolls.steps.map((s) => Object.fromEntries(Object.entries(s).reverse()) as unknown as typeof s) };
    expect(variationOf(butteryRolls, flipped).steps).toBeUndefined();
  });
});
