/**
 * A recipe based on another one in the box: Garlic Parmesan Butter Rolls is Buttery Rolls with a
 * few changes. Its file holds only what's different, so a better way to shape the rolls is written
 * once, in Buttery Rolls, and shows in both.
 *
 * `basedOn` puts the full recipe together when the recipes load, so the rest of the site sees an
 * ordinary recipe. `variationOf` goes the other way, for the publish step.
 */
import type { Ingredient, Recipe, Step } from './types';

/**
 * A new or changed item of a list. A changed one gives only the fields that differ (null takes a
 * field off) and keeps following the first recipe for the rest. A new one needs `after`: the id of
 * the item it follows, or null to go first. `after` on a changed item moves it.
 */
export type Change<T extends { id: string }> = { id: string; after?: string | null } & { [K in Exclude<keyof T, 'id'>]?: T[K] | null };

/** Card fields taken from the first recipe unless the variation gives its own (null for none). */
const SHARED = ['category', 'alsoIn', 'tags', 'yield', 'prepMinutes', 'cookMinutes', 'waitTime', 'stamps', 'sections', 'choices', 'routine'] as const;
/** Card fields that are never taken from the first recipe: they're about that recipe alone. */
const OWN = ['slug', 'title', 'from', 'sharedBy', 'source', 'story', 'goesWith', 'notes', 'photos'] as const;
const LISTS = ['ingredients', 'steps', 'quickSteps', 'equipment'] as const;

type Shared = (typeof SHARED)[number];

export type Variation = Pick<Recipe, (typeof OWN)[number]> & { [K in Shared]?: Recipe[K] | null } & {
  /** `id` is the thing itself: `{ id: 'Fine grater', after: 'Sharp knife' }`. */
  equipment?: Change<{ id: string }>[];
  ingredients?: Change<Ingredient>[];
  steps?: Change<Step>[];
  quickSteps?: Change<Step>[];
  /** Ids of the first recipe's items this one doesn't have. */
  leaveOut?: { [K in (typeof LISTS)[number]]?: string[] };
};

/** The full recipe: `base` with the variation's changes. */
export function basedOn(base: Recipe, variation: Variation): Recipe {
  if (base.basedOn) throw new Error(`${variation.slug} can't be based on ${base.slug}, which is itself based on ${base.basedOn}. Base it on ${base.basedOn}.`);
  const { equipment, ingredients, steps, quickSteps, leaveOut = {}, ...card } = variation;
  const list = <T extends { id: string }>(kind: string, items: T[], changes?: Change<T>[], out?: string[]) => {
    try {
      return applyChanges(items, changes, out);
    } catch (error) {
      throw new Error(`${variation.slug} is based on ${base.slug}, but its ${kind} don't fit: ${(error as Error).message}`);
    }
  };
  const gear = list('equipment', asItems(base.equipment), equipment, leaveOut.equipment).map((e) => e.id);
  const quick = list('quickSteps', base.quickSteps ?? [], quickSteps, leaveOut.quickSteps);
  const shared = Object.fromEntries(SHARED.map((k) => [k, base[k]]));
  return withoutEmpty({
    ...shared,
    ...card,
    basedOn: base.slug,
    equipment: gear.length ? gear : null,
    ingredients: list('ingredients', base.ingredients, ingredients, leaveOut.ingredients),
    steps: list('steps', base.steps, steps, leaveOut.steps),
    quickSteps: quick.length ? quick : null,
  }) as unknown as Recipe;
}

/** What `recipe` changes from `base`, so that `basedOn(base, variationOf(base, recipe))` is `recipe` again. */
export function variationOf(base: Recipe, recipe: Recipe): Variation {
  const out: Record<string, unknown> = {};
  for (const k of OWN) if (recipe[k] !== undefined) out[k] = recipe[k];
  for (const k of SHARED) if (!same(base[k], recipe[k])) out[k] = recipe[k] ?? null;
  const leaveOut: Record<string, string[]> = {};
  const lists = {
    equipment: [asItems(base.equipment), asItems(recipe.equipment)],
    ingredients: [base.ingredients, recipe.ingredients],
    steps: [base.steps, recipe.steps],
    quickSteps: [base.quickSteps ?? [], recipe.quickSteps ?? []],
  } as unknown as Record<string, [Item[], Item[]]>;
  for (const [kind, [before, after]] of Object.entries(lists)) {
    const { changes, gone } = changesBetween(before, after);
    if (changes.length) out[kind] = changes;
    if (gone.length) leaveOut[kind] = gone;
  }
  if (Object.keys(leaveOut).length) out.leaveOut = leaveOut;
  return out as unknown as Variation;
}

/**
 * The lines on a recipe's card that read differently from the recipe it's based on, by id.
 * Fields the card doesn't show, such as a cook-mode tip, don't count.
 */
export function ownLines(base: Recipe, recipe: Recipe): { ingredients: Set<string>; steps: Set<string> } {
  const differing = <T extends { id: string }>(before: T[], after: T[], shown: (keyof T)[]) => {
    const old = new Map(before.map((x) => [x.id, x]));
    return new Set(after.filter((x) => !old.has(x.id) || shown.some((k) => !same(old.get(x.id)![k], x[k]))).map((x) => x.id));
  };
  return {
    ingredients: differing(base.ingredients, recipe.ingredients, ['quantity', 'maxQuantity', 'unit', 'name', 'note']),
    steps: differing(base.steps, recipe.steps, ['text', 'warning', 'picture', 'timers']),
  };
}

type Item = { id: string; [field: string]: unknown };

const asItems = (list: string[] = []) => list.map((id) => ({ id }));

function applyChanges<T extends { id: string }>(base: T[], changes: Change<T>[] = [], leaveOut: string[] = []): T[] {
  const list = base.filter((x) => !leaveOut.includes(x.id));
  for (const { after, ...fields } of changes) {
    const at = list.findIndex((x) => x.id === fields.id);
    if (at < 0 && after === undefined) throw new Error(`"${fields.id}" isn't in the first recipe any more. Give it "after" and all its fields, or take the change out.`);
    const item = withoutEmpty({ ...list[at], ...fields }) as unknown as T;
    if (after === undefined) {
      list[at] = item;
      continue;
    }
    if (at >= 0) list.splice(at, 1);
    const before = after === null ? -1 : list.findIndex((x) => x.id === after);
    if (after !== null && before < 0) throw new Error(`"${fields.id}" goes after "${after}", which isn't there.`);
    list.splice(before + 1, 0, item);
  }
  return list;
}

function changesBetween(base: Item[], items: Item[]): { changes: Change<Item>[]; gone: string[] } {
  const now = new Set(items.map((x) => x.id));
  const old = new Map(base.map((x) => [x.id, x]));
  // Follows the order applyChanges works in, so `after` is only given where it's needed.
  const order = base.map((x) => x.id).filter((id) => now.has(id));
  const changes: Change<Item>[] = [];
  items.forEach((item, n) => {
    const before = old.get(item.id);
    const change: Record<string, unknown> = { id: item.id };
    if (order[n] !== item.id) {
      if (order.includes(item.id)) order.splice(order.indexOf(item.id), 1);
      order.splice(n, 0, item.id);
      change.after = n ? items[n - 1].id : null;
    }
    for (const k of new Set([...Object.keys(item), ...Object.keys(before ?? {})])) {
      if (!same(before?.[k], item[k])) change[k] = item[k] ?? null;
    }
    if (Object.keys(change).length > 1) changes.push(change as Change<Item>);
  });
  return { changes, gone: base.map((x) => x.id).filter((id) => !now.has(id)) };
}

function withoutEmpty(o: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
}

/** Equal whatever order the fields are in, so a reordered draft doesn't count as a change. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a, b].map((o) => withUndefinedOut(o as Record<string, unknown>));
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => k in y && same(x[k], y[k]));
}

const withUndefinedOut = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
