import { Fragment, useEffect, useMemo, useState } from 'react';
import type { Meal, Recipe } from '../api/types';
import { href } from '../lib/route';
import { inCategory } from '../lib/category';
import { useRecipeList } from '../lib/useRecipes';
import { useMealList } from '../lib/meals';
import { WakeToggle } from './WakeToggle';
import { SettingsPill } from './Settings';
import { ShareButton } from './ShareButton';
import { linkTo } from '../lib/shareLink';
import { AddCard, AddMealCard, MinePill, NotInBox } from './share/BoxEntry';
import { BoxCard } from './BoxCard';
import { MealBoxCard } from './MealCard';
import { mealPhotoKey, useApprovedCookPhotos, withCookPhotos } from '../lib/cookPhotos';
import { ALL_TAB as ALL, FAVORITES_TAB, MEALS_TAB, setBoxTab, useBoxTab, useFavorites } from '../lib/favorites';
import { Heart } from './Favorites';

/** The home page: a wooden recipe box with divider tabs and index cards. */
export function RecipeBox() {
  const list = useRecipeList();
  const mealList = useMealList();
  const familyPhotos = useApprovedCookPhotos();
  const tab = useBoxTab();
  const favorites = useFavorites();
  const [query, setQuery] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const recipes = list.kind === 'ready' ? list.value : [];
  const categories = useMemo(() => [ALL, ...new Set(recipes.flatMap((r) => [r.category, ...(r.alsoIn ?? [])]))], [recipes]);
  const onFavorites = tab === FAVORITES_TAB;
  // Favorites keep the order they were saved in; a slug whose recipe has left the box is skipped.
  const inTab = onFavorites
    ? favorites.flatMap((slug) => recipes.filter((r) => r.slug === slug))
    : recipes.filter((r) => tab === ALL || inCategory(r, tab));
  const shown = inTab.filter((r) => matches(recipeWords(r), query));
  const searching = query.trim() !== '';
  const meals = mealList.kind === 'ready' ? mealList.value : [];
  const matchingMeals = meals.filter((m) => matches(mealWords(m), query));
  // Meals have their own tab; a search of everything finds them too.
  const shownMeals = tab === MEALS_TAB || (tab === ALL && searching) ? matchingMeals : [];
  const nothingShown = shown.length + shownMeals.length === 0;
  // A search inside one tab can miss a card filed under another (frosting lives in Desserts, not
  // Cookies), so count the matches the other tabs hold and offer to look there too.
  const elsewhere =
    tab !== ALL && searching
      ? recipes.filter((r) => matches(recipeWords(r), query) && !shown.includes(r)).length + matchingMeals.length - shownMeals.length
      : 0;
  // The tab appears with the first favorite, and stays while it's open so emptying it doesn't jump away.
  const showFavoritesTab = favorites.length > 0 || onFavorites;

  return (
    <div className="box-page">
      <header className="box-lid">
        <div className="box-lid__plate">
          <p className="box-lid__small">The</p>
          <h1 className="box-lid__title">Gano Family</h1>
          <p className="box-lid__sub">Recipe Box</p>
        </div>
        <div className="box-lid__pills">
          <WakeToggle />
          <ShareButton
            link={() => ({ title: 'The Gano Family Recipe Box', text: 'Our family recipes, all in one place:', url: linkTo('/') })}
          />
          <MinePill />
          <SettingsPill />
        </div>
      </header>

      <div className="box-search">
        <input
          type="search"
          placeholder="Search recipes or ingredients…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search recipes"
        />
      </div>

      <nav className="dividers" aria-label="Categories">
        {categories.map((c) => (
          <Fragment key={c}>
            <button className={`divider-tab ${tab === c ? 'is-active' : ''}`} onClick={() => setBoxTab(c)} aria-pressed={tab === c}>
              {c}
            </button>
            {c === ALL && showFavoritesTab && (
              <button
                className={`divider-tab divider-tab--favorites ${onFavorites ? 'is-active' : ''}`}
                onClick={() => setBoxTab(FAVORITES_TAB)}
                aria-pressed={onFavorites}
              >
                <Heart filled size={16} />
                Favorites · {favorites.length}
              </button>
            )}
            {c === ALL && meals.length > 0 && (
              <button
                className={`divider-tab ${tab === MEALS_TAB ? 'is-active' : ''}`}
                onClick={() => setBoxTab(MEALS_TAB)}
                aria-pressed={tab === MEALS_TAB}
              >
                {MEALS_TAB}
              </button>
            )}
          </Fragment>
        ))}
      </nav>

      <main className="box-inside">
        {list.kind === 'loading' && <p className="box-empty">Opening the box…</p>}
        {list.kind === 'ready' && onFavorites && inTab.length === 0 && (
          <div className="box-empty-favorites">
            <p className="box-empty">No favorites yet</p>
            <p>Tap the heart on any card and it'll wait for you here.</p>
          </div>
        )}
        {list.kind === 'ready' && nothingShown && (inTab.length > 0 || tab === MEALS_TAB) && (
          <>
            <p className="box-empty">No cards match that search.</p>
            {searching && elsewhere === 0 && <NotInBox />}
          </>
        )}
        <ul className="card-stack">
          {shownMeals.map((m) => (
            <MealBoxCard key={`meal:${m.slug}`} meal={withCookPhotos(m, familyPhotos, mealPhotoKey(m.slug))} />
          ))}
          {shown.map((r) => (
            <BoxCard key={r.slug} recipe={withCookPhotos(r, familyPhotos)} to={href({ kind: 'recipe', slug: r.slug })} />
          ))}
          {elsewhere > 0 && (
            <li className="card-stack__item">
              <button className="index-card index-card--link search-all-card" onClick={() => setBoxTab(ALL)}>
                <span className="index-card__category">Not finding it?</span>
                <span className="index-card__title">Search all recipes</span>
                <span className="index-card__meta search-all-card__sub">
                  {elsewhere} more {elsewhere === 1 ? 'card matches' : 'cards match'} “{query.trim()}” in other tabs ›
                </span>
              </button>
            </li>
          )}
          {list.kind === 'ready' && tab === ALL && !query && <AddCard />}
          {list.kind === 'ready' && tab === MEALS_TAB && !query && <AddMealCard />}
        </ul>
      </main>
      <footer className="box-footer">Collected over the years, one card at a time.</footer>
    </div>
  );
}

const recipeWords = (r: Recipe) => [
  r.title,
  r.category,
  ...(r.alsoIn ?? []),
  r.from ?? '',
  ...(r.tags ?? []),
  ...r.ingredients.map((i) => i.name),
];

const mealWords = (m: Meal) => ['meal', m.title, m.cuisine, m.from ?? '', ...m.dishes.map((d) => d.name)];

function matches(words: string[], query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = words.join(' ').toLowerCase();
  return q.split(/\s+/).every((word) => hay.includes(word));
}
