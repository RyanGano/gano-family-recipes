import type { Ingredient, Recipe, Step } from '../../api/types';
import { basedOn, same, variationAfter, variationOf, type AlsoChange } from '../../api/basedOn';
import { validateRecipe } from '../validate';
import { recipeChanges, type Pair } from './diff';

/** What a change to a recipe does to one that's based on it. */
export interface Reach {
  recipe: Recipe;
  /** What changes there too, as short labels: "Shape the rolls", "granulated sugar". */
  changes: string[];
  /** What the change touches that this recipe has its own version of, so it stays as it is. */
  keeps: Kept[];
  /** What it has its own version of, rewritten along with the change (the draft's `alsoChange`). */
  rewrites: Rewrite[];
  /** Why the change can't go in: it takes away something this recipe needs. */
  problems: string[];
}

export interface Rewrite {
  id: string;
  label: string;
  before: Step | Ingredient;
  after: Step | Ingredient;
}

export interface Kept {
  /** With its list in front: a step and an ingredient may have the same id. */
  id: string;
  label: string;
  /** Which parts stay: "directions", "timer". */
  parts: string[];
  /** The step or ingredient as this recipe has it. Missing for the card's own fields. */
  step?: Step;
  ingredient?: Ingredient;
}

const FIELDS: Record<string, string> = {
  alsoIn: 'other tabs',
  yield: 'how much it makes',
  prepMinutes: 'prep time',
  cookMinutes: 'cook time',
  waitTime: 'waiting time',
  equipment: "what you'll need",
};
const PARTS: Record<string, string> = {
  text: 'directions',
  timers: 'timer',
  uses: 'ingredients',
  whileWaiting: '“while you wait”',
  nightBefore: '“night before”',
  maxQuantity: 'amount',
  quantity: 'amount',
};
const LISTS = ['ingredients', 'steps', 'quickSteps'] as const;
const named = (names: Record<string, string>, k: string) => names[k] ?? k;

/** The recipes in the box based on this one. */
export const variationsOf = (slug: string | null | undefined, box: Recipe[] = []) => box.filter((r) => !!slug && r.basedOn === slug);

/** What `before` becoming `after` does to each recipe based on it. Empty when nothing changed, or none is. */
export function reachOf(before: Recipe, after: Recipe & { alsoChange?: AlsoChange }, box: Recipe[]): Reach[] {
  const base = recipeChanges(before, after);
  if (!Object.values(base).some((list) => list.length)) return [];
  return variationsOf(before.slug, box).map((recipe) => {
    const own = variationOf(before, recipe);
    const also = after.alsoChange?.[recipe.slug];
    let next: Recipe;
    try {
      next = basedOn(after, variationAfter(before, after, recipe, also));
    } catch (error) {
      return { recipe, changes: [], rewrites: [], keeps: [], problems: [(error as Error).message] };
    }
    const kept = <T extends { id: string }>(pairs: Pair<T>[], ownChanges: { id: string }[] = []) =>
      pairs.flatMap(({ id, before: was, after: now }) => {
        const mine = ownChanges.find((c) => c.id === id) as Record<string, unknown> | undefined;
        if (!was || !now || !mine) return [];
        const parts = Object.keys({ ...was, ...now }).filter((k) => {
          const [a, b] = [was, now].map((x) => (x as Record<string, unknown>)[k]);
          return k in mine && !same(a, b) && !same(b ?? null, mine[k]);
        });
        return parts.length ? [{ id, parts: [...new Set(parts.map((k) => named(PARTS, k)))] }] : [];
      });
    const keptSteps = (list: 'steps' | 'quickSteps', suffix = '') =>
      kept(base[list], own[list]).map((k) => {
        const step = recipe[list]!.find((s) => s.id === k.id)!;
        return { ...k, id: `${list}:${k.id}`, label: step.title + suffix, step };
      });
    const rewritten = new Set<string>(LISTS.flatMap((list) => (also?.[list] ?? []).map((x) => `${list}:${x.id}`)));
    const rewrites = LISTS.flatMap((list) =>
      (also?.[list] ?? []).flatMap(({ id }): Rewrite[] => {
        const [was, now] = [recipe, next].map((r) => (r[list] as (Step | Ingredient)[]).find((x) => x.id === id));
        if (!was || !now || same(was, now)) return [];
        return [{ id: `${list}:${id}`, label: 'title' in now ? now.title + (list === 'quickSteps' ? ' (quick screen)' : '') : now.name, before: was, after: now }];
      }),
    );
    const keeps: Kept[] = [
      ...base.fields.flatMap(({ id, after: now }) => {
        const mine = (own as unknown as Record<string, unknown>)[id];
        // Equipment is combined item by item, and the rest here (title, story, notes) is never shared.
        const shared = !['title', 'from', 'source', 'story', 'goesWith', 'notes', 'equipment', 'basedOn'].includes(id);
        return shared && !(also?.card && id in also.card) && mine !== undefined && !same(now ?? null, mine) ? [{ id, label: named(FIELDS, id), parts: [] }] : [];
      }),
      ...kept(base.ingredients, own.ingredients).map((k) => {
        const ingredient = recipe.ingredients.find((i) => i.id === k.id)!;
        return { ...k, id: `ingredients:${k.id}`, label: ingredient.name, ingredient };
      }),
      ...keptSteps('steps'),
      ...keptSteps('quickSteps', ' (quick screen)'),
    ].filter((k) => !rewritten.has(k.id));
    // Something that partly changes and partly stays is in both lists, so say which part changes.
    const alsoKept = new Set(keeps.map((k) => k.id));
    const changed = <T extends { id: string }>(list: string, pairs: Pair<T>[], name: (x: T) => string, suffix = '') =>
      pairs.filter((p) => !rewritten.has(`${list}:${p.id}`)).map(({ id, before: was, after: now }) => {
        if (!was) return `${name(now!)}${suffix} (new)`;
        if (!now) return `${name(was)}${suffix} (taken out)`;
        if (!alsoKept.has(`${list}:${id}`)) return name(now) + suffix;
        const parts = (Object.keys({ ...was, ...now }) as (keyof T & string)[]).filter((k) => !same(was[k], now[k]));
        return `${name(now)}${suffix}: only the ${[...new Set(parts.map((k) => named(PARTS, k)))].join(', ')}`;
      });
    const theirs = recipeChanges(recipe, next);
    const changes = [
      ...theirs.fields.map((p) => named(FIELDS, p.id)),
      ...changed('ingredients', theirs.ingredients, (i) => i.name),
      ...changed('steps', theirs.steps, (x) => x.title),
      ...changed('quickSteps', theirs.quickSteps, (x) => x.title, ' (quick screen)'),
    ];
    const newBox = box.filter((r) => r.slug !== recipe.slug).map((r) => (r.slug === before.slug ? after : r));
    return { recipe, changes, rewrites, keeps, problems: validateRecipe(next, newBox) };
  });
}
