import { useEffect, useState } from 'react';
import { go } from '../../../lib/route';
import { currentUser, ensureUser, sharingEnabled } from '../../../lib/share/api';
import { MAX_DISHES, mealShare, type DishEdit } from '../../../lib/share/meals';
import { useAction } from '../../../lib/share/useShare';
import { useStored, writeStored } from '../../../lib/storage';
import { ShareTop, SharingOff } from '../ShareStart';
import { AddDish } from './AddDish';

interface MealForm {
  title: string;
  from: string;
  name: string;
  dishes: DishEdit[];
}

const FORM_KEY = 'share.meal';
const blank = (): MealForm => ({ title: '', from: '', name: currentUser()?.name ?? '', dishes: [] });
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const parse = (raw: unknown): MealForm | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const dishes = (Array.isArray(r.dishes) ? r.dishes : []).flatMap((d: unknown) => {
    const { name, submission } = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>;
    if (typeof name !== 'string') return [];
    return [typeof submission === 'string' ? { name, submission, way: 'make' as const } : { name }];
  });
  return { title: str(r.title), from: str(r.from), name: str(r.name), dishes };
};

/** Opens "Add a meal" with a recipe they've sent in already on the list. */
export function startMealWith(recipe: { id: string; title: string; from?: string | null }) {
  writeStored(FORM_KEY, { ...blank(), from: recipe.from ?? '', dishes: [{ name: recipe.title, submission: recipe.id, way: 'make' }] });
  go({ kind: 'share-meal-start' });
}

/** /share/meal: name the meal and list its dishes. Only names: each dish is sorted out later. */
export function MealStart() {
  const [form, setForm] = useStored<MealForm>(FORM_KEY, parse, blank());
  const { title, from, name, dishes } = form;
  const set = (patch: Partial<MealForm>) => setForm({ ...form, ...patch });
  const [tried, setTried] = useState(false);
  const action = useAction();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  if (!sharingEnabled) return <SharingOff />;

  const missing = [title.trim().length < 2 && 'title', name.trim().length < 2 && 'name'].filter(Boolean) as string[];
  const start = () => {
    setTried(true);
    if (missing.length) {
      document.getElementById(`meal-${missing[0]}`)?.focus();
      return;
    }
    if (!dishes.length) return;
    void action.run(async () => {
      await ensureUser(name);
      const { id } = await mealShare.create({ title: title.trim(), from: from.trim() || undefined, dishes });
      setForm(blank());
      writeStored(FORM_KEY, blank());
      // Replace, so "back" can't land on the empty form and start a second copy.
      go({ kind: 'share-meal', id }, { replace: true });
    });
  };

  return (
    <div className="share-page">
      <ShareTop title="Add a meal" sub="Just the names for now" back={{ kind: 'share-start' }} />
      <article className="index-card share-card">
        <label className="field">
          <span>What do you call this meal?</span>
          <input
            id="meal-title"
            className="field__input field__input--hand"
            value={title}
            maxLength={40}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="Taco Night"
            aria-invalid={tried && missing.includes('title')}
          />
          {tried && missing.includes('title') && <small className="share-error">Give it a name first.</small>}
        </label>
        <label className="field">
          <span>Whose meal is it?</span>
          <input className="field__input" value={from} maxLength={60} onChange={(e) => set({ from: e.target.value })} placeholder="Grandma Ruth" />
        </label>
        <label className="field">
          <span>
            Your name <small>· shown as “Shared by”</small>
          </span>
          <input
            id="meal-name"
            className="field__input"
            value={name}
            maxLength={20}
            onChange={(e) => set({ name: e.target.value })}
            autoComplete="given-name"
            aria-invalid={tried && missing.includes('name')}
          />
          {tried && missing.includes('name') && <small className="share-error">Add your name first.</small>}
        </label>
      </article>
      <article className="index-card share-card">
        <p className="share-kicker">What's on the table?</p>
        {dishes.length > 0 && (
          <ul className="dish-names">
            {dishes.map((d, i) => (
              <li key={i}>
                <span>{d.name}</span>
                <button className="icon-btn" onClick={() => set({ dishes: dishes.filter((_, j) => j !== i) })} aria-label={`Remove ${d.name}`}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        {dishes.length < MAX_DISHES && <AddDish onAdd={(dish) => set({ dishes: [...dishes, { name: dish }] })} />}
        {tried && !dishes.length && <p className="share-error">Add at least one dish.</p>}
        <p className="share-muted">Homemade or store-bought, list them all. You can add more later.</p>
        {action.error && <p className="share-error">{action.error}</p>}
      </article>
      <nav className="share-bottom">
        <button className="btn btn--primary btn--big" onClick={start} disabled={action.busy}>
          {action.busy ? 'Starting…' : 'Start the meal ›'}
        </button>
      </nav>
    </div>
  );
}
