import { useEffect, useMemo, useState } from 'react';
import type { Recipe } from '../api/types';
import { href } from '../lib/route';
import { inCategory } from '../lib/category';
import { useRecipeList } from '../lib/useRecipes';
import { WakeToggle } from './WakeToggle';
import { ShareButton } from './ShareButton';
import { linkTo } from '../lib/shareLink';
import { AddCard, MinePill, NotInBox } from './share/BoxEntry';
import { BoxCard } from './BoxCard';
import { useApprovedCookPhotos, withCookPhotos } from '../lib/cookPhotos';

const ALL = 'All';

/** The home page: a wooden recipe box with divider tabs and index cards. */
export function RecipeBox() {
  const list = useRecipeList();
  const familyPhotos = useApprovedCookPhotos();
  const [tab, setTab] = useState<string>(ALL);
  const [query, setQuery] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const recipes = list.kind === 'ready' ? list.value : [];
  const categories = useMemo(() => [ALL, ...new Set(recipes.flatMap((r) => [r.category, ...(r.alsoIn ?? [])]))], [recipes]);
  const shown = recipes.filter((r) => (tab === ALL || inCategory(r, tab)) && matches(r, query));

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
          <button
            key={c}
            className={`divider-tab ${tab === c ? 'is-active' : ''}`}
            onClick={() => setTab(c)}
            aria-pressed={tab === c}
          >
            {c}
          </button>
        ))}
      </nav>

      <main className="box-inside">
        {list.kind === 'loading' && <p className="box-empty">Opening the box…</p>}
        {list.kind === 'ready' && shown.length === 0 && (
          <>
            <p className="box-empty">No cards match that search.</p>
            {query.trim() && <NotInBox />}
          </>
        )}
        <ul className="card-stack">
          {shown.map((r) => (
            <BoxCard key={r.slug} recipe={withCookPhotos(r, familyPhotos)} to={href({ kind: 'recipe', slug: r.slug })} />
          ))}
          {list.kind === 'ready' && tab === ALL && !query && <AddCard />}
        </ul>
      </main>
      <footer className="box-footer">Collected over the years, one card at a time.</footer>
    </div>
  );
}

function matches(r: Recipe, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [r.title, r.category, ...(r.alsoIn ?? []), r.from ?? '', ...(r.tags ?? []), ...r.ingredients.map((i) => i.name)]
    .join(' ')
    .toLowerCase();
  return q.split(/\s+/).every((word) => hay.includes(word));
}
