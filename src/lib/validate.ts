import type { Recipe, Step, When } from '../api/types';

/** The most ingredients one quick step may list. */
export const MAX_QUICK_INGREDIENTS = 7;

/**
 * Everything that makes a recipe internally consistent, as readable problems.
 * An empty list means the recipe is fine.
 *
 * `box` is every other recipe the recipe may link to. A recipe already in the
 * box may be in it; one with the same slug that isn't this very object counts
 * as a clash (to replace a recipe, pass the box without the old one).
 *
 * The tests run this over every recipe in the box, the site runs it over drafts
 * sent in through "Share a recipe", and the publish step runs it again before
 * anything is committed.
 */
export function validateRecipe(recipe: Recipe, box: Recipe[]): string[] {
  const problems: string[] = [];
  const say = (p: string) => problems.push(p);
  const sections = new Set(recipe.sections);
  const ingredientIds = new Set(recipe.ingredients.map((i) => i.id));

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(recipe.slug)) say(`The slug "${recipe.slug}" isn't URL-safe (lowercase letters, digits and dashes).`);
  if (!recipe.title.trim()) say('The recipe has no title.');
  if (!recipe.steps.length) say('The recipe has no steps.');
  if (!recipe.sections.length) say('The recipe has no sections.');

  for (const id of duplicates(recipe.ingredients.map((i) => i.id))) say(`Two ingredients share the id "${id}".`);
  for (const id of duplicates(recipe.steps.map((s) => s.id))) say(`Two steps share the id "${id}".`);

  for (const i of recipe.ingredients) {
    if (!sections.has(i.section)) say(`Ingredient "${i.id}" is in section "${i.section}", which isn't in the section list.`);
    // A counted ingredient ("2 large eggs") shows `name` for every amount but exactly 1.
    if (!i.unit && i.quantity != null && i.singular != null && i.singular.trim().toLowerCase() === i.name.trim().toLowerCase()) {
      say(`Ingredient "${i.id}" has the same name and singular ("${i.name}"). The name is the plural, shown for every amount but 1: "2 ${i.name}" reads wrong.`);
    }
  }
  (recipe.choices ?? []).forEach((c, n) => {
    if (!c.when) return;
    const on = recipe.choices!.slice(0, n).find((x) => x.id === c.when!.choice);
    if (!on?.options.some((o) => o.id === c.when!.option)) say(`Choice "${c.id}" is only offered for "${c.when.choice}: ${c.when.option}", which isn't an option of an earlier choice.`);
  });
  const quick = recipe.quickSteps ?? [];
  if (!quick.length) say('The recipe has no quick steps (quickSteps) for an experienced cook.');
  for (const id of duplicates(quick.map((s) => s.id))) say(`Two quick steps share the id "${id}".`);
  // A quick step's ingredient list has to fit on a phone screen with the text under it.
  const pickedFirst = (w: When) => {
    const c = recipe.choices?.find((x) => x.id === w.choice);
    return !c?.options.length || (c.default ?? c.options[0].id) === w.option;
  };
  const shownByDefault = new Set(recipe.ingredients.filter((i) => !i.when || pickedFirst(i.when)).map((i) => i.id));
  for (const s of quick) {
    if (s.when && !pickedFirst(s.when)) continue;
    const refs = new Set([...(s.uses ?? []), ...(s.checklist ?? []).flatMap((c) => (c.use ? [c.use] : []))].map((u) => u.ref).filter((r) => shownByDefault.has(r)));
    if (refs.size > MAX_QUICK_INGREDIENTS) say(`Quick step "${s.id}" lists ${refs.size} ingredients. Keep it to ${MAX_QUICK_INGREDIENTS} so it fits on a phone screen: split it in two.`);
  }
  for (const s of quick) {
    if (recipe.steps.some((g) => g.id === s.id)) say(`Quick step "${s.id}" has the same id as a step; give it its own.`);
    if (s.tip) say(`Quick step "${s.id}" has a tip. Quick steps are for experienced cooks: put what matters in the text and leave tips out.`);
  }

  const checkSteps = (list: Step[], kind: string) => {
    for (const s of list) {
      if (!sections.has(s.section)) say(`${kind} "${s.id}" is in section "${s.section}", which isn't in the section list.`);
      for (const u of s.uses ?? []) {
        if (!ingredientIds.has(u.ref)) say(`${kind} "${s.id}" uses ingredient "${u.ref}", which isn't in the ingredient list.`);
      }
      (s.checklist ?? []).forEach((c, n) => {
        if (c.use) {
          if (!ingredientIds.has(c.use.ref)) say(`${kind} "${s.id}" checklist item ${n + 1} uses ingredient "${c.use.ref}", which isn't in the ingredient list.`);
        } else if (!c.text) {
          say(`${kind} "${s.id}" checklist item ${n + 1} needs text or an ingredient.`);
        }
      });
      if (s.picture && !(s.picture.src.trim() && s.picture.alt.trim())) say(`${kind} "${s.id}" has a picture without a file or a description.`);
      if (s.check) {
        if (s.check.options.length < 2) say(`${kind} "${s.id}" has a check with fewer than two answers.`);
        for (const id of duplicates(s.check.options.map((o) => o.id))) say(`${kind} "${s.id}" has two answers with the id "${id}".`);
        if (s.check.logsProgress) {
          const missing = recipe.routine?.progress.options.filter((o) => !s.check!.options.some((x) => x.id === o.id));
          if (!missing) say(`${kind} "${s.id}" logs progress, but the recipe has no routine.`);
          for (const o of missing ?? []) say(`${kind} "${s.id}" logs progress but doesn't offer "${o.id}".`);
        }
      }
      for (const t of s.timers ?? []) {
        if (!(t.seconds > 0)) say(`${kind} "${s.id}" has a timer "${t.label}" that isn't longer than zero.`);
        if (t.maxSeconds !== undefined && !(t.maxSeconds > t.seconds)) say(`${kind} "${s.id}" timer "${t.label}" ends before it starts.`);
        if (t.checkEverySeconds !== undefined && !(t.maxSeconds !== undefined && t.checkEverySeconds > 0 && t.checkEverySeconds < t.maxSeconds - t.seconds)) {
          say(`${kind} "${s.id}" timer "${t.label}" chimes every ${t.checkEverySeconds} sec, which needs a range longer than that.`);
        }
      }
    }
  };
  checkSteps(recipe.steps, 'Step');
  checkSteps(quick, 'Quick step');

  const usedIn = (list: Step[]) =>
    new Set(list.flatMap((s) => [...(s.uses ?? []), ...(s.checklist ?? []).flatMap((c) => (c.use ? [c.use] : []))]).map((u) => u.ref));
  const used = usedIn(recipe.steps);
  const quickUsed = usedIn(quick);
  for (const i of recipe.ingredients) {
    if (!used.has(i.id)) say(`Ingredient "${i.id}" is never used in a step.`);
    else if (quick.length && !quickUsed.has(i.id)) say(`Ingredient "${i.id}" is never used in a quick step.`);
  }

  // What a cook at normal altitude sees must not mention high altitude: that wording
  // belongs in the high-altitude copy (withHighAltitude's `steps`, or a note with `when`).
  const atNormal = (x: { when?: When }) => !(x.when?.choice === 'altitude' && x.when.option !== 'normal');
  const shown = [
    ...[...recipe.steps, ...quick].filter(atNormal).flatMap((s) => [
      [`Step "${s.id}"`, [s.title, s.text, s.warning, s.tip, ...(s.checklist ?? []).map((c) => c.text), ...checkTexts(s), ...(s.timers ?? []).flatMap((t) => [t.label, t.doneWhen])]] as const,
    ]),
    ...recipe.ingredients.filter(atNormal).map((i) => [`Ingredient "${i.id}"`, [i.name, i.note]] as const),
    ...(recipe.notes ?? []).filter((n) => typeof n === 'string' || atNormal(n)).map((n, k) => [`Note ${k + 1}`, [typeof n === 'string' ? n : n.text]] as const),
  ];
  for (const [where, texts] of shown) {
    if (texts.some((t) => t && /altitude|up high/i.test(t))) say(`${where} mentions high altitude where a cook at normal altitude sees it. Put that wording in the high-altitude version only.`);
  }

  const slugs = new Set(box.map((r) => r.slug));
  for (const i of recipe.ingredients.filter((x) => x.recipe)) {
    if (i.recipe === recipe.slug) say(`Ingredient "${i.id}" links to this same recipe.`);
    else if (!slugs.has(i.recipe!)) say(`Ingredient "${i.id}" links to "${i.recipe}", which isn't in the box.`);
    if (i.unit !== 'batch') say(`Ingredient "${i.id}" links to a recipe, so it should be measured in batches.`);
  }
  for (const s of recipe.steps.filter((x) => x.makesRecipe)) {
    const ing = recipe.ingredients.find((i) => i.id === s.makesRecipe);
    if (!(ing?.recipe ?? ing?.recipeFrom)) say(`Step "${s.id}" makes "${s.makesRecipe}", which isn't a linked-recipe ingredient.`);
  }

  if (recipe.basedOn) {
    const first = box.find((r) => r.slug === recipe.basedOn);
    if (recipe.basedOn === recipe.slug) say('The recipe is based on itself.');
    else if (!first) say(`It is based on "${recipe.basedOn}", which isn't in the box.`);
    else if (first.basedOn) say(`It is based on "${recipe.basedOn}", which is itself based on "${first.basedOn}". Base it on "${first.basedOn}".`);
    if (box.some((r) => r.basedOn === recipe.slug)) say('Another recipe is based on this one, so it can\'t be based on a third.');
  }

  for (const g of recipe.goesWith ?? []) {
    const other = box.find((r) => r.slug === g.slug);
    if (g.slug === recipe.slug) say('The recipe "goes with" itself.');
    else if (!other) say(`It "goes with" "${g.slug}", which isn't in the box.`);
    else if (!other.goesWith?.some((x) => x.slug === recipe.slug)) say(`It "goes with" "${g.slug}", which doesn't link back.`);
  }

  if (recipe.routine) {
    const r = recipe.routine;
    const choice = recipe.choices?.find((c) => c.id === r.choice);
    if (!choice) say(`The routine's choice "${r.choice}" isn't one of the recipe's choices.`);
    else {
      for (const o of [r.first, r.repeat]) if (!choice.options.some((x) => x.id === o)) say(`The routine's option "${o}" isn't an option of "${r.choice}".`);
    }
    if (!r.progress.options.some((o) => o.id === r.progress.good)) say(`The routine's good progress "${r.progress.good}" isn't one of its options.`);
    if (!(r.readyFrom >= 2 && r.usualDays >= r.readyFrom)) say('The routine needs readyFrom of 2 or more, and usualDays no earlier.');
    if (r.then && !slugs.has(r.then)) say(`The routine leads to "${r.then}", which isn't in the box.`);
  }

  if (!(recipe.yield.amount > 0)) say('The yield amount must be more than zero.');
  if (recipe.yield.maxAmount !== undefined && !(recipe.yield.maxAmount > recipe.yield.amount)) say('The top of the yield range must be more than the bottom.');

  if (box.some((r) => r !== recipe && r.slug === recipe.slug)) say(`Another recipe in the box already uses the slug "${recipe.slug}".`);

  return problems;
}

function checkTexts(s: Step): string[] {
  if (!s.check) return [];
  return [s.check.question, ...s.check.options.flatMap((o) => [o.label, ...[o.advice, ...(o.byDay ?? [])].flatMap((a) => [a.title, a.text, ...(a.todo ?? [])])])];
}

function duplicates(ids: string[]): string[] {
  return [...new Set(ids.filter((id, n) => ids.indexOf(id) !== n))];
}
