import type { Note, Recipe } from '../api/types';
import { useStored } from './storage';

/** Choice id → option id. Missing or unknown entries fall back to the choice's default, else its first option. */
export type Picks = Record<string, string>;

export const parsePicks = (raw: unknown): Picks | undefined =>
  raw && typeof raw === 'object' && !Array.isArray(raw) && Object.values(raw).every((v) => typeof v === 'string')
    ? (raw as Picks)
    : undefined;

/** The cook's choices for a recipe (which frosting, ...); remembered per recipe. */
export const usePicks = (slug: string) => useStored<Picks>(`picks.${slug}`, parsePicks, {});

/** The option in effect for each of the recipe's choices; one that isn't offered (`Choice.when`) is left out. */
export function resolvePicks(recipe: Recipe, picks: Picks): Picks {
  const chosen: Picks = {};
  for (const c of recipe.choices ?? []) {
    if (c.when && chosen[c.when.choice] !== c.when.option) continue;
    const has = (id: string | undefined) => id !== undefined && c.options.some((o) => o.id === id);
    chosen[c.id] = has(picks[c.id]) ? picks[c.id] : has(c.default) ? c.default! : c.options[0].id;
  }
  return chosen;
}

/** The recipe as the cook will make it: only the ingredients and steps for the picked options. */
export function applyPicks(recipe: Recipe, picks: Picks): Recipe {
  if (!recipe.choices?.length) return recipe;
  const chosen = resolvePicks(recipe, picks);
  const keep = (x: { when?: { choice: string; option: string } }) => !x.when || chosen[x.when.choice] === x.when.option;
  const ingredients = recipe.ingredients.filter(keep);
  // A step can list every option's ingredient ("lemon rind" and "lemon extract"); it shows the picked one.
  const kept = new Set(ingredients.map((i) => i.id));
  const steps = recipe.steps.filter(keep).map((s) => ({
    ...s,
    uses: s.uses?.filter((u) => kept.has(u.ref)),
    checklist: s.checklist?.filter((c) => !c.use || kept.has(c.use.ref)),
  }));
  const notes = recipe.notes?.filter((n) => typeof n === 'string' || keep(n));
  return { ...recipe, ingredients, steps, ...(notes ? { notes } : {}) };
}

/** A note's words, whether or not it is tied to a choice. */
export const noteText = (n: Note): string => (typeof n === 'string' ? n : n.text);

/**
 * Fills in choices with `recipesTagged`: one option per recipe in the box with the
 * tag, and one copy of each `recipeFrom` ingredient per option, linked to that
 * recipe. `applyPicks` then keeps the picked copy.
 */
export function fillRecipeChoices(recipe: Recipe, box: Recipe[]): Recipe {
  const tagged = recipe.choices?.filter((c) => c.recipesTagged);
  if (!tagged?.length) return recipe;
  const offered = new Map(
    tagged.map((c) => [
      c.id,
      box
        .filter((r) => r.slug !== recipe.slug && r.tags?.includes(c.recipesTagged!))
        .sort((a, b) => a.title.localeCompare(b.title)),
    ]),
  );
  return {
    ...recipe,
    choices: recipe.choices!.map((c) =>
      c.recipesTagged ? { ...c, options: offered.get(c.id)!.map((r) => ({ id: r.slug, label: r.title })) } : c,
    ),
    ingredients: recipe.ingredients.flatMap((ing) => {
      const options = ing.recipeFrom ? offered.get(ing.recipeFrom) : undefined;
      if (!options) return [ing];
      return options.map((r) => {
        const toBuy = r.ingredients.find((x) => x.buy);
        const buyName = toBuy && (typeof toBuy.buy === 'string' ? toBuy.buy : toBuy.name);
        return {
          ...ing,
          name: r.title.toLowerCase(),
          recipe: r.slug,
          buy: buyName ? `${buyName[0].toUpperCase()}${buyName.slice(1)} (for the ${r.title.toLowerCase()})` : undefined,
          when: { choice: ing.recipeFrom!, option: r.slug },
        };
      });
    }),
  };
}
