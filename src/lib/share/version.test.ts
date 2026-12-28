import { describe, expect, it } from 'vitest';
import { basedOn, variationOf, versionOf, type Drafted } from '../../api/basedOn';
import { allRecipes } from '../../api/recipes';
import { validateRecipe } from '../validate';
import { describeDifferences, noDifferences, reviewVersion } from './version';

const rolls = allRecipes.find((r) => r.slug === 'buttery-rolls')!;
const draftOf = (edit: (d: Drafted) => void = () => {}) => {
  const d = structuredClone({ ...versionOf(rolls), slug: 'honey-rolls', title: 'Honey Rolls' });
  edit(d);
  return d;
};
const step = (r: Drafted, id: string) => r.steps.find((s) => s.id === id)!;

describe('a new version of a recipe', () => {
  it.each(allRecipes.filter((r) => !r.basedOn).map((r) => [r.slug, r] as const))('starts as a valid recipe from %s', (_slug, base) => {
    const { baseThen, ...draft } = { ...versionOf(base), slug: 'my-version', title: 'My Version' };
    expect(validateRecipe(draft, allRecipes)).toEqual([]);
    expect(basedOn(base, variationOf(baseThen!, draft))).toEqual(draft);
  });

  it('writes what was tapped as text the agent can follow', () => {
    const brushing = rolls.ingredients.at(-1)!;
    const text = describeDifferences(rolls, { say: 'With honey.', ingredients: { milk: '1 cup buttermilk', [brushing.id]: null }, added: ['2 tablespoons honey'], steps: { 'rise-1': 'Takes 2 hours' } });
    expect(text).toContain('Like Buttery Rolls, with these changes.\n\nWith honey.\n\nIngredients:\n');
    expect(text).toMatch(/- Instead of .*milk.*: 1 cup buttermilk/);
    expect(text).toContain('- Leave out: ');
    expect(text).toContain('- Add: 2 tablespoons honey');
    expect(text).toMatch(/- Step \d+, Let the dough rise: Takes 2 hours/);
    expect(describeDifferences(rolls, noDifferences())).toBe('Like Buttery Rolls, with these changes.');
  });

  it('counts only the steps that differ, against the recipe as it was when drafted', () => {
    const draft = draftOf((d) => {
      step(d, 'rise-1').text = 'Let it rise for 2 hours.';
      step(d, 'shape').text = step(d.baseThen!, 'shape').text = 'The old way.';
    });
    const review = reviewVersion(draft, allRecipes)!;
    expect([...review.steps]).toEqual(['rise-1']);
    expect([review.updated, review.problem]).toEqual([true, undefined]);
    expect(reviewVersion(draftOf(), allRecipes)!.updated).toBe(false);
  });

  it('says when it changes a step the first recipe no longer has', () => {
    const draft = draftOf((d) => {
      d.steps.push({ ...step(d, 'shape'), id: 'gone' });
      d.baseThen!.steps.push({ ...step(d, 'shape'), id: 'gone', text: 'Before.' });
    });
    expect(reviewVersion(draft, allRecipes)!.problem).toContain('"gone"');
  });
});
