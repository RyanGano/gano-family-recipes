import { go, href } from '../../../lib/route';
import type { Submission } from '../../../lib/share/api';
import { mealEdit, mealShare, nextDish, useMyMeals, useSentMeal } from '../../../lib/share/meals';
import { useAction } from '../../../lib/share/useShare';
import { useRecipeList } from '../../../lib/useRecipes';
import { startMealWith } from './MealStart';

/** "For Taco Night", above a recipe sent in for a meal. */
export function ForMeal({ meal }: { meal: { id: string; title: string } }) {
  return (
    <a className="for-meal" href={href({ kind: 'share-meal', id: meal.id })}>
      <span>
        For <b>{meal.title}</b>
      </span>
      <span>See the meal ›</span>
    </a>
  );
}

/** After a recipe is sent: the next dish of its meal, so the wait gets used. */
export function WhileYouWait({ submission: s }: { submission: Submission }) {
  const [state] = useSentMeal(s.meal?.id);
  const recipes = useRecipeList();
  if (state.kind !== 'ready' || state.value.stage !== 'building') return null;
  const meal = state.value;
  const titleOf = (slug: string) => (recipes.kind === 'ready' ? recipes.value.find((r) => r.slug === slug)?.title : undefined);
  const here = meal.dishes.find((d) => d.submission?.id === s.id)?.id;
  const next = nextDish(meal.dishes, titleOf, here);
  const allReady = meal.dishes.length > 1 && meal.dishes.every((d) => d.ready);
  if (!next && !allReady) return null;
  return (
    <article className="index-card share-card next-card">
      <p className="share-kicker">{allReady ? 'Every dish is ready' : s.stage === 'live' ? 'Next' : 'While you wait'}</p>
      <h2 className="share-hand">{next ? next.dish.name : meal.title}</h2>
      <a className="btn btn--primary btn--big" href={href(next?.status.to ?? { kind: 'share-meal', id: meal.id, dish: next?.dish.id })}>
        {next ? next.status.cta : 'Bring the meal together'} ›
      </a>
    </article>
  );
}

/** Recipe first, meal second: start a meal from this recipe, or put it in one they've begun. */
export function PutInMeal({ submission: s }: { submission: Submission }) {
  const meals = useMyMeals().filter((m) => m.stage === 'building');
  const action = useAction();
  const add = (id: string) =>
    void action.run(async () => {
      const meal = await mealShare.get(id);
      await mealShare.save(id, mealEdit(meal, { dishes: [...mealEdit(meal).dishes, { name: s.title, way: 'make', submission: s.id }] }));
      go({ kind: 'share-meal', id });
    });
  return (
    <article className="index-card share-card">
      <p className="share-kicker">Do you serve it with something?</p>
      <p className="share-muted">Put it in a meal with the other dishes, homemade or store-bought.</p>
      <div className="share-actions">
        <button className="btn btn--sage" onClick={() => startMealWith(s)}>
          🍽️ Start a meal with {s.title}
        </button>
        {meals.map((m) => (
          <button key={m.id} className="btn" onClick={() => add(m.id)} disabled={action.busy}>
            Add it to {m.title}
          </button>
        ))}
      </div>
      {action.error && <p className="share-error">{action.error}</p>}
    </article>
  );
}
