import { useState } from 'react';
import type { Recipe } from '../../../api/types';
import { go, href, type Route } from '../../../lib/route';
import { editOf, matchingRecipe, RECIPE_ASKS, type DishEdit, type DishWay, type SentDish } from '../../../lib/share/meals';
import { useMine } from '../../../lib/share/useShare';
import { Sheet } from '../../Sheet';
import { STAGE_BADGE } from '../MyRecipes';

const WAYS: { way: DishWay; label: string }[] = [
  { way: 'make', label: 'We make it' },
  { way: 'buy', label: 'We buy it' },
  { way: 'either', label: 'Either' },
];

/**
 * One dish of a meal: made, bought or either; which recipe; what to pick up. It saves when it
 * closes, however it's closed, so nothing typed is lost.
 */
export function DishSheet({
  mealId,
  dish,
  recipes,
  busy,
  error,
  onSave,
  onRemove,
  onClose,
}: {
  mealId: string;
  dish: SentDish;
  recipes: Recipe[];
  busy: boolean;
  error: string;
  /** Saves it, and says whether that worked. */
  onSave: (dish: DishEdit) => Promise<boolean>;
  onRemove: () => void;
  onClose: () => void;
}) {
  const lost = dish.submission && !dish.ready && ['declined', 'withdrawn'].includes(dish.submission.stage) ? dish.submission : null;
  const [edit, setEdit] = useState<DishEdit>(() => ({ ...editOf(dish), submission: lost ? null : dish.submission?.id }));
  const [finding, setFinding] = useState(false);
  const makes = edit.way === 'make' || edit.way === 'either';
  const buys = edit.way === 'buy' || edit.way === 'either';
  const match = matchingRecipe(dish.name, recipes);
  const before = editOf(dish);
  // A recipe that fell through stays linked until something replaces it, so the dish keeps saying why.
  const next: DishEdit = { ...edit, buy: edit.buy?.trim() || null, submission: edit.submission ?? (lost && makes && !edit.recipe ? lost.id : null) };
  const changed = (['way', 'recipe', 'submission', 'buy'] as const).some((k) => (next[k] ?? null) !== (before[k] ?? null));

  const close = async () => {
    if (busy) return;
    if (!changed || (await onSave(next))) onClose();
  };
  /** Saves the dish on the way to somewhere else. */
  const leaveFor = async (route: Route) => {
    if (!changed || (await onSave(next))) go(route);
  };
  const use = (patch: Partial<DishEdit>) => {
    setEdit({ ...edit, recipe: null, submission: null, ...patch });
    setFinding(false);
  };

  const chosen = edit.recipe
    ? { title: recipes.find((r) => r.slug === edit.recipe)?.title ?? edit.recipe, note: 'Already in the box' }
    : edit.submission
      ? dish.submission?.id === edit.submission
        ? { title: dish.submission.title, note: `You sent it in · ${STAGE_BADGE[dish.submission.stage].label}` }
        : { title: 'Your recipe', note: 'You sent it in' }
      : null;
  const sent = edit.submission && !edit.recipe ? edit.submission : null;
  const done = edit.way && (!makes || chosen) && (!buys || edit.buy?.trim());

  return (
    <Sheet title={dish.name} label={dish.name} onClose={() => void close()}>
      <div className="dish-sheet">
        {lost && (
          <p>
            {lost.stage === 'declined' ? "We couldn't add this recipe." : 'You stopped this recipe.'} <a href={href({ kind: 'share', id: lost.id })}>See it</a>, or use another, or buy this dish.
          </p>
        )}
        <div className="dish-ways" role="radiogroup" aria-label={`How do you get ${dish.name}?`}>
          {WAYS.map((w) => (
            <button key={w.way} role="radio" aria-checked={edit.way === w.way} className={`dish-way ${edit.way === w.way ? 'is-on' : ''}`} onClick={() => setEdit({ ...edit, way: w.way })}>
              {w.label}
            </button>
          ))}
        </div>
        {!edit.way && <p className="share-muted">Pick one. “Either” lets each cook choose.</p>}

        {makes && (
          <>
            <p className="share-kicker">The recipe</p>
            {chosen ? (
              <>
                <div className="dish-pick is-on">
                  <span>
                    <b>{chosen.title}</b>
                    <small>{chosen.note}</small>
                  </span>
                  <button className="link-btn" onClick={() => use({})}>
                    Change
                  </button>
                </div>
                {sent && (
                  <button className="btn" onClick={() => void leaveFor({ kind: 'share', id: sent })} disabled={busy}>
                    {(dish.submission?.id === sent && RECIPE_ASKS[dish.submission.stage]?.cta) || 'See the recipe'} ›
                  </button>
                )}
              </>
            ) : finding ? (
              <FindRecipe recipes={recipes} onPick={use} />
            ) : (
              <>
                {match && (
                  <button className="dish-pick" onClick={() => use({ recipe: match.slug })}>
                    <span>
                      <b>Use {match.title}</b>
                      <small>Already in the box</small>
                    </span>
                    <span aria-hidden>›</span>
                  </button>
                )}
                <button className="dish-pick" onClick={() => void leaveFor({ kind: 'share-dish', meal: mealId, dish: dish.id })} disabled={busy}>
                  <span>
                    <b>{match ? 'Ours is different. Add it.' : 'Add our recipe'}</b>
                    <small>Photos of the card, or type it in</small>
                  </span>
                  <span aria-hidden>›</span>
                </button>
                <button className="dish-pick" onClick={() => setFinding(true)}>
                  <span>
                    <b>Find one in the box, or one I've sent</b>
                  </span>
                  <span aria-hidden>🔍</span>
                </button>
              </>
            )}
          </>
        )}

        {buys && (
          <label className="field">
            <span>What should people pick up?</span>
            <input className="field__input" value={edit.buy ?? ''} maxLength={200} onChange={(e) => setEdit({ ...edit, buy: e.target.value })} placeholder="12 small flour tortillas" />
          </label>
        )}
        {error && <p className="share-error">{error}</p>}
        {edit.way && (
          <button className={`btn btn--big ${done ? 'btn--primary' : ''}`} onClick={() => void close()} disabled={busy}>
            {busy ? 'Saving…' : done ? 'Done' : 'Save, finish later'}
          </button>
        )}
        <button className="link-btn" onClick={onRemove} disabled={busy}>
          Take {dish.name} off the meal
        </button>
      </div>
    </Sheet>
  );
}

/** Search the box and the recipes this phone has sent in. */
function FindRecipe({ recipes, onPick }: { recipes: Recipe[]; onPick: (patch: Partial<DishEdit>) => void }) {
  const [query, setQuery] = useState('');
  const mine = useMine();
  const q = query.trim().toLowerCase();
  const has = (title: string) => title.toLowerCase().includes(q);
  const sent = mine.kind === 'ready' ? mine.value.filter((r) => !r.liveSlug && r.stage !== 'declined' && r.stage !== 'withdrawn' && has(r.title)) : [];
  const box = q ? recipes.filter((r) => has(r.title)).slice(0, 8) : [];
  return (
    <>
      <input type="search" className="field__input" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name" aria-label="Find a recipe" />
      {sent.map((r) => (
        <button key={r.id} className="dish-pick" onClick={() => onPick({ submission: r.id })}>
          <span>
            <b>{r.title}</b>
            <small>You sent it in</small>
          </span>
          <span aria-hidden>›</span>
        </button>
      ))}
      {box.map((r) => (
        <button key={r.slug} className="dish-pick" onClick={() => onPick({ recipe: r.slug })}>
          <span>
            <b>{r.title}</b>
            <small>In the box</small>
          </span>
          <span aria-hidden>›</span>
        </button>
      ))}
      {q && !sent.length && !box.length && <p className="share-muted">Nothing by that name.</p>}
      <button className="link-btn" onClick={() => onPick({})}>
        ‹ Back
      </button>
    </>
  );
}
