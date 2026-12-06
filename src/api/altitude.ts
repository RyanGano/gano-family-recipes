import type { Choice, Ingredient, Recipe, Step, When } from './types';

/** The "Altitude" picker. `withHighAltitude` adds it; recipes rarely use it directly. */
export const altitudeChoice: Choice = {
  id: 'altitude',
  label: 'Altitude',
  options: [
    { id: 'normal', label: 'Normal' },
    { id: 'high', label: 'High altitude', emoji: '⛰️' },
  ],
};

export const NORMAL_ALTITUDE: When = { choice: 'altitude', option: 'normal' };
export const HIGH_ALTITUDE: When = { choice: 'altitude', option: 'high' };

/** What changes at high altitude. Everything not listed stays the same. */
export interface HighAltitudeChanges {
  /** New amounts for existing ingredients, by id: `{ 'baking-powder': { quantity: 2.5 } }`. */
  ingredients?: Record<string, Partial<Pick<Ingredient, 'quantity' | 'maxQuantity' | 'unit' | 'note'>>>;
  /**
   * Ingredients only used at high altitude (water, extra flour). Each needs `addTo`: the
   * id of the step that uses it. They are tagged `HIGH_ALTITUDE` for you.
   */
  add?: (Omit<Ingredient, 'when'> & { addTo: string })[];
  /** Changed fields for existing steps, by id: a hotter `temperature`, shorter `timers`, a new `tip`. */
  steps?: Record<string, Partial<Omit<Step, 'id' | 'section' | 'when'>>>;
}

/**
 * Adds the "Altitude" picker (Normal / High altitude) to a recipe. Each changed
 * ingredient or step is kept as is for "Normal" and gets a `<id>-high` copy for
 * "High altitude"; steps that use a changed ingredient list both, and only the picked
 * one shows. Checklist items for a changed ingredient are copied the same way.
 */
export function withHighAltitude(recipe: Recipe, changes: HighAltitudeChanges): Recipe {
  const changedIngredients = changes.ingredients ?? {};
  const changedSteps = changes.steps ?? {};
  const high = (id: string) => `${id}-high`;
  const isChanged = (ref: string) => ref in changedIngredients;
  for (const id of [...Object.keys(changedIngredients), ...Object.keys(changedSteps)]) {
    const found = recipe.ingredients.some((i) => i.id === id) || recipe.steps.some((s) => s.id === id);
    if (!found) throw new Error(`${recipe.slug}: high-altitude change for unknown id "${id}"`);
  }

  const ingredients = recipe.ingredients.flatMap((ing): Ingredient[] =>
    isChanged(ing.id)
      ? [
          { ...ing, when: NORMAL_ALTITUDE },
          { ...ing, ...changedIngredients[ing.id], id: high(ing.id), when: HIGH_ALTITUDE },
        ]
      : [ing],
  );
  for (const { addTo: _, ...extra } of changes.add ?? []) ingredients.push({ ...extra, when: HIGH_ALTITUDE });

  const withCopies = (step: Step): Step => ({
    ...step,
    uses: [
      ...(step.uses ?? []).flatMap((u) => (isChanged(u.ref) ? [u, { ...u, ref: high(u.ref) }] : [u])),
      ...(changes.add ?? []).filter((a) => a.addTo === step.id).map((a) => ({ ref: a.id })),
    ],
    checklist: step.checklist?.flatMap((c) =>
      c.use && isChanged(c.use.ref) ? [c, { ...c, use: { ...c.use, ref: high(c.use.ref) } }] : [c],
    ),
  });
  const steps = recipe.steps.flatMap((s): Step[] => {
    const step = withCopies(s);
    if (!step.uses?.length) delete step.uses;
    if (!(s.id in changedSteps)) return [step];
    return [
      { ...step, when: NORMAL_ALTITUDE },
      { ...step, ...changedSteps[s.id], id: high(s.id), when: HIGH_ALTITUDE },
    ];
  });

  return { ...recipe, choices: [...(recipe.choices ?? []), altitudeChoice], ingredients, steps };
}
