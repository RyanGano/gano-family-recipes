import { useEffect, useState } from 'react';
import type { DishPick, Meal, MealDish, Recipe } from '../api/types';
import { timeLine, yieldLine } from '../lib/format';
import { handPlaced } from '../lib/handPlaced';
import { dishPick, hasDishChoice, useDishPicks, useMealList } from '../lib/meals';
import { mealPhotoKey, useApprovedCookPhotos, withCookPhotos } from '../lib/cookPhotos';
import { photoUrl } from '../lib/recipeHost';
import { href } from '../lib/route';
import { linkTo } from '../lib/shareLink';
import { useRecipeList } from '../lib/useRecipes';
import { CookPhotoShare } from './CookPhotoShare';
import { PhotoViewer } from './PhotoViewer';
import { ShareButton } from './ShareButton';
import { WakeToggle } from './WakeToggle';

/** A meal's index card on the Meals tab: its cuisine, name and dishes. */
export function MealBoxCard({ meal }: { meal: Meal }) {
  const hero = meal.photos?.[0];
  return (
    <li className="card-stack__item">
      <a className={`index-card index-card--link ${hero ? 'has-photo' : ''}`} href={href({ kind: 'meal', slug: meal.slug })}>
        {hero && <img className="card-thumb" style={handPlaced(meal.slug, { tilt: [1, 5], shift: 5 })} src={photoUrl(hero.src)} alt="" />}
        <span className="index-card__category">{meal.cuisine} meal</span>
        <span className="index-card__title">{meal.title}</span>
        <span className="index-card__meta">{meal.dishes.map((d) => d.name).join(' · ')}</span>
      </a>
    </li>
  );
}

/** "Part of Taco Night" on a recipe's card: the way back to a meal it belongs to. */
export function PartOfMeals({ slug }: { slug: string }) {
  const list = useMealList();
  const meals = list.kind === 'ready' ? list.value.filter((m) => m.dishes.some((d) => d.recipe === slug)) : [];
  if (!meals.length) return null;
  return (
    <p className="from-line">
      Part of{' '}
      {meals.map((m, i) => (
        <span key={m.slug}>
          {i > 0 && ', '}
          <a href={href({ kind: 'meal', slug: m.slug })}>{m.title}</a>
        </span>
      ))}
    </p>
  );
}

/** A meal's page: its dishes, each made from a recipe in the box or bought. */
export function MealCard({ slug }: { slug: string }) {
  const meals = useMealList();
  const photos = useApprovedCookPhotos();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (meals.kind !== 'ready') return <div className="card-page" />;
  const meal = meals.value.find((m) => m.slug === slug);
  if (!meal) {
    return (
      <div className="card-page">
        <article className="index-card index-card--full">
          <h1 className="hand-title">Meal not found</h1>
          <p>
            That meal isn't in the box. <a href={href({ kind: 'box' })}>Back to the recipe box</a>
          </p>
        </article>
      </div>
    );
  }
  return (
    <div className="card-page">
      <nav className="topbar">
        <a className="pill" href={href({ kind: 'box' })}>
          ← Recipe box
        </a>
        <div className="topbar__end">
          <ShareButton
            link={() => ({
              title: meal.title,
              text: `${meal.title} from the Gano Family Recipe Box`,
              url: linkTo(href({ kind: 'meal', slug: meal.slug })),
            })}
          />
          <WakeToggle compact />
        </div>
      </nav>
      <MealPage meal={withCookPhotos(meal, photos, mealPhotoKey(meal.slug))} />
    </div>
  );
}

/** A meal sent in, as its page will look. `sent` names its recipes that aren't in the box yet, by slug. */
export function DraftMealCard({ meal, id, sent }: { meal: Meal; id: string; sent: Record<string, string> }) {
  return <MealPage meal={meal} draft={{ id, sent }} />;
}

function MealPage({ meal, draft }: { meal: Meal; draft?: { id: string; sent: Record<string, string> } }) {
  const recipes = useRecipeList();
  const [picks, setPicks] = useDishPicks(draft ? `draft.${draft.id}` : meal.slug);
  const [viewing, setViewing] = useState(false);
  const hero = meal.photos?.[0];

  return (
    <article className={`index-card index-card--full ${hero ? 'has-photo' : ''}`}>
      <header className="card-head">
        {hero && (
          <button
            className="card-thumb card-thumb--button"
            style={handPlaced(meal.slug, { tilt: [1, 5], shift: 5 })}
            onClick={() => setViewing(true)}
            aria-label={`See photos of ${meal.title}`}
          >
            <img src={photoUrl(hero.src)} alt="" />
          </button>
        )}
        <span className="index-card__category">
          {meal.cuisine} meal{draft && ' · draft'}
        </span>
        <h1 className="hand-title">{meal.title}</h1>
        {meal.from && (
          <p className="from-line">
            From the kitchen of <span className="hand">{meal.from}</span>
          </p>
        )}
        {meal.sharedBy && (
          <p className="from-line">
            Shared by <span className="hand">{meal.sharedBy}</span>
          </p>
        )}
        {meal.story && <p className="story">{meal.story}</p>}
      </header>

      <section>
        <h2 className="card-section">What's in it</h2>
        <ul className="meal-dishes">
          {meal.dishes.map((dish) => (
            <Dish
              key={dish.id}
              dish={dish}
              recipe={recipes.kind === 'ready' ? recipes.value.find((r) => r.slug === dish.recipe) : undefined}
              sent={dish.recipe ? draft?.sent[dish.recipe] : undefined}
              pick={dishPick(dish, picks)}
              onPick={(pick) => setPicks({ ...picks, [dish.id]: pick })}
            />
          ))}
        </ul>
      </section>

      {meal.notes?.length ? (
        <section>
          <h2 className="card-section">Notes</h2>
          <ul className="plain-list">
            {meal.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {!draft && <CookPhotoShare slug={mealPhotoKey(meal.slug)} title={meal.title} what="meal" />}

      {viewing && meal.photos && <PhotoViewer title={meal.title} photos={meal.photos} onClose={() => setViewing(false)} />}
    </article>
  );
}

const WAYS: { pick: DishPick; label: string }[] = [
  { pick: 'make', label: 'Make your own' },
  { pick: 'buy', label: 'Store-bought' },
];

function Dish({ dish, recipe, sent, pick, onPick }: { dish: MealDish; recipe?: Recipe; sent?: string; pick: DishPick; onPick: (pick: DishPick) => void }) {
  const time = recipe && timeLine(recipe);
  return (
    <li>
      <h3 className="meal-dish__name">{dish.name}</h3>
      {dish.note && <p className="meal-dish__line">{dish.note}</p>}
      {hasDishChoice(dish) && (
        <div className="choice">
          <div className="choice__options" role="radiogroup" aria-label={dish.name}>
            {WAYS.map((w) => (
              <button
                key={w.pick}
                role="radio"
                aria-checked={pick === w.pick}
                className={`choice__option ${pick === w.pick ? 'is-active' : ''}`}
                onClick={() => onPick(w.pick)}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {pick === 'make' && recipe && (
        <>
          <a className="goes-with__link" href={href({ kind: 'recipe', slug: recipe.slug })}>
            <span aria-hidden>📖</span> {recipe.title}
          </a>
          <p className="meal-dish__line index-card__meta">
            Makes {yieldLine(recipe.yield, 1)}
            {time ? ` · ${time}` : ''}
          </p>
        </>
      )}
      {pick === 'make' && !recipe && sent && (
        <p className="meal-dish__line">
          <span aria-hidden>📖</span> <strong>{sent}</strong> <span className="share-muted">· on its way to the box</span>
        </p>
      )}
      {pick === 'buy' && dish.storeBought && (
        <p className="meal-dish__line">
          <span aria-hidden>🛒</span> Pick up: <strong>{dish.storeBought.buy}</strong>
          {dish.storeBought.note && <> {dish.storeBought.note}</>}
        </p>
      )}
    </li>
  );
}
