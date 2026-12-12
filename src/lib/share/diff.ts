import type { Ingredient, Recipe, Step } from '../../api/types';

export interface Pair<T> {
  id: string;
  /** Missing when it's new. */
  before?: T;
  /** Missing when it was removed. */
  after?: T;
}

export interface RecipeChanges {
  /** Card fields that changed, by name ("title", "yield", ...). */
  fields: Pair<unknown>[];
  ingredients: Pair<Ingredient>[];
  steps: Pair<Step>[];
  /** The experienced cook's screens (`quickSteps`), compared the same way as `steps`. */
  quickSteps: Pair<Step>[];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Pairs items by id, in the new order with removed ones after, keeping only those that differ. */
function pairs<T extends { id: string }>(before: T[], after: T[]): Pair<T>[] {
  const old = new Map(before.map((x) => [x.id, x]));
  const now = new Set(after.map((x) => x.id));
  const all: Pair<T>[] = [
    ...after.map((x) => ({ id: x.id, before: old.get(x.id), after: x })),
    ...before.filter((x) => !now.has(x.id)).map((x) => ({ id: x.id, before: x })),
  ];
  return all.filter((p) => !same(p.before, p.after));
}

/** What a change to a live recipe alters: the card's fields, ingredients, screens and quick screens. Photos aren't compared. */
export function recipeChanges(before: Recipe, after: Recipe): RecipeChanges {
  const skip = new Set(['ingredients', 'steps', 'quickSteps', 'photos', 'sharedBy']);
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => !skip.has(k)) as (keyof Recipe)[];
  return {
    fields: keys.filter((k) => !same(before[k], after[k])).map((k) => ({ id: k, before: before[k], after: after[k] })),
    ingredients: pairs(before.ingredients, after.ingredients),
    steps: pairs(before.steps, after.steps),
    quickSteps: pairs(before.quickSteps ?? [], after.quickSteps ?? []),
  };
}
