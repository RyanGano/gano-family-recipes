import { describe, expect, it } from 'vitest';
import { allRecipes } from './recipes';
import { splitGlossary } from '../lib/glossary';
import {
  buyList,
  formatAmount,
  formatClock,
  formatMinutes,
  formatTimerLength,
  nightBeforeNotice,
  recipeStamps,
  scaleIngredient,
  scaleUse,
  timeLine,
  yieldLine,
} from '../lib/format';
import { matchCommand } from '../lib/voice';
import { cookSteps } from '../lib/cookSteps';
import { applyPicks, fillRecipeChoices } from '../lib/choices';
import { sugarCookies } from './recipes/sugar-cookies';
import { findSubstitution, substituteFor } from '../lib/substitutions';
import { substitutions } from './substitutions';
import { cinnamonRolls } from './recipes/cinnamon-rolls';
import { forSpeech } from '../lib/speech';
import { breakfastPuffs } from './recipes/breakfast-puffs';
import { orangeTwists } from './recipes/orange-twists';
import { creamCheeseMints } from './recipes/cream-cheese-mints';

// Every recipe in the box must be internally consistent. These checks are
// what the add-recipe skill relies on to catch mistakes.
describe.each(allRecipes.map((r) => [r.slug, r] as const))('recipe %s', (_slug, recipe) => {
  it('has a url-safe slug', () => {
    expect(recipe.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('uses unique ingredient and step ids', () => {
    const ing = recipe.ingredients.map((i) => i.id);
    const steps = recipe.steps.map((s) => s.id);
    expect(new Set(ing).size).toBe(ing.length);
    expect(new Set(steps).size).toBe(steps.length);
  });

  it('only references sections that exist', () => {
    for (const x of [...recipe.ingredients, ...recipe.steps]) expect(recipe.sections).toContain(x.section);
  });

  it('only references ingredients that exist', () => {
    const ids = new Set(recipe.ingredients.map((i) => i.id));
    for (const step of recipe.steps) {
      for (const u of step.uses ?? []) expect(ids, `${step.id} → ${u.ref}`).toContain(u.ref);
      for (const c of step.checklist ?? []) {
        if (c.use) expect(ids, `${step.id} checklist → ${c.use.ref}`).toContain(c.use.ref);
        else expect(c.text, `${step.id} checklist item needs text or use`).toBeTruthy();
      }
    }
  });

  it('uses every ingredient in at least one step', () => {
    const used = new Set(
      recipe.steps.flatMap((s) => [...(s.uses ?? []), ...(s.checklist ?? []).flatMap((c) => (c.use ? [c.use] : []))]).map((u) => u.ref),
    );
    for (const i of recipe.ingredients) expect(used, `ingredient ${i.id} is never used`).toContain(i.id);
  });

  it('links only to recipes in the box, in batches', () => {
    for (const i of recipe.ingredients.filter((x) => x.recipe)) {
      expect(allRecipes.map((r) => r.slug), `ingredient ${i.id} links to ${i.recipe}`).toContain(i.recipe);
      expect(i.recipe).not.toBe(recipe.slug);
      expect(i.unit, `ingredient ${i.id} should be measured in batches`).toBe('batch');
    }
  });

  it('folds in only linked ingredients', () => {
    for (const s of recipe.steps.filter((x) => x.makesRecipe)) {
      const ing = recipe.ingredients.find((i) => i.id === s.makesRecipe);
      expect(ing?.recipe ?? ing?.recipeFrom, `${s.id} makesRecipe → ${s.makesRecipe}`).toBeTruthy();
    }
  });

  it('has sensible timers', () => {
    for (const t of recipe.steps.flatMap((s) => s.timers ?? [])) {
      expect(t.seconds).toBeGreaterThan(0);
      if (t.maxSeconds !== undefined) expect(t.maxSeconds).toBeGreaterThan(t.seconds);
    }
  });

  it('goes with recipes in the box that link back', () => {
    for (const g of recipe.goesWith ?? []) {
      const other = allRecipes.find((r) => r.slug === g.slug);
      expect(other, `goesWith ${g.slug}`).toBeTruthy();
      expect(g.slug).not.toBe(recipe.slug);
      expect(other?.goesWith?.map((x) => x.slug), `${g.slug} should link back to ${recipe.slug}`).toContain(recipe.slug);
    }
  });

  it('has a sensible yield range', () => {
    if (recipe.yield.maxAmount !== undefined) expect(recipe.yield.maxAmount).toBeGreaterThan(recipe.yield.amount);
  });

  it('has unique slugs across the box', () => {
    expect(allRecipes.filter((r) => r.slug === recipe.slug)).toHaveLength(1);
  });
});

describe('amount formatting', () => {
  it('turns decimals into kitchen fractions', () => {
    expect(formatAmount(0.5)).toBe('½');
    expect(formatAmount(1 / 3)).toBe('⅓');
    expect(formatAmount(1.5)).toBe('1½');
    expect(formatAmount(2 / 3 + 2)).toBe('2⅔');
    expect(formatAmount(2.97)).toBe('3');
    expect(formatAmount(0.01)).toBe('⅛');
  });

  it('scales and pluralises', () => {
    const flour = breakfastPuffs.ingredients.find((i) => i.id === 'flour')!;
    expect(scaleIngredient(flour, { scale: 0.5 })).toEqual({ amount: '1½ cups', name: 'all-purpose flour', note: undefined });
    const salt = breakfastPuffs.ingredients.find((i) => i.id === 'salt')!;
    expect(scaleIngredient(salt, { scale: 2 }).amount).toBe('1 teaspoon');
    const eggs = breakfastPuffs.ingredients.find((i) => i.id === 'eggs')!;
    expect(scaleIngredient(eggs, { scale: 0.5 })).toEqual({ amount: '1', name: 'egg', note: undefined });
  });

  it('shows a third of the milk for alternating additions', () => {
    expect(scaleUse(breakfastPuffs, { ref: 'milk', fraction: 1 / 3, label: 'milk (1st of 3)' }, 1)).toEqual({
      amount: '⅓ cup',
      name: 'milk (1st of 3)',
      note: undefined,
    });
    expect(scaleUse(breakfastPuffs, { ref: 'milk', fraction: 1 / 3 }, 2).amount).toBe('⅔ cup');
  });

  it('shows a range, and a step that uses part of it as an amount', () => {
    const flour = { id: 'flour', section: 'Dough', quantity: 6, maxQuantity: 7.5, unit: 'cup', name: 'bread flour' };
    expect(scaleIngredient(flour, { scale: 1 }).amount).toBe('6–7½ cups');
    expect(scaleIngredient(flour, { scale: 0.5 }).amount).toBe('3–3¾ cups');
    expect(scaleIngredient(flour, { scale: 1, quantity: 2 }).amount).toBe('2 cups');
    expect(scaleIngredient(flour, { scale: 2, quantity: 4, maxQuantity: 5.5 }).amount).toBe('8–11 cups');
  });

  it('formats clocks and timer lengths', () => {
    expect(formatClock(90)).toBe('1:30');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatTimerLength({ seconds: 1200, maxSeconds: 1500 })).toBe('20–25 min');
    expect(formatTimerLength({ seconds: 30 })).toBe('30 sec');
    expect(formatTimerLength({ seconds: 80 })).toBe('1 min 20 sec');
  });
});

describe('night-before notice', () => {
  it('is absent when no step is done the night before', () => {
    expect(nightBeforeNotice(breakfastPuffs)).toBeUndefined();
  });

  it('says optional prep is recommended, not required', () => {
    expect(nightBeforeNotice(orangeTwists)).toBe('Best started the night before (step 1), though it works without it.');
  });

  it('says required prep must be done', () => {
    const steps = orangeTwists.steps.map((s) => (s.nightBefore ? { ...s, nightBefore: 'required' as const } : s));
    expect(nightBeforeNotice({ ...orangeTwists, steps })).toBe('Start this the night before (step 1).');
  });
});

describe('recipe box card extras', () => {
  it('shows hands-off time after the active time', () => {
    expect(timeLine(orangeTwists)).toBe('60 min + 2½ hrs of rising');
    expect(timeLine(breakfastPuffs)).toBe('45 min');
    expect(formatMinutes(60)).toBe('1 hr');
    expect(formatMinutes(40)).toBe('40 min');
    expect(formatMinutes(24 * 60)).toBe('1 day');
    expect(formatMinutes(2 * 24 * 60)).toBe('2 days');
    expect(timeLine(creamCheeseMints)).toBe('60 min + 2 days of drying');
  });

  it('stamps night-before recipes, plus any stamps of their own', () => {
    expect(recipeStamps(breakfastPuffs)).toEqual([]);
    expect(recipeStamps(orangeTwists)).toEqual(['Start the night before']);
    expect(recipeStamps({ ...orangeTwists, stamps: ['Needs a candy thermometer'] })).toEqual([
      'Start the night before',
      'Needs a candy thermometer',
    ]);
  });

  it('lists what to buy once each, scaled', () => {
    expect(buyList(applyPicks(orangeTwists, {}), 1)).toEqual([
      '1 package yeast',
      '½ cup orange juice',
      'Fresh oranges (for the grated rind)',
      'Almond flavoring',
      'Orange flavoring',
    ]);
    expect(buyList(applyPicks(orangeTwists, {}), 2)[1]).toBe('1 cup orange juice');
    expect(buyList(applyPicks(breakfastPuffs, {}), 1)).toEqual([]);
  });

  it('lists the high-altitude amount to buy when high altitude is picked', () => {
    expect(buyList(applyPicks(orangeTwists, { altitude: 'high' }), 1)[0]).toBe('¾ package yeast');
  });
});

describe('voice commands', () => {
  it.each([
    ['next', 'next'],
    ['Next step please', 'next'],
    ['go back', 'back'],
    ['previous', 'back'],
    ['start the timer', 'timer'],
    ['stop the timer', 'stop'],
    ['repeat that', 'repeat'],
    ['what do I need', 'ingredients'],
    ['the puffs look great', undefined],
  ])('"%s" → %s', (heard, expected) => {
    expect(matchCommand(heard)).toBe(expected);
  });
});

describe('speech text', () => {
  it('reads fractions and temperatures naturally', () => {
    expect(forSpeech('1½ cups and ½ teaspoon at 350°F')).toBe('1 and 1/2 cups and 1/2 teaspoon at 350 degrees');
    expect(forSpeech('6–7½ cups')).toBe('6 to 7 and 1/2 cups');
  });
});

describe('glossary', () => {
  it('marks every form of a term, ignoring case', () => {
    const pieces = splitGlossary('Kneading is fun. Seal the lid, then burp it.');
    expect(pieces.map((p) => (typeof p === 'string' ? p : `[${p.term.term}:${p.text}]`))).toEqual([
      '[Knead:Kneading]',
      ' is fun. Seal the lid, then ',
      '[Burp:burp]',
      ' it.',
    ]);
  });

  it('prefers the longest match and leaves partial words alone', () => {
    const pieces = splitGlossary('Punch the dough down; the kneader waits.');
    expect(pieces.map((p) => (typeof p === 'string' ? p : `[${p.term.term}:${p.text}]`))).toEqual([
      '[Punch down:Punch the dough down]',
      '; the kneader waits.',
    ]);
  });
});

describe('cookSteps', () => {
  const rolls = applyPicks(fillRecipeChoices(cinnamonRolls, allRecipes), {});
  const screens = cookSteps(rolls, allRecipes);

  it('plays the frosting steps right after "Make the frosting", numbered 20a–20e', () => {
    const at = screens.findIndex((s) => s.step.id === 'make-frosting');
    expect(screens.slice(at, at + 7).map((s) => `${s.num} ${s.step.title}`)).toEqual([
      '20 Make the frosting',
      '20a Soften the cream cheese and butter',
      '20b Beat until smooth',
      '20c Beat in the vanilla',
      '20d Add the powdered sugar',
      '20e Beat until fluffy',
      '21 Let them cool',
    ]);
    expect(screens).toHaveLength(rolls.steps.length + 5);
  });

  it('scales folded-in amounts by the batches of frosting', () => {
    const vanilla = screens.find((s) => s.num === '20c');
    const use = vanilla?.step.uses?.[0];
    expect(vanilla && use && scaleUse(vanilla.owner, use, 0.5 * vanilla.factor).amount).toBe('¾ teaspoon');
  });

  it('folds in nothing when the linked recipe is missing', () => {
    expect(cookSteps(rolls, [])).toHaveLength(rolls.steps.length);
  });
});

describe('recipe choices', () => {
  it('only tags ingredients and steps with choices and options that exist', () => {
    for (const r of allRecipes) {
      for (const x of [...r.ingredients, ...r.steps]) {
        if (!x.when) continue;
        const choice = r.choices?.find((c) => c.id === x.when!.choice);
        expect(choice, `${r.slug}/${x.id} → ${x.when.choice}`).toBeTruthy();
        expect(choice!.options.map((o) => o.id)).toContain(x.when.option);
      }
      for (const i of r.ingredients.filter((x) => x.recipeFrom)) {
        expect(r.choices?.find((c) => c.id === i.recipeFrom)?.recipesTagged, `${r.slug}/${i.id} → ${i.recipeFrom}`).toBeTruthy();
      }
    }
  });

  it('makes cinnamon rolls with cream cheese frosting unless another frosting is picked', () => {
    const box = fillRecipeChoices(cinnamonRolls, allRecipes);
    const frostings = allRecipes.filter((r) => r.tags?.includes('frosting')).map((r) => r.slug).sort();
    expect(box.choices!.find((c) => c.id === 'frosting')!.options.map((o) => o.id).sort()).toEqual(frostings);

    const plain = applyPicks(box, {});
    expect(plain.ingredients.map((i) => i.name)).toContain('cream cheese frosting');
    expect(plain.ingredients.map((i) => i.name)).not.toContain('chocolate frosting');
    expect(buyList(plain, 1)).toContain('Cream cheese (for the cream cheese frosting)');

    const choc = applyPicks(box, { frosting: 'chocolate-frosting' });
    expect(choc.ingredients.map((i) => i.name)).toContain('chocolate frosting');
    expect(choc.ingredients.map((i) => i.name)).not.toContain('cream cheese frosting');
    expect(buyList(choc, 1)).not.toContain('Cream cheese (for the cream cheese frosting)');
    expect(choc.steps).toHaveLength(plain.steps.length);
    const folded = cookSteps(choc, allRecipes).filter((s) => s.part).map((s) => s.part!.recipe.title);
    expect(new Set(folded)).toEqual(new Set(['Chocolate Frosting']));
  });

  it('ignores a remembered pick that no longer exists', () => {
    const box = fillRecipeChoices(cinnamonRolls, allRecipes);
    expect(applyPicks(box, { frosting: 'chocolate' }).ingredients.map((i) => i.name)).toContain('cream cheese frosting');
  });

  it('starts sugar cookies with white buttercream frosting', () => {
    const cookies = applyPicks(fillRecipeChoices(sugarCookies, allRecipes), {});
    expect(cookies.ingredients.find((i) => i.id === 'frosting')).toMatchObject({ recipe: 'white-buttercream-frosting' });
  });
});

describe('frosting picked from the box', () => {
  const cookies = fillRecipeChoices(sugarCookies, allRecipes);

  it('offers every frosting recipe in the box', () => {
    const frostings = allRecipes.filter((r) => r.tags?.includes('frosting')).map((r) => r.slug);
    expect(frostings.length).toBeGreaterThan(1);
    expect(cookies.choices!.find((c) => c.id === 'frosting')!.options.map((o) => o.id).sort()).toEqual(frostings.sort());
  });

  it('links the frosting to the picked recipe and folds in its steps', () => {
    const made = applyPicks(cookies, { frosting: 'chocolate-frosting' });
    const frosting = made.ingredients.filter((i) => i.id === 'frosting');
    expect(frosting).toMatchObject([{ name: 'chocolate frosting', recipe: 'chocolate-frosting', quantity: 2 }]);
    expect(buyList(made, 1)).toContain('Unsweetened cocoa powder (for the chocolate frosting)');
    const folded = cookSteps(made, allRecipes).filter((s) => s.part);
    expect(new Set(folded.map((s) => s.part!.recipe.title))).toEqual(new Set(['Chocolate Frosting']));
    expect(folded[0].factor).toBe(2);
  });

  it('shows only the picked flavoring on the step that adds it', () => {
    const step = (picks: Record<string, string>) => applyPicks(cookies, picks).steps.find((s) => s.id === 'eggs')!;
    expect(step({}).uses!.map((u) => u.ref)).toEqual(['eggs', 'lemon']);
    expect(step({ flavoring: 'orange-extract' }).uses!.map((u) => u.ref)).toEqual(['eggs', 'orange-extract']);
  });
});

describe('substitutions', () => {
  const buttermilk = sugarCookies.ingredients.find((i) => i.id === 'buttermilk')!;
  const text = (view: ReturnType<typeof substituteFor>) =>
    view!.options.map((o) => o.lines.map((l) => [l.amount, l.name].filter(Boolean).join(' ')));

  it('measures the buttermilk swap for the amount in the recipe', () => {
    const one = substituteFor(buttermilk, { scale: 1 })!;
    expect(one.heading).toBe('Instead of 1 cup buttermilk');
    expect(text(one)).toEqual([['1 tablespoon lemon juice or vinegar', 'enough milk to make 1 cup'], ['1 cup plain yogurt']]);
    expect(one.options[0].note).toBe('Stir, then let it stand 5 minutes before using.');
  });

  it('converts spoons and cups as it scales', () => {
    expect(text(substituteFor(buttermilk, { scale: 2 }))[0]).toEqual(['2 tablespoons lemon juice or vinegar', 'enough milk to make 2 cups']);
    expect(text(substituteFor(buttermilk, { scale: 0.5 }))[0]).toEqual(['1½ teaspoons lemon juice or vinegar', 'enough milk to make ½ cup']);
    const bakingPowder = { id: 'bp', section: 'x', quantity: 2, unit: 'tablespoon', name: 'baking powder' };
    expect(text(substituteFor(bakingPowder, { scale: 1 }))).toEqual([['1 tablespoon cream of tartar', '1½ teaspoons baking soda']]);
  });

  it('counts eggs', () => {
    const eggs = sugarCookies.ingredients.find((i) => i.id === 'eggs')!;
    expect(text(substituteFor(eggs, { scale: 1 }))).toEqual([['4 egg whites'], ['4 egg yolks'], ['½ cup frozen egg product, thawed']]);
  });

  it('measures only the part a step uses', () => {
    const sugar = sugarCookies.ingredients.find((i) => i.id === 'sugar')!;
    expect(substituteFor(sugar, { scale: 1, fraction: 1 / 3 })!.heading).toBe('Instead of ½ cup sugar');
  });

  it('shows the chart as written when the amount cannot be measured', () => {
    const milk = { id: 'm', section: 'x', name: 'milk' };
    expect(substituteFor(milk, { scale: 1 })!.heading).toBe('For every 1 cup whole milk');
  });

  it('matches whole names only, and can be turned off', () => {
    expect(findSubstitution({ id: 'a', section: 'x', name: 'buttermilk' })?.name).toBe('Buttermilk');
    expect(findSubstitution({ id: 'a', section: 'x', name: 'powdered sugar' })).toBeUndefined();
    expect(findSubstitution({ id: 'a', section: 'x', name: 'all-purpose flour' })).toBeUndefined();
    expect(findSubstitution({ id: 'a', section: 'x', name: 'milk', substitute: false })).toBeUndefined();
  });

  it('gives each name to one entry only', () => {
    const forms = substitutions.flatMap((s) => s.forms);
    expect(new Set(forms).size).toBe(forms.length);
  });
});

describe('yield ranges', () => {
  it('shows and scales a range of servings', () => {
    expect(yieldLine({ amount: 4, maxAmount: 6, unit: 'servings' }, 1)).toBe('4–6 servings');
    expect(yieldLine({ amount: 4, maxAmount: 6, unit: 'servings' }, 2)).toBe('8–12 servings');
    expect(yieldLine({ amount: 2, unit: 'cup' }, 0.5)).toBe('1 cup');
  });
});

describe('high altitude', () => {
  const pick = (altitude: string) => applyPicks(breakfastPuffs, { altitude });

  it('swaps in the high-altitude amounts, checklist items and bake step', () => {
    const high = pick('high');
    const combine = high.steps.find((s) => s.id === 'combine')!;
    expect(combine.checklist!.map((c) => c.use?.ref)).toEqual([
      'flour', 'milk-high', 'baking-powder-high', 'milk-high', 'salt', 'milk-high', 'nutmeg',
    ]);
    expect(high.ingredients.find((i) => i.id === 'baking-powder-high')!.quantity).toBe(2.5);
    const bakes = high.steps.filter((s) => s.title === 'Bake');
    expect(bakes.map((s) => [s.id, s.temperature?.degrees, s.timers?.[0].seconds])).toEqual([['bake-high', 365, 17 * 60]]);
  });

  it('keeps the original recipe at normal altitude', () => {
    const normal = pick('normal');
    expect(normal.ingredients.map((i) => i.id)).not.toContain('baking-powder-high');
    expect(normal.steps.find((s) => s.id.startsWith('bake'))!.temperature!.degrees).toBe(350);
  });
});
