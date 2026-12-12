import { useEffect, useState } from 'react';
import { href } from '../../../lib/route';
import { ApiError, photoAddress, type AdminApi, type AdminSummary, type CookPhoto, type Stage } from '../../../lib/share/api';
import { useRecipeList } from '../../../lib/useRecipes';
import type { Remote } from '../../../lib/share/useShare';
import { ShareTop } from '../ShareStart';
import { AdminGate } from './AdminGate';
import { AdminNotify } from './AdminNotify';

/** What a recipe in progress is waiting on, for the inbox. */
export const WAITING_ON: Record<Stage, (owner: string) => string> = {
  new: (o) => `${o} is adding photos`,
  reading: () => 'The agent is reading the card',
  'check-reading': (o) => `Waiting on ${o} to check the reading`,
  thinking: () => 'The agent is working on it',
  questions: (o) => `Waiting on ${o}'s answers`,
  review: (o) => `Waiting on ${o}'s review`,
  revising: () => 'The agent is making changes',
  approval: (o) => `From ${o}`,
  publishing: () => 'Publishing… the deploy is running',
  live: () => 'In the box',
  declined: () => 'Not added',
  withdrawn: (o) => `${o} stopped it`,
};

const IN_PROGRESS = new Set<Stage>(['new', 'reading', 'check-reading', 'thinking', 'questions', 'review', 'revising', 'publishing']);

/** /admin: every recipe sent in, the ones that need Ryan first. */
export function AdminInbox() {
  return (
    <AdminGate title="Recipe inbox" back={{ kind: 'box' }}>
      {(api, name) => <Inbox api={api} name={name} />}
    </AdminGate>
  );
}

export function Inbox({ api, name }: { api: AdminApi; name: string }) {
  const [list, setList] = useState<Remote<AdminSummary[]>>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    api
      .list()
      .then((value) => live && setList({ kind: 'ready', value }))
      .catch((e: unknown) => live && setList({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'error', String(e)) }));
    return () => {
      live = false;
    };
  }, [api]);

  const all = list.kind === 'ready' ? list.value : [];
  const groups: [string, AdminSummary[]][] = [
    ['Ready for you', all.filter((r) => r.stage === 'approval')],
    ['In progress', all.filter((r) => IN_PROGRESS.has(r.stage))],
    ['Done', all.filter((r) => r.stage === 'live' || r.stage === 'declined' || r.stage === 'withdrawn')],
  ];

  return (
    <div className="share-page">
      <ShareTop title="Recipe inbox" sub={`Admin · ${name}`} back={{ kind: 'box' }} />
      <AdminNotify api={api} />
      <PhotoQueue api={api} />
      <TurnedAway api={api} />
      <article className="index-card share-card admin-inbox">
        {list.kind === 'loading' && <p className="share-muted">Opening the inbox…</p>}
        {list.kind === 'error' && <p className="share-error">{list.error.status === 403 ? "This account isn't the admin." : list.error.message}</p>}
        {list.kind === 'ready' && all.length === 0 && <p className="share-muted">Nobody has sent in a recipe yet.</p>}
        {list.kind === 'ready' &&
          groups.map(([title, items]) =>
            items.length ? (
              <section key={title}>
                <h2 className="admin-inbox__head">
                  {title} · {items.length}
                </h2>
                <ul className="admin-inbox__list">
                  {items.map((r) => (
                    <InboxRow key={r.id} r={r} />
                  ))}
                </ul>
              </section>
            ) : null,
          )}
      </article>
    </div>
  );
}

function InboxRow({ r }: { r: AdminSummary }) {
  const ready = r.stage === 'approval';
  const badge = ready ? 'Review' : r.stage === 'live' ? 'Live' : r.stage === 'publishing' ? 'Going live' : r.stage === 'declined' || r.stage === 'withdrawn' ? 'Closed' : 'Waiting';
  const tone = ready ? 'need' : r.stage === 'live' ? 'live' : r.stage === 'publishing' ? 'wait' : 'grey';
  return (
    <li>
      <a className="admin-inbox__row" href={href({ kind: 'admin-item', id: r.id })}>
        <span>
          <b className="admin-inbox__title">
            {r.title}
            {r.isChange && <span className="share-tag share-tag--changed">Change</span>}
          </b>
          <span className="admin-inbox__sub">
            {WAITING_ON[r.stage](r.ownerName)}
            {r.flags > 0 && ` · ⚠ ${r.flags} flag${r.flags === 1 ? '' : 's'}`}
          </span>
        </span>
        <span className={`share-badge share-badge--${tone}`}>{badge}</span>
      </a>
    </li>
  );
}

/** Photos people sent of recipes they made, waiting to go on the recipe. Hidden when there are none. */
function PhotoQueue({ api }: { api: AdminApi }) {
  const [photos, setPhotos] = useState<CookPhoto[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const recipes = useRecipeList();
  useEffect(() => {
    let live = true;
    api
      .photos()
      .then((value) => live && setPhotos(value))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [api]);

  const titleOf = (slug: string) => (recipes.kind === 'ready' ? recipes.value.find((r) => r.slug === slug)?.title : undefined) ?? slug;

  const decide = async (photo: CookPhoto, approve: boolean) => {
    setBusy(photo.id);
    setError('');
    try {
      await (approve ? api.approvePhoto(photo.id) : api.declinePhoto(photo.id));
      setPhotos((list) => list.filter((p) => p.id !== photo.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };

  if (!photos.length && !error) return null;
  return (
    <article className="index-card share-card admin-inbox">
      <h2 className="admin-inbox__head">Photos to look at · {photos.length}</h2>
      <ul className="admin-photos">
        {photos.map((p) => (
          <li key={p.id} className="admin-photos__item">
            <a href={photoAddress(p.url)} target="_blank" rel="noreferrer">
              <img src={photoAddress(p.url)} alt={`${titleOf(p.recipe)}, from ${p.by}`} />
            </a>
            <span className="admin-photos__caption">
              <b>{titleOf(p.recipe)}</b>
              <span className="admin-inbox__sub">From {p.by}</span>
            </span>
            <span className="admin-photos__actions">
              <button className="btn btn--primary" disabled={busy === p.id} onClick={() => void decide(p, true)}>
                Put it up
              </button>
              <button className="btn btn--ghost" disabled={busy === p.id} onClick={() => void decide(p, false)}>
                No thanks
              </button>
            </span>
          </li>
        ))}
      </ul>
      {error && <p className="share-error">{error}</p>}
    </article>
  );
}

/**
 * Photos the API turned away on arrival: adult content, pictures of words, or a photo already
 * sent. Only who, which recipe and why; the image was never kept. Hidden when there are none.
 */
function TurnedAway({ api }: { api: AdminApi }) {
  const [photos, setPhotos] = useState<CookPhoto[]>([]);
  const recipes = useRecipeList();
  useEffect(() => {
    let live = true;
    api
      .turnedAway()
      .then((value) => live && setPhotos(value))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [api]);

  const titleOf = (slug: string) => (recipes.kind === 'ready' ? recipes.value.find((r) => r.slug === slug)?.title : undefined) ?? slug;

  if (!photos.length) return null;
  return (
    <article className="index-card share-card admin-inbox">
      <details className="admin-turned-away">
        <summary className="admin-inbox__head">Photos turned away automatically · {photos.length}</summary>
        <ul className="admin-inbox__list">
          {photos.map((p) => (
            <li key={p.id} className="admin-turned-away__item">
              <b>{titleOf(p.recipe)}</b>
              <span className="admin-inbox__sub">
                From {p.by} · {new Date(p.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </span>
              <span>{p.reason}</span>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
