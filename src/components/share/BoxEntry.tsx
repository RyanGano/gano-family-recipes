import { href } from '../../lib/route';
import { sharingEnabled } from '../../lib/share/api';
import { mealGoing, useMyMeals } from '../../lib/share/meals';
import { useMine } from '../../lib/share/useShare';

/** At the back of the recipe box: a blank card, "room for one more", that starts a new recipe or meal. */
export function AddCard() {
  if (!sharingEnabled) return null;
  return (
    <li className="card-stack__item">
      <a className="index-card index-card--link share-add-card" href={href({ kind: 'share-start' })}>
        <span className="index-card__category">Your family's cooking</span>
        <span className="index-card__title share-add-card__title" aria-hidden>
          &nbsp;
        </span>
        <span className="index-card__meta share-add-card__sub">Room for one more — add a recipe or a meal ›</span>
      </a>
    </li>
  );
}

/** The same on the Meals tab, straight to a new meal. */
export function AddMealCard() {
  if (!sharingEnabled) return null;
  return (
    <li className="card-stack__item">
      <a className="index-card index-card--link share-add-card" href={href({ kind: 'share-meal-start' })}>
        <span className="index-card__category">Your family's meal</span>
        <span className="index-card__title share-add-card__title" aria-hidden>
          &nbsp;
        </span>
        <span className="index-card__meta share-add-card__sub">What do you serve together? Add a meal ›</span>
      </a>
    </li>
  );
}

/** Under a search that found nothing: offer to add the recipe that isn't in the box yet. */
export function NotInBox() {
  if (!sharingEnabled) return null;
  return (
    <p className="share-not-in-box">
      Not in the box yet. Know how to make it?
      <br />
      <a href={href({ kind: 'share-start' })}>＋ Add it to the box</a>
    </p>
  );
}

/**
 * On the lid: "My recipes", whenever this phone has ever sent one in (finished, declined or stopped
 * ones included), with how many are still going when there are any. Hidden until the first.
 */
export function MinePill() {
  const mine = useMine();
  const meals = useMyMeals();
  if (!sharingEnabled || mine.kind !== 'ready' || mine.value.length + meals.length === 0) return null;
  // A meal and its recipes count once.
  const goingMeals = meals.filter(mealGoing);
  const inMeals = new Set(goingMeals.flatMap((m) => m.submissions));
  const going = goingMeals.length + mine.value.filter((r) => r.stage !== 'withdrawn' && r.stage !== 'declined' && r.stage !== 'live' && !inMeals.has(r.id)).length;
  return (
    <a className="pill" href={href({ kind: 'mine' })}>
      {meals.length > 0 ? 'My recipes & meals' : 'My recipes'}{going > 0 && ` · ${going}`}
    </a>
  );
}
