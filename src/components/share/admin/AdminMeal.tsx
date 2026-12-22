import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveRecipes } from '../../../api';
import type { Cuisine, Meal } from '../../../api/types';
import { useMealList } from '../../../lib/meals';
import { href } from '../../../lib/route';
import { ApiError, photoAddress, type AdminApi } from '../../../lib/share/api';
import { previewMeal, type MealStage, type SentMeal } from '../../../lib/share/meals';
import { useAction, type Remote } from '../../../lib/share/useShare';
import { CUISINES, validateMeal } from '../../../lib/validateMeal';
import { DraftMealCard } from '../../MealCard';
import { sentTitles } from '../meal/MealFlow';
import { STAGE_BADGE } from '../MyRecipes';
import { ShareTop } from '../ShareStart';
import { AdminGate } from './AdminGate';
import { MessageList, Panel, Preapprove } from './AdminReview';

/** What a meal in progress is waiting on, for the inbox. */
export const MEAL_WAITING_ON: Record<MealStage, (owner: string) => string> = {
  building: (o) => `${o} is putting it together`,
  thinking: () => 'The agent is working on it',
  questions: (o) => `Waiting on ${o}'s answers`,
  review: (o) => `Waiting on ${o}'s review`,
  revising: () => 'The agent is making changes',
  approval: (o) => `From ${o}`,
  publishing: () => "OK'd: it goes in after its last recipe",
  live: () => 'In the box',
  declined: () => 'Not added',
  withdrawn: (o) => `${o} stopped it`,
};

/** /admin/meal/<id>: the review desk for one meal sent in. */
export function AdminMeal({ id }: { id: string }) {
  return (
    <AdminGate title="Review" back={{ kind: 'admin' }}>
      {(api) => <MealDesk api={api} id={id} />}
    </AdminGate>
  );
}

export function MealDesk({ api, id }: { api: AdminApi; id: string }) {
  const [state, setState] = useState<Remote<SentMeal>>({ kind: 'loading' });
  const reload = useCallback(async () => {
    try {
      setState({ kind: 'ready', value: await api.meals.get(id) });
    } catch (e) {
      setState({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'error', String(e)) });
    }
  }, [api, id]);
  useEffect(() => {
    window.scrollTo(0, 0);
    void reload();
  }, [reload]);

  if (state.kind === 'loading') {
    return (
      <div className="share-page">
        <p className="share-muted admin-loading">Opening it…</p>
      </div>
    );
  }
  if (state.kind === 'error') {
    return (
      <div className="share-page">
        <ShareTop title="Review" back={{ kind: 'admin' }} />
        <article className="index-card share-card">
          <p className="share-error">{state.error.status === 404 ? 'There is no meal with that id.' : state.error.message}</p>
        </article>
      </div>
    );
  }
  return <View key={state.value.updatedAt} api={api} m={state.value} reload={reload} />;
}

const FINISHED: MealStage[] = ['live', 'declined', 'withdrawn'];
const HISTORY_ONLY = new Set(['notes']);

function View({ api, m, reload }: { api: AdminApi; m: SentMeal; reload: () => Promise<void> }) {
  const box = useLiveRecipes();
  const meals = useMealList();
  const [photosOn, setPhotosOn] = useState(m.photosOnMeal);
  const photoAction = useAction();
  const ready = m.stage === 'approval';
  const draft = useMemo(() => previewMeal(m, photosOn), [m, photosOn]);
  const notes = [...m.messages].reverse().find((x) => x.author === 'agent' && x.kind === 'notes')?.body;
  const note = ready ? [...m.messages].reverse().find((x) => x.kind === 'sent-for-approval')?.body : undefined;

  const coming = m.dishes.flatMap((d) => (d.submission && !d.submission.liveSlug ? [d.submission] : []));
  const problems =
    draft && box && meals.kind === 'ready'
      ? validateMeal(draft, meals.value.filter((x) => x.slug !== m.liveSlug), [...box, ...coming.flatMap((s) => (s.slug ? [{ slug: s.slug } as (typeof box)[number]] : []))])
      : null;

  return (
    <div className="admin-desk">
      <header className="admin-desk__top">
        <a className="icon-btn icon-btn--light" href={href({ kind: 'admin' })} aria-label="Back to the inbox">
          ‹
        </a>
        <div>
          <h1 className="share-top__title">🍽️ {m.draft?.title ?? m.title}</h1>
          <p className="share-top__sub">
            {m.isChange ? 'A change, asked by ' : 'Shared by '}
            {m.ownerName}
            {m.from ? ` · from ${m.from}` : ''}
          </p>
        </div>
        <span className={`share-badge share-badge--${ready ? 'need' : 'wait'}`}>{ready ? 'Ready for you' : MEAL_WAITING_ON[m.stage](m.ownerName)}</span>
      </header>

      <div className="admin-desk__cols">
        <section className="admin-col admin-col--source" aria-label="What was sent in">
          <Panel title="What they said">
            {m.story && <p className="admin-story">“{m.story}”</p>}
            <p>
              <b>Start first:</b> {m.order || 'They left it to us.'}
            </p>
            {m.photos.length > 0 && (
              <>
                <div className="admin-photos">
                  {m.photos.map((p, i) => (
                    <figure key={p.id}>
                      <a href={photoAddress(p.url)} target="_blank" rel="noreferrer">
                        <img src={photoAddress(p.url)} alt={`The meal, photo ${i + 1}`} loading="lazy" />
                      </a>
                    </figure>
                  ))}
                </div>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={photosOn}
                    disabled={!ready || photoAction.busy}
                    onChange={(e) => {
                      const photos = e.target.checked;
                      setPhotosOn(photos);
                      void photoAction.run(() => api.meals.edit(m.id, { photos })).then((ok) => !ok && setPhotosOn(!photos));
                    }}
                  />
                  <span>{m.photos.length === 1 ? 'Put the photo on the meal' : 'Put the photos on the meal'}</span>
                </label>
                {photoAction.error && <p className="share-error">{photoAction.error}</p>}
              </>
            )}
          </Panel>
          <Panel title="History">
            <MessageList messages={m.messages.filter((x) => !HISTORY_ONLY.has(x.kind))} empty="Nothing yet." />
          </Panel>
        </section>

        <section className="admin-col admin-col--draft" aria-label="The draft">
          {draft ? (
            <DraftMealCard meal={draft} id={m.id} sent={sentTitles(m)} />
          ) : (
            <article className="index-card share-card">
              <p className="share-muted">No draft yet. {MEAL_WAITING_ON[m.stage](m.ownerName)}.</p>
            </article>
          )}
        </section>

        <section className="admin-col admin-col--side" aria-label="Checks and actions">
          {m.dishes.some((d) => d.submission) && (
            <Panel title="Its recipes">
              <ul className="share-mine">
                {m.dishes.map(
                  (d) =>
                    d.submission && (
                      <li key={d.id}>
                        <a href={href({ kind: 'admin-item', id: d.submission.id })}>
                          <span className="share-mine__title">
                            {d.submission.title}
                            {!d.submission.liveSlug && <small>Holds up the meal</small>}
                          </span>
                          <span className={`share-badge share-badge--${d.submission.stage === 'approval' ? 'need' : STAGE_BADGE[d.submission.stage].tone}`}>
                            {d.submission.stage === 'approval' ? 'Review' : STAGE_BADGE[d.submission.stage].label}
                          </span>
                        </a>
                      </li>
                    ),
                )}
              </ul>
            </Panel>
          )}
          {problems && (
            <Panel title="Checks">
              <ul className="admin-checks">
                <li className={problems.length ? 'is-bad' : 'is-ok'}>{problems.length ? `⚠ Meal checks: ${problems.join(' ')}` : '✓ Meal checks pass'}</li>
              </ul>
            </Panel>
          )}
          {note && (
            <Panel title={`Note from ${m.ownerName}`}>
              <p className="admin-notes">{note}</p>
            </Panel>
          )}
          {notes && (
            <Panel title="Agent's private notes">
              <p className="admin-notes">{notes}</p>
            </Panel>
          )}
          {m.draft && <Details api={api} m={m} draft={m.draft} editable={ready} reload={reload} />}
          <Actions api={api} m={m} waitingFor={coming.length} reload={reload} />
          {m.ownerId && <Preapprove api={api} ownerId={m.ownerId} s={m} />}
        </section>
      </div>
    </div>
  );
}

/** What the admin can fix himself before it goes in. */
function Details({ api, m, draft, editable, reload }: { api: AdminApi; m: SentMeal; draft: Meal; editable: boolean; reload: () => Promise<void> }) {
  const [card, setCard] = useState({ title: draft.title, slug: draft.slug, from: draft.from ?? '', cuisine: draft.cuisine, notes: (draft.notes ?? []).join('\n') });
  const action = useAction();
  const notes = card.notes.split('\n').map((n) => n.trim()).filter(Boolean);
  const edited: Meal = { ...draft, title: card.title.trim(), slug: m.liveSlug ?? card.slug.trim(), from: card.from.trim() || undefined, cuisine: card.cuisine, notes: notes.length ? notes : undefined };
  const changed = JSON.stringify(edited) !== JSON.stringify(draft);
  const off = !editable || action.busy;
  return (
    <Panel title="On the card">
      <label className="admin-field">
        <span>Title</span>
        <input className="field__input" value={card.title} disabled={off} onChange={(e) => setCard({ ...card, title: e.target.value })} />
      </label>
      <label className="admin-field">
        <span>Slug</span>
        <input className="field__input" value={card.slug} disabled={off || !!m.liveSlug} onChange={(e) => setCard({ ...card, slug: e.target.value })} />
      </label>
      <label className="admin-field">
        <span>Cuisine</span>
        <select className="field__input" value={card.cuisine} disabled={off} onChange={(e) => setCard({ ...card, cuisine: e.target.value as Cuisine })}>
          {CUISINES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span>From</span>
        <input className="field__input" value={card.from} disabled={off} onChange={(e) => setCard({ ...card, from: e.target.value })} />
      </label>
      <label className="field">
        <span>Notes, one per line</span>
        <textarea className="field__input" rows={4} value={card.notes} disabled={off} onChange={(e) => setCard({ ...card, notes: e.target.value })} />
      </label>
      {action.error && <p className="share-error">{action.error}</p>}
      {editable && changed && (
        <button className="btn btn--sage" disabled={action.busy || !edited.title} onClick={() => void action.run(() => api.meals.edit(m.id, { meal: edited }).then(reload))}>
          Save card details
        </button>
      )}
    </Panel>
  );
}

function Actions({ api, m, waitingFor, reload }: { api: AdminApi; m: SentMeal; waitingFor: number; reload: () => Promise<void> }) {
  const [open, setOpen] = useState<'send-back' | 'decline' | null>(null);
  const [note, setNote] = useState('');
  const [hidden, setHidden] = useState(false);
  const action = useAction();
  const ready = m.stage === 'approval';
  const last = m.messages[m.messages.length - 1];

  if (FINISHED.includes(m.stage)) {
    return (
      <div className="admin-actions">
        <button
          className="btn"
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              await (hidden ? api.meals.unhide(m.id) : api.meals.hide(m.id));
              setHidden(!hidden);
            })
          }
        >
          {hidden ? 'Hidden. Put it back in the inbox' : 'Hide it from the inbox'}
        </button>
        {action.error && <p className="share-error">{action.error}</p>}
      </div>
    );
  }
  if (m.stage === 'publishing') {
    return (
      <div className="admin-actions">
        <p className="share-muted">{waitingFor ? "OK'd. It goes in once its recipes are in the box." : "Publishing: it's in the box in a few minutes, once the site deploys."}</p>
      </div>
    );
  }

  const submit = () =>
    void action.run(async () => {
      await (open === 'send-back' ? api.meals.sendBack(m.id, note.trim()) : api.meals.decline(m.id, note.trim()));
      setOpen(null);
      setNote('');
      await reload();
    });
  return (
    <div className="admin-actions">
      {ready && last?.kind === 'publish-failed' && <p className="share-error">The last publish failed: {last.body}</p>}
      {ready && (
        <>
          <button className="btn btn--primary btn--big" disabled={action.busy} onClick={() => void action.run(async () => (await api.meals.approve(m.id), await reload()))}>
            {action.busy ? 'One moment…' : waitingFor ? '✓ OK it' : '✓ Make it live'}
          </button>
          {waitingFor > 0 && <p className="share-muted">It goes in after {waitingFor === 1 ? 'its last recipe does' : `its other ${waitingFor} recipes do`}.</p>}
        </>
      )}
      <div className="admin-actions__pair">
        {ready && (
          <button className={`btn ${open === 'send-back' ? 'is-on' : ''}`} onClick={() => setOpen(open === 'send-back' ? null : 'send-back')}>
            ↩ Send back with a note
          </button>
        )}
        <button className={`btn btn--dashed ${open === 'decline' ? 'is-on' : ''}`} onClick={() => setOpen(open === 'decline' ? null : 'decline')}>
          Decline
        </button>
      </div>
      {open && (
        <div className="admin-note">
          <textarea
            className="field__input"
            rows={3}
            maxLength={1000}
            autoFocus
            value={note}
            placeholder={open === 'send-back' ? 'What should the agent change? (only the agent sees this)' : `Why, for ${m.ownerName}? Its recipes aren't affected.`}
            onChange={(e) => setNote(e.target.value)}
            aria-label={open === 'send-back' ? 'Note for the agent' : `Reason for ${m.ownerName}`}
          />
          <button className="btn btn--primary" disabled={!note.trim() || action.busy} onClick={submit}>
            {open === 'send-back' ? 'Send it back' : 'Decline it'}
          </button>
        </div>
      )}
      {action.error && <p className="share-error">{action.error}</p>}
    </div>
  );
}
