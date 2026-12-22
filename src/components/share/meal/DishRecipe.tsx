import { useEffect } from 'react';
import { go, href } from '../../../lib/route';
import { share, sharingEnabled } from '../../../lib/share/api';
import { useSentMeal } from '../../../lib/share/meals';
import { useAction } from '../../../lib/share/useShare';
import { useStored, writeStored } from '../../../lib/storage';
import { RecipeSource, ShareTop, SharingOff } from '../ShareStart';
import { ForMeal } from './MealLinks';

interface DishForm {
  how: 'photos' | 'text';
  text: string;
}
const blank: DishForm = { how: 'photos', text: '' };
const parse = (raw: unknown): DishForm | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  return { how: r.how === 'text' ? 'text' : 'photos', text: typeof r.text === 'string' ? r.text : '' };
};

/** /share/meal/<id>/dish/<dish>: a new recipe for one dish. Its name and whose it is come from the meal. */
export function DishRecipe({ mealId, dishId }: { mealId: string; dishId: string }) {
  const [state] = useSentMeal(mealId);
  const key = `share.dish.${mealId}.${dishId}`;
  const [form, setForm] = useStored<DishForm>(key, parse, blank);
  const action = useAction();
  const meal = state.kind === 'ready' ? state.value : undefined;
  const dish = meal?.dishes.find((d) => d.id === dishId);
  const sent = dish?.submission && !['declined', 'withdrawn'].includes(dish.submission.stage) ? dish.submission.id : undefined;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  // Back from the recipe that was already started here: carry on with that one.
  useEffect(() => {
    if (sent) go({ kind: 'share', id: sent }, { replace: true });
  }, [sent]);

  if (!sharingEnabled) return <SharingOff />;
  if (state.kind === 'loading' || sent) return <div className="share-page" />;
  if (!meal || !dish) {
    return (
      <div className="share-page">
        <ShareTop title="Add a recipe" back={{ kind: 'share-meal', id: mealId }} />
        <article className="index-card share-card">
          <p>{state.kind === 'error' && state.error.status !== 404 ? state.error.message : "We couldn't find that dish."}</p>
          <a className="btn" href={href({ kind: 'mine' })}>
            My recipes and meals
          </a>
        </article>
      </div>
    );
  }

  const start = (mode: 'photos' | 'text') =>
    void action.run(async () => {
      const { id } = await share.create({
        title: dish.name,
        from: meal.from ?? undefined,
        text: mode === 'text' ? form.text.trim() : undefined,
        hold: mode === 'text' ? true : undefined,
        meal: meal.id,
        dish: dish.id,
      });
      setForm(blank);
      writeStored(key, blank);
      go({ kind: 'share', id }, { replace: true });
    });

  return (
    <div className="share-page">
      <ShareTop title={dish.name} sub="Add the recipe" back={{ kind: 'share-meal', id: mealId }} />
      <ForMeal meal={meal} />
      <RecipeSource
        how={form.how}
        text={form.text}
        onChange={(patch) => setForm({ ...form, ...patch })}
        onStart={start}
        busy={action.busy}
        error={action.error}
        onBack={() => go({ kind: 'share-meal', id: mealId })}
        backLabel="Do it later"
      />
    </div>
  );
}
