// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { allRecipes } from '../../api/recipes';
import { butteryRolls } from '../../api/recipes/buttery-rolls';
import type { Recipe } from '../../api/types';
import { reachOf } from './reach';

const reach = (change: (r: Recipe) => void) => {
  const after = structuredClone(butteryRolls);
  change(after);
  return reachOf(butteryRolls, after, allRecipes);
};
const step = (r: Recipe, id: string) => r.steps.find((s) => s.id === id)!;

describe('what a change to Buttery Rolls does to Garlic Parmesan Butter Rolls', () => {
  it('reaches a shared step', () => {
    const [garlic] = reach((r) => (step(r, 'shape').text = 'Roll them tight.'));
    expect(garlic.recipe.slug).toBe('garlic-parmesan-butter-rolls');
    expect([garlic.changes, garlic.keeps, garlic.problems]).toEqual([['Shape the rolls'], [], []]);
  });

  it('splits a step where only some parts are its own: the tip changes, the directions stay', () => {
    const [garlic] = reach((r) => {
      step(r, 'rise-1').tip = 'Mark the bowl.';
      step(r, 'rise-1').text = 'Rise 50 minutes.';
    });
    expect(garlic.changes).toEqual(['Let the dough rise: only the tip']);
    expect(garlic.keeps.map((k) => [k.label, k.parts])).toEqual([['Let the dough rise', ['directions']]]);
  });

  it("doesn't mix up a step and an ingredient with the same id", () => {
    const [garlic] = reach((r) => {
      step(r, 'flour').tip = 'Go slowly.';
      r.ingredients.find((i) => i.id === 'flour')!.quantity = 5;
    });
    expect(garlic.changes).toEqual(['all-purpose flour']);
    expect(garlic.keeps.map((k) => [k.label, k.parts])).toEqual([['Beat in the flour, a cup at a time', ['tip']]]);
  });

  it('names new and removed things, ingredients and card fields', () => {
    const [garlic] = reach((r) => {
      r.ingredients.find((i) => i.id === 'sugar')!.quantity = 0.5;
      r.steps.push({ id: 'rest', section: 'Rolls', title: 'Rest', text: 'Rest 5 minutes.' });
      r.steps = r.steps.filter((s) => s.id !== 'divide');
      r.cookMinutes = 25;
      r.prepMinutes = 50;
    });
    expect(garlic.changes).toEqual(['cook time', 'granulated sugar', 'Rest (new)', 'Cut into 16 pieces (taken out)']);
    expect(garlic.keeps.map((k) => k.label)).toEqual(['prep time']);
  });

  it('reports a change it cannot take', () => {
    const [garlic] = reach((r) => (r.ingredients = r.ingredients.filter((i) => i.id !== 'egg')));
    expect(garlic.problems.join()).toContain('"egg"');
  });

  it('says it stays the same for a story, and nothing at all without a change', () => {
    const [garlic] = reach((r) => (r.story = 'Every Thanksgiving.'));
    expect([garlic.changes, garlic.keeps, garlic.problems]).toEqual([[], [], []]);
    expect(reach(() => {})).toEqual([]);
  });
});
