import { basedOn, variationOf, type Drafted } from '../../api/basedOn';
import type { Ingredient, Recipe, Step } from '../../api/types';
import { ingredientLine } from './ingredientLine';
import { recipeChanges, type RecipeChanges } from './diff';

/** What someone says is different in their version of a recipe in the box. Any part may be empty. */
export interface Differences {
  /** In their own words, or a whole recipe pasted in. */
  say: string;
  /** Ingredient id → what they use, or null when they leave it out. */
  ingredients: Record<string, string | null>;
  added: string[];
  /** Step id → what they do differently. */
  steps: Record<string, string>;
}

export const noDifferences = (): Differences => ({ say: '', ingredients: {}, added: [], steps: {} });

export const countDifferences = (d: Differences) =>
  (d.say.trim() ? 1 : 0) + Object.keys(d.ingredients).length + d.added.length + Object.keys(d.steps).length;

/** The differences as the text the agent works from, and that the admin reads. */
export function describeDifferences(base: Recipe, d: Differences): string {
  const line = (i: Ingredient) => `${ingredientLine(i)}${base.sections.length > 1 ? ` (${i.section})` : ''}`;
  const ingredients = [
    ...base.ingredients
      .filter((i) => i.id in d.ingredients)
      .map((i) => (d.ingredients[i.id] === null ? `- Leave out: ${line(i)}` : `- Instead of ${line(i)}: ${d.ingredients[i.id]}`)),
    ...d.added.map((a) => `- Add: ${a}`),
  ];
  const steps = base.steps.flatMap((s: Step, n) => (d.steps[s.id] ? [`- Step ${n + 1}, ${s.title}: ${d.steps[s.id]}`] : []));
  return [
    `Like ${base.title}, with these changes.`,
    d.say.trim(),
    ingredients.length ? `Ingredients:\n${ingredients.join('\n')}` : '',
    steps.length ? `Steps:\n${steps.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export interface VersionReview {
  /** The recipe it's based on, as it was when the draft was written. */
  base: Recipe;
  changes: RecipeChanges;
  /** Ids of the steps that are new or differ. */
  steps: Set<string>;
  /** The first recipe changed since, so this gets those updates when it goes in. */
  updated: boolean;
  /** Why it no longer fits the first recipe as it is now. */
  problem?: string;
}

/** A new recipe's draft beside the recipe it's based on. Undefined when it isn't based on one. */
export function reviewVersion(draft: Drafted, box: Recipe[] = []): VersionReview | undefined {
  const now = draft.basedOn ? box.find((r) => r.slug === draft.basedOn) : undefined;
  const base = draft.baseThen ?? now;
  if (!draft.basedOn || !base) return undefined;
  const changes = recipeChanges(base, draft);
  const since = now && recipeChanges(base, now);
  let problem: string | undefined;
  try {
    if (now) basedOn(now, variationOf(base, draft));
  } catch (error) {
    problem = (error as Error).message;
  }
  return {
    base,
    changes,
    steps: new Set(changes.steps.filter((p) => p.after).map((p) => p.id)),
    updated: !!since && Object.values(since).some((list) => list.length > 0),
    problem,
  };
}
