import { useEffect } from 'react';
import { href } from '../../lib/route';
import { currentUser, sharingEnabled, type Stage, type SubmissionSummary } from '../../lib/share/api';
import { mealGoing, useMyMeals, type MealStage, type MealSummary } from '../../lib/share/meals';
import { useMine } from '../../lib/share/useShare';
import { ADMIN_NAME } from './names';
import { NotifyMe } from './NotifyMe';
import { ShareTop, SharingOff } from './ShareStart';

export const STAGE_BADGE: Record<Stage, { label: string; tone: 'need' | 'wait' | 'live' | 'grey' }> = {
  new: { label: 'Add photos', tone: 'need' },
  reading: { label: 'Reading', tone: 'grey' },
  'check-reading': { label: 'Needs you', tone: 'need' },
  thinking: { label: 'Working', tone: 'grey' },
  questions: { label: 'Needs you', tone: 'need' },
  review: { label: 'Needs you', tone: 'need' },
  revising: { label: 'Working', tone: 'grey' },
  approval: { label: `With ${ADMIN_NAME}`, tone: 'wait' },
  publishing: { label: 'Going live', tone: 'wait' },
  live: { label: 'In the box ✓', tone: 'live' },
  declined: { label: 'Not added', tone: 'grey' },
  withdrawn: { label: 'Stopped', tone: 'grey' },
};

export const MEAL_BADGE: Record<MealStage, { label: string; tone: 'need' | 'wait' | 'live' | 'grey' }> = {
  building: { label: 'Working', tone: 'grey' },
  thinking: { label: 'Working', tone: 'grey' },
  questions: { label: 'Needs you', tone: 'need' },
  review: { label: 'Needs you', tone: 'need' },
  revising: { label: 'Working', tone: 'grey' },
  approval: { label: `With ${ADMIN_NAME}`, tone: 'wait' },
  publishing: { label: 'Going live', tone: 'wait' },
  live: { label: 'In the box ✓', tone: 'live' },
  declined: { label: 'Not added', tone: 'grey' },
  withdrawn: { label: 'Stopped', tone: 'grey' },
};

/** /mine: every recipe and meal this phone has sent in, with where each one is. */
export function MyRecipes() {
  const mine = useMine();
  const meals = useMyMeals();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  if (!sharingEnabled) return <SharingOff />;
  return (
    <div className="share-page">
      <ShareTop title="My recipes" back={{ kind: 'box' }} />
      <article className="index-card share-card">
        {mine.kind === 'loading' && <p className="share-muted">Looking…</p>}
        {mine.kind === 'error' && <p className="share-error">{mine.error.message}</p>}
        {mine.kind === 'ready' && mine.value.length + meals.length === 0 && <p className="share-muted">You haven't sent in a recipe or meal from this phone yet.</p>}
        {mine.kind === 'ready' && <MineList list={mine.value} meals={meals} />}
        {mine.kind === 'ready' && mine.value.length + meals.length > 0 && <NotifyMe what="a recipe or meal" />}
      </article>
      <div className="share-actions">
        <a className="btn btn--primary btn--big" href={href({ kind: 'share-start' })}>
          ＋ Add a recipe or a meal
        </a>
        {currentUser() ? (
          <a className="btn" href={href({ kind: 'move-show' })}>
            Use another device
          </a>
        ) : (
          <a className="btn" href={href({ kind: 'move' })}>
            Bring them from another device
          </a>
        )}
      </div>
    </div>
  );
}

/** Meals first, each with its recipes under it; then the recipes sent in on their own. */
export function MineList({ list, meals = [] }: { list: SubmissionSummary[]; meals?: MealSummary[] }) {
  const nested = new Set<string>();
  const groups = meals.map((meal) => {
    const holds = mealGoing(meal) || meal.stage === 'live';
    const recipes = holds ? list.filter((r) => meal.submissions.includes(r.id) && !nested.has(r.id)) : [];
    recipes.forEach((r) => nested.add(r.id));
    return { meal, recipes };
  });
  return (
    <ul className="share-mine">
      {groups.map(({ meal, recipes }) => {
        const badge = meal.needsYou ? { label: 'Needs you', tone: 'need' } : MEAL_BADGE[meal.stage];
        return (
          <li key={meal.id}>
            <a href={href({ kind: 'share-meal', id: meal.id })}>
              <b className="share-mine__title">
                <span aria-hidden>🍽️</span> {meal.title}
                {meal.stage === 'building' && (
                  <small>
                    {meal.ready} of {meal.dishes} dishes ready
                  </small>
                )}
              </b>
              <span className={`share-badge share-badge--${badge.tone}`}>{badge.label}</span>
              {meal.hasNews && !meal.needsYou && <span className="share-badge share-badge--new">New</span>}
            </a>
            {recipes.length > 0 && (
              <ul className="share-mine share-mine--nested">
                {recipes.map((r) => (
                  <MineRecipe key={r.id} r={r} />
                ))}
              </ul>
            )}
          </li>
        );
      })}
      {list
        .filter((r) => !nested.has(r.id))
        .map((r) => (
          <MineRecipe key={r.id} r={r} />
        ))}
    </ul>
  );
}

function MineRecipe({ r }: { r: SubmissionSummary }) {
  const badge = STAGE_BADGE[r.stage];
  return (
    <li>
      <a href={href({ kind: 'share', id: r.id })}>
        <b className="share-mine__title">{r.title}</b>
        <span className={`share-badge share-badge--${badge.tone}`}>{badge.label}</span>
        {r.hasNews && !r.needsYou && <span className="share-badge share-badge--new">New</span>}
      </a>
    </li>
  );
}
