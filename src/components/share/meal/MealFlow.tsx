import { useEffect, useMemo, useRef, useState } from 'react';
import { go, href } from '../../../lib/route';
import { photoAddress, sharingEnabled } from '../../../lib/share/api';
import { dishStatus, editOf, MAX_DISHES, MAX_MEAL_PHOTOS, mealEdit, mealShare, nextDish, previewMeal, useSentMeal, type DishEdit, type MealStage, type SentMeal } from '../../../lib/share/meals';
import { shrinkPhoto } from '../../../lib/share/photos';
import { useAction } from '../../../lib/share/useShare';
import { useStored } from '../../../lib/storage';
import { useRecipeList } from '../../../lib/useRecipes';
import { CUISINES } from '../../../lib/validateMeal';
import { DraftMealCard } from '../../MealCard';
import { ADMIN_NAME } from '../names';
import { NotifyMe } from '../NotifyMe';
import { QuestionForm } from '../QuestionsStep';
import { ShareTop, SharingOff } from '../ShareStart';
import { NoteHint, WhereItGoes } from '../WhereItGoes';
import { AddDish } from './AddDish';
import { DishSheet } from './DishSheet';

const STOPPABLE: MealStage[] = ['building', 'thinking', 'questions', 'review', 'revising', 'approval'];
const REMOVABLE: MealStage[] = [...STOPPABLE, 'declined', 'withdrawn'];

type StepProps = { meal: SentMeal; reload: () => Promise<void> };

/** /share/meal/<id>: a meal sent in, whatever step it's at. `dish` opens that dish. */
export function MealFlow({ id, dish }: { id: string; dish?: string }) {
  const [state, reload] = useSentMeal(id);
  const stage = state.kind === 'ready' ? state.value.stage : undefined;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  if (!sharingEnabled) return <SharingOff />;
  if (state.kind === 'loading') return <div className="share-page" />;
  if (state.kind === 'error') {
    return (
      <div className="share-page">
        <ShareTop title="Add a meal" back={{ kind: 'mine' }} />
        <article className="index-card share-card">
          <p>{state.error.status === 404 ? "We couldn't find that meal. It may have been started on another phone or browser." : state.error.message}</p>
          {state.error.status !== 404 && (
            <button className="btn btn--primary" onClick={() => void reload()}>
              Try again
            </button>
          )}{' '}
          <a className="btn" href={href({ kind: 'mine' })}>
            My recipes
          </a>
        </article>
      </div>
    );
  }
  const m = state.value;
  return (
    <div className="share-page">
      <ShareTop title={m.title} sub={SUB[m.stage]} back={{ kind: 'mine' }} />
      <Step meal={m} reload={reload} dish={dish} />
      {STOPPABLE.includes(m.stage) && <Stop meal={m} reload={reload} />}
      {REMOVABLE.includes(m.stage) && !m.isChange && !m.liveSlug && <Remove meal={m} />}
    </div>
  );
}

const SUB: Partial<Record<MealStage, string>> = {
  building: 'Saved. Come back any time.',
  questions: 'A few questions',
  review: 'Check the meal',
};

function Step({ meal, reload, dish }: StepProps & { dish?: string }) {
  switch (meal.stage) {
    case 'building':
      return <Building meal={meal} reload={reload} dish={dish} />;
    case 'questions':
      return (
        <QuestionForm
          questions={meal.openQuestions}
          message={[...meal.messages].reverse().find((x) => x.kind === 'questions')?.body}
          onSend={async (answers) => {
            await mealShare.answers(meal.id, answers);
            await reload();
          }}
        />
      );
    case 'review':
      return <Review meal={meal} reload={reload} />;
    case 'live':
      return <Live meal={meal} reload={reload} />;
    case 'declined':
    case 'withdrawn':
      return <Stopped meal={meal} reload={reload} />;
    default:
      return <Waiting meal={meal} />;
  }
}

function useTitles() {
  const recipes = useRecipeList();
  const list = recipes.kind === 'ready' ? recipes.value : [];
  return { list, titleOf: (slug: string) => list.find((r) => r.slug === slug)?.title };
}

/** The checklist: one next thing to do on top, then every dish. */
function Building({ meal, reload, dish }: StepProps & { dish?: string }) {
  const { list, titleOf } = useTitles();
  const [open, setOpen] = useState<string | null>(dish ?? null);
  const [finishing, setFinishing] = useState(false);
  const action = useAction();
  const { dishes } = meal;
  const ready = dishes.filter((d) => d.ready).length;
  const allReady = ready === dishes.length && dishes.length > 1;
  const homemade = dishes.some((d) => d.way !== 'buy');
  const next = nextDish(dishes, titleOf);
  const editing = dishes.find((d) => d.id === open);

  const save = (changed: DishEdit[]) =>
    action.run(async () => {
      await mealShare.save(meal.id, mealEdit(meal, { dishes: changed }));
      await reload();
    });
  const lost = [...meal.messages].reverse().find((m) => m.kind === 'dish-lost' || m.kind === 'sent' || m.kind === 'reopened');

  if (finishing && allReady && homemade) return <Finish meal={meal} reload={reload} onBack={() => setFinishing(false)} />;
  return (
    <>
      {lost?.kind === 'dish-lost' && !allReady && (
        <article className="index-card share-card">
          <p>{lost.body}</p>
        </article>
      )}
      <article className="index-card share-card next-card">
        {allReady && homemade ? (
          <>
            <h2 className="share-hand">Every dish is ready</h2>
            <button className="btn btn--primary btn--big" onClick={() => (setFinishing(true), window.scrollTo(0, 0))}>
              Bring the meal together ›
            </button>
          </>
        ) : allReady ? (
          <>
            <h2 className="share-hand">One dish needs a recipe</h2>
            <p className="share-muted">A meal needs at least one homemade dish. Tap a dish to change it.</p>
          </>
        ) : next ? (
          <>
            <p className="share-kicker">Next</p>
            <h2 className="share-hand">{next.dish.name}</h2>
            <button className="btn btn--primary btn--big" onClick={() => (next.status.to ? go(next.status.to) : setOpen(next.dish.id))}>
              {next.status.cta} ›
            </button>
          </>
        ) : dishes.length < 2 ? (
          <>
            <h2 className="share-hand">Add another dish</h2>
            <p className="share-muted">A meal needs at least two.</p>
          </>
        ) : (
          <>
            <h2 className="share-hand">Nothing for you right now</h2>
            <p className="share-muted">We're working on your recipes. This usually takes a few minutes, and you can close this page.</p>
            <NotifyMe what="your meal" />
          </>
        )}
      </article>

      <article className="index-card share-card">
        <p className="share-kicker">
          {ready} of {dishes.length} dishes ready
        </p>
        <div className="dish-meter" aria-hidden>
          <i style={{ width: `${dishes.length ? (ready / dishes.length) * 100 : 0}%` }} />
        </div>
        <ul className="share-mine">
          {dishes.map((d) => {
            const status = dishStatus(d, titleOf);
            const inside = (
              <>
                <span className="share-mine__title">
                  {d.name}
                  <small>{status.line}</small>
                </span>
                <span className={`share-badge share-badge--${status.tone}`}>{status.badge}</span>
              </>
            );
            return (
              <li key={d.id}>
                {status.to ? (
                  <a href={href(status.to)}>{inside}</a>
                ) : (
                  <button onClick={() => setOpen(d.id)}>{inside}</button>
                )}
              </li>
            );
          })}
        </ul>
        {dishes.length < MAX_DISHES && <AddDish busy={action.busy} onAdd={(name) => void save([...dishes.map(editOf), { name }])} />}
        {action.error && !editing && <p className="share-error">{action.error}</p>}
      </article>

      {editing && (
        <DishSheet
          key={editing.id}
          mealId={meal.id}
          dish={editing}
          recipes={list}
          busy={action.busy}
          error={action.error}
          onSave={(changed) => save(dishes.map((d) => (d.id === editing.id ? changed : editOf(d))))}
          onRemove={() => {
            if (dishes.length === 1) {
              window.alert('A meal needs a dish. Add another first, or delete the meal.');
              return;
            }
            void save(dishes.filter((d) => d.id !== editing.id).map(editOf)).then((ok) => ok && setOpen(null));
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

const COMMON = ['American', 'Italian', 'Mexican', 'Tex-Mex', 'Chinese'];

interface FinishForm {
  cuisine: string;
  order: string;
  story: string;
}
const parseFinish = (raw: unknown): FinishForm | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return { cuisine: str(r.cuisine), order: str(r.order), story: str(r.story) };
};

/** "Bring it together": what kind of food, what to start first, a story, and photos of the whole meal. */
function Finish({ meal, reload, onBack }: StepProps & { onBack: () => void }) {
  const [form, setForm] = useStored<FinishForm>(`share.finish.${meal.id}`, parseFinish, { cuisine: meal.cuisine ?? '', order: meal.order ?? '', story: meal.story ?? '' });
  const [more, setMore] = useState(() => !!form.cuisine && !COMMON.includes(form.cuisine));
  const [uploading, setUploading] = useState(false);
  const action = useAction();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);

  const upload = (files: FileList | null) => {
    const chosen = [...(files ?? [])].slice(0, MAX_MEAL_PHOTOS - meal.photos.length);
    if (!chosen.length) return;
    setUploading(true);
    void action
      .run(async () => {
        for (const file of chosen) await mealShare.addPhoto(meal.id, await shrinkPhoto(file));
      })
      .finally(() => {
        setUploading(false);
        void reload();
      });
  };
  const finish = () =>
    void action.run(async () => {
      await mealShare.save(meal.id, mealEdit(meal, { cuisine: form.cuisine || null, order: form.order.trim() || null, story: form.story.trim() || null }));
      await mealShare.finish(meal.id);
      await reload();
    });

  return (
    <>
      <article className="index-card share-card">
        <p className="share-kicker">What kind of food is it?</p>
        <div className="cuisines" role="radiogroup" aria-label="What kind of food is it?">
          {(more ? CUISINES : COMMON).map((c) => (
            <button key={c} role="radio" aria-checked={form.cuisine === c} className={`dish-way ${form.cuisine === c ? 'is-on' : ''}`} onClick={() => setForm({ ...form, cuisine: c })}>
              {c}
            </button>
          ))}
          {!more && (
            <button className="dish-way" onClick={() => setMore(true)}>
              More…
            </button>
          )}
        </div>
      </article>
      <article className="index-card share-card">
        <label className="field">
          <span>
            What do you start first, so it's all hot together? <small>· optional</small>
          </span>
          <textarea className="field__input" rows={3} maxLength={1000} value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} placeholder="Salsa in the morning. Tortillas before the beef, wrapped in a towel." />
          <small className="share-muted">Leave it blank and we'll suggest an order from the recipe times.</small>
        </label>
        <label className="field">
          <span>
            A line of family story <small>· optional</small>
          </span>
          <textarea className="field__input" rows={2} maxLength={500} value={form.story} onChange={(e) => setForm({ ...form, story: e.target.value })} placeholder="Every Friday when the cousins came over…" />
        </label>
      </article>
      <article className="index-card share-card">
        <p className="share-kicker">A photo of the whole meal · optional</p>
        {meal.photos.length > 0 && (
          <ul className="share-photos">
            {meal.photos.map((p, i) => (
              <li key={p.id} className="share-polaroid">
                <img src={photoAddress(p.url)} alt={`The meal, photo ${i + 1}`} />
                <span>The meal</span>
                <button
                  className="share-polaroid__remove"
                  aria-label={`Remove photo ${i + 1}`}
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await mealShare.removePhoto(meal.id, p.id);
                      await reload();
                    })
                  }
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        {meal.photos.length < MAX_MEAL_PHOTOS && (
          <div className="share-photo-actions share-photo-actions--two">
            <button className="btn btn--sage" onClick={() => camera.current?.click()} disabled={action.busy}>
              📷 Take {meal.photos.length ? 'another' : 'a photo'}
            </button>
            <button className="btn" onClick={() => library.current?.click()} disabled={action.busy}>
              🖼 Choose one
            </button>
          </div>
        )}
        <p className="share-muted">No photo yet? Skip it: you can add one from the meal once it's in the box.</p>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (upload(e.target.files), (e.target.value = ''))} />
        <input ref={library} type="file" accept="image/*" multiple hidden onChange={(e) => (upload(e.target.files), (e.target.value = ''))} />
        {uploading && <p className="share-muted">Sending your photo…</p>}
        {action.error && <p className="share-error">{action.error}</p>}
      </article>
      <nav className="share-bottom share-bottom--two">
        <button className="btn" onClick={onBack} disabled={action.busy}>
          ‹ Back
        </button>
        <button className="btn btn--primary btn--big" onClick={finish} disabled={action.busy}>
          Put it together ›
        </button>
      </nav>
    </>
  );
}

const WAITING: Partial<Record<MealStage, { icon: string; title: string; text: (m: SentMeal) => string }>> = {
  thinking: { icon: '🍽️', title: 'Setting the table…', text: () => "We're checking that the amounts match and working out what to start first. It takes a few minutes, and you can close this page." },
  revising: { icon: '✏️', title: 'Making your changes…', text: () => "We're working your notes into the meal. You'll check it again." },
  approval: {
    icon: '📬',
    title: `Sent to ${ADMIN_NAME}!`,
    text: (m) => (m.isChange ? `Your part is done. The change goes in as soon as ${ADMIN_NAME} has OK'd it.` : `Your part is done. The meal goes in the box as soon as ${ADMIN_NAME} has OK'd it and its last recipe is in.`),
  },
  publishing: {
    icon: '📦',
    title: 'Adding it to the box…',
    text: (m) => (m.dishes.some((d) => d.submission && !d.submission.liveSlug) ? "It goes in as soon as its last recipe is in the box." : 'It takes a few minutes to go live.'),
  },
};

function Waiting({ meal }: { meal: SentMeal }) {
  const { titleOf } = useTitles();
  const w = WAITING[meal.stage];
  if (!w) return null;
  return (
    <>
      <article className="index-card share-card share-card--center">
        <div className="share-big-icon" aria-hidden>
          {w.icon}
        </div>
        <h2 className="share-hand">{w.title}</h2>
        <p className="share-muted">{w.text(meal)}</p>
        <NotifyMe what="your meal" />
      </article>
      <article className="index-card share-card">
        <p className="share-kicker">Its dishes</p>
        <ul className="share-mine">
          {meal.dishes.map((d) => {
            const status = dishStatus(d, titleOf);
            const inside = (
              <>
                <span className="share-mine__title">
                  {d.name}
                  <small>{status.line}</small>
                </span>
                <span className={`share-badge share-badge--${status.tone}`}>{status.badge}</span>
              </>
            );
            return <li key={d.id}>{d.submission ? <a href={href({ kind: 'share', id: d.submission.id })}>{inside}</a> : <div className="share-mine__row">{inside}</div>}</li>;
          })}
        </ul>
      </article>
    </>
  );
}

/** The meal's page as everyone will see it: send it on, say what's off, or go back to the dishes. */
function Review({ meal, reload }: StepProps) {
  const [note, setNote] = useState('');
  const action = useAction();
  const draft = useMemo(() => previewMeal(meal), [meal]);
  if (!draft) return null;
  const submit = (send: boolean) =>
    void action.run(async () => {
      await mealShare.review(meal.id, { send, note: note.trim() || undefined });
      await reload();
    });
  return (
    <>
      <DraftMealCard meal={draft} id={meal.id} sent={sentTitles(meal)} />
      <article className="index-card share-card">
        <label className="field">
          <span>Anything off? Say it in your own words.</span>
          <textarea className="field__input" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="We always warm the tortillas last." />
          <NoteHint straightIn={meal.ownerPreapproved} />
        </label>
        <WhereItGoes straightIn={meal.ownerPreapproved} what={meal.isChange ? 'change' : 'meal'} waits={meal.dishes.some((d) => d.submission && !d.submission.liveSlug)} />
        {action.error && <p className="share-error">{action.error}</p>}
        <button className="link-btn" disabled={action.busy} onClick={() => void action.run(async () => (await mealShare.reopen(meal.id), await reload()))}>
          Change its dishes or photos
        </button>
      </article>
      <nav className="share-bottom share-bottom--two">
        <button className="btn btn--big" disabled={!note.trim() || action.busy} onClick={() => submit(false)}>
          Ask for changes
        </button>
        <button className="btn btn--primary btn--big" disabled={action.busy} onClick={() => submit(true)}>
          {!meal.ownerPreapproved ? `Send to ${ADMIN_NAME}` : meal.isChange ? 'Make the change' : 'Put it in the box'} ›
        </button>
      </nav>
    </>
  );
}

/** Names for the recipes in a draft that aren't in the box yet, by slug. */
export const sentTitles = (meal: SentMeal): Record<string, string> =>
  Object.fromEntries(meal.dishes.flatMap((d) => (d.submission?.slug ? [[d.submission.slug, d.submission.title]] : [])));

function Live({ meal, reload }: StepProps) {
  const action = useAction();
  const slug = meal.liveSlug ?? '';
  const url = `${location.origin}${href({ kind: 'meal', slug })}`;
  const last = [...meal.messages].reverse().find((m) => m.kind === 'change-declined' || m.kind === 'changed');
  const shareLink = async () => {
    if (navigator.share) await navigator.share({ title: meal.title, url }).catch(() => undefined);
    else await navigator.clipboard?.writeText(url);
  };
  return (
    <>
      <article className="index-card share-card share-card--center">
        <div className="share-big-icon" aria-hidden>
          🎉
        </div>
        <h2 className="share-hand">It's in the box!</h2>
        <p className="share-muted">{meal.title} is on the Meals tab.</p>
        {last?.kind === 'change-declined' && <p className="share-muted">About your last change: {last.body}</p>}
        {last?.kind === 'changed' && <p className="share-muted">Your last change is in.</p>}
      </article>
      <div className="share-actions">
        <a className="btn btn--primary btn--big" href={href({ kind: 'meal', slug })}>
          Open the meal ›
        </a>
        <button className="btn btn--big" onClick={() => void shareLink()}>
          ↗ Share the link
        </button>
        <button className="btn" disabled={action.busy} onClick={() => void action.run(async () => (await mealShare.reopen(meal.id), await reload()))}>
          ✎ Change something
        </button>
        {action.error && <p className="share-error">{action.error}</p>}
        <a className="btn btn--ghost share-on-wood" href={href({ kind: 'share-start' })}>
          ＋ Add something else
        </a>
      </div>
    </>
  );
}

function Stopped({ meal, reload }: StepProps) {
  const action = useAction();
  const last = [...meal.messages].reverse().find((m) => m.kind === 'declined' || m.kind === 'withdrawn');
  return (
    <article className="index-card share-card">
      <h2 className="share-hand">{meal.stage === 'withdrawn' ? 'You stopped this one' : 'Not added to the box'}</h2>
      {last?.body && <p>{last.body}</p>}
      <p className="share-muted">Any recipes you sent in for it carry on by themselves.</p>
      {meal.stage === 'withdrawn' && (
        <button className="btn btn--primary" disabled={action.busy} onClick={() => void action.run(async () => (await mealShare.reopen(meal.id), await reload()))}>
          Pick it back up
        </button>
      )}
      {action.error && <p className="share-error">{action.error}</p>}
      <a className="btn" href={href({ kind: 'share-start' })}>
        Add something else
      </a>
    </article>
  );
}

function Stop({ meal, reload }: StepProps) {
  const action = useAction();
  const stop = () => {
    const question = meal.isChange ? 'Stop this change? The meal stays as it is in the box.' : `Stop ${meal.title}? Its recipes carry on, and you can pick it back up later.`;
    if (window.confirm(question)) void action.run(async () => (await mealShare.withdraw(meal.id), await reload()));
  };
  return (
    <p className="share-withdraw">
      <button className="link-btn" onClick={stop} disabled={action.busy}>
        {meal.isChange ? 'Stop this change' : 'Stop this meal'}
      </button>
      {action.error && <span className="share-error"> {action.error}</span>}
    </p>
  );
}

function Remove({ meal }: { meal: SentMeal }) {
  const action = useAction();
  const remove = () => {
    if (window.confirm(`Delete ${meal.title}? Its recipes stay. This can't be undone.`))
      void action.run(async () => {
        await mealShare.remove(meal.id);
        go({ kind: 'mine' }, { replace: true });
      });
  };
  return (
    <p className="share-withdraw">
      <button className="link-btn" onClick={remove} disabled={action.busy}>
        Delete this meal
      </button>
      {action.error && <span className="share-error"> {action.error}</span>}
    </p>
  );
}
