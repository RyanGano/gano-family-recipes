import { useEffect, useState } from 'react';
import { href } from '../../../lib/route';
import { ApiError, photoAddress, type AdminApi, type AdminSummary, type CookPhoto, type Stage } from '../../../lib/share/api';
import { useRecipeList } from '../../../lib/useRecipes';
import type { Remote } from '../../../lib/share/useShare';
import { ShareTop } from '../ShareStart';
import { AdminGate } from './AdminGate';
import { AdminNotify } from './AdminNotify';
import { PreapprovedPeople, PreapproveToggle, usePreapproved } from './Preapprove';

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

/** The inbox's sections, in order. Only the first is the admin's to act on; it starts open. */
interface Group {
  title: string;
  empty?: string;
  has: (r: AdminSummary) => boolean;
}
const GROUPS: Group[] = [
  { title: 'Waiting for you', empty: 'Nothing needs you right now.', has: (r) => r.stage === 'approval' },
  { title: 'Waiting on them', has: (r) => (['new', 'check-reading', 'questions', 'review'] as Stage[]).includes(r.stage) },
  { title: 'Being worked on', has: (r) => (['reading', 'thinking', 'revising', 'publishing'] as Stage[]).includes(r.stage) },
  { title: 'Live', has: (r) => r.stage === 'live' },
  { title: 'Not added', has: (r) => r.stage === 'declined' },
  { title: 'Stopped', has: (r) => r.stage === 'withdrawn' },
];

/** Finished recipes, the only ones that can be hidden. Anything still going needs a decision. */
const HIDEABLE: Stage[] = ['live', 'declined', 'withdrawn'];

/** What hiding a recipe does, said before it's done. */
function hideNote(r: AdminSummary): string {
  const where = r.stage === 'live' ? 'It stays in the box.' : `It leaves ${r.ownerName}'s list too.`;
  return `${where} Nothing is deleted: put it back any time from Hidden, and it comes back by itself if ${r.ownerName} changes it.`;
}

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
  const [error, setError] = useState('');
  const preapproved = usePreapproved(api);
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
  const shown = all.filter((r) => !r.hidden);
  const removed = all.filter((r) => r.hidden);

  /** Hides or puts back one recipe. A recipe still going comes back turned down, so the list is fetched again. */
  const setHidden = async (r: AdminSummary, hidden: boolean) => {
    setError('');
    try {
      await (hidden ? api.hide(r.id) : api.unhide(r.id));
      setList({ kind: 'ready', value: await api.list() });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="share-page">
      <ShareTop title="Recipe inbox" sub={`Admin · ${name}`} back={{ kind: 'box' }} />
      <AdminNotify api={api} />
      <PhotoQueue api={api} preapproved={preapproved} />
      <TurnedAway api={api} />
      <article className="index-card share-card admin-inbox">
        {list.kind === 'loading' && <p className="share-muted">Opening the inbox…</p>}
        {list.kind === 'error' && <p className="share-error">{list.error.status === 403 ? "This account isn't the admin." : list.error.message}</p>}
        {list.kind === 'ready' && all.length === 0 && <p className="share-muted">Nobody has sent in a recipe yet.</p>}
        {error && <p className="share-error">{error}</p>}
        {list.kind === 'ready' &&
          all.length > 0 &&
          GROUPS.map((g, i) => {
            const items = shown.filter(g.has);
            if (!items.length && !g.empty) return null;
            return (
              <InboxGroup key={g.title} title={g.title} count={items.length} open={i === 0}>
                {items.length ? (
                  <ul className="admin-inbox__list">
                    {items.map((r) => (
                      <InboxRow key={r.id} r={r} onHide={() => setHidden(r, true)} />
                    ))}
                  </ul>
                ) : (
                  <p className="share-muted admin-inbox__empty">{g.empty}</p>
                )}
              </InboxGroup>
            );
          })}
        {removed.length > 0 && (
          <InboxGroup title="Hidden" count={removed.length} open={false}>
            <ul className="admin-inbox__list">
              {removed.map((r) => (
                <li key={r.id} className="admin-inbox__item">
                  <span className="admin-inbox__row">
                    <span>
                      <b className="admin-inbox__title">{r.title}</b>
                      <span className="admin-inbox__sub">
                        {r.ownerName} · {WAITING_ON[r.stage](r.ownerName)}
                      </span>
                    </span>
                  </span>
                  <button className="btn btn--ghost admin-inbox__act" onClick={() => void setHidden(r, false)}>
                    Put back
                  </button>
                </li>
              ))}
            </ul>
          </InboxGroup>
        )}
      </article>
      <PhotosUp api={api} />
      <PreapprovedPeople {...preapproved} />
    </div>
  );
}

/** One section of the inbox: an expander with its count in the heading. */
function InboxGroup({ title, count, open, children }: { title: string; count: number; open: boolean; children: React.ReactNode }) {
  return (
    <details className="admin-inbox__group" open={open}>
      <summary>
        <h2 className="admin-inbox__head">
          {title} · {count}
        </h2>
      </summary>
      {children}
    </details>
  );
}

function InboxRow({ r, onHide }: { r: AdminSummary; onHide: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = r.stage === 'approval';
  const badge = ready ? 'Review' : r.stage === 'live' ? 'Live' : r.stage === 'publishing' ? 'Going live' : r.stage === 'declined' || r.stage === 'withdrawn' ? 'Closed' : 'Waiting';
  const tone = ready ? 'need' : r.stage === 'live' ? 'live' : r.stage === 'publishing' ? 'wait' : 'grey';
  const canHide = HIDEABLE.includes(r.stage);
  const hide = async () => {
    setBusy(true);
    await onHide();
    setBusy(false);
    setAsking(false);
  };
  return (
    <li className="admin-inbox__item">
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
      {canHide && !asking && (
        <button className="btn btn--ghost admin-inbox__act" aria-label={`Hide ${r.title}`} onClick={() => setAsking(true)}>
          Hide
        </button>
      )}
      {asking && (
        <div className="admin-inbox__confirm" role="group" aria-label={`Hide ${r.title}?`}>
          <span>
            <b>Hide it from the inbox?</b> {hideNote(r)}
          </span>
          <span className="admin-inbox__confirm-actions">
            <button className="btn btn--primary" disabled={busy} onClick={() => void hide()}>
              Hide it
            </button>
            <button className="btn btn--ghost" disabled={busy} onClick={() => setAsking(false)}>
              Cancel
            </button>
          </span>
        </div>
      )}
    </li>
  );
}

/** Photos people sent of recipes they made, waiting to go on the recipe. Hidden when there are none. */
function PhotoQueue({ api, preapproved }: { api: AdminApi; preapproved: ReturnType<typeof usePreapproved> }) {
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
            {/* One tick per person, under the first of their photos. */}
            {p.ownerId && preapproved.people && photos.find((x) => x.ownerId === p.ownerId) === p && (
              <span className="admin-photos__preapprove">
                <PreapproveToggle name={p.by} on={preapproved.people.some((x) => x.id === p.ownerId)} onChange={(on) => preapproved.set(p.ownerId!, on)} />
              </span>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="share-error">{error}</p>}
    </article>
  );
}

/** Family photos on recipes now, newest first, so one that went up without a look can come down. Fetched when opened. */
function PhotosUp({ api }: { api: AdminApi }) {
  const [photos, setPhotos] = useState<CookPhoto[] | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const recipes = useRecipeList();
  const titleOf = (slug: string) => (recipes.kind === 'ready' ? recipes.value.find((r) => r.slug === slug)?.title : undefined) ?? slug;
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  const load = () => {
    setError('');
    api
      .photosUp()
      .then((value) => setPhotos([...value].reverse()))
      .catch(fail);
  };
  const takeDown = async (p: CookPhoto) => {
    if (!window.confirm(`Take ${p.by}'s photo off ${titleOf(p.recipe)}? The photo is deleted, and this can't be undone.`)) return;
    setBusy(p.id);
    setError('');
    try {
      await api.declinePhoto(p.id);
      setPhotos((list) => list?.filter((x) => x.id !== p.id) ?? null);
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  return (
    <article className="index-card share-card admin-inbox">
      <details className="admin-turned-away" onToggle={(e) => e.currentTarget.open && load()}>
        <summary className="admin-inbox__head">Photos on recipes</summary>
        {!photos && !error && <p className="share-muted">Getting the photos…</p>}
        {photos?.length === 0 && <p className="share-muted">No family photos are up yet.</p>}
        <ul className="admin-photos">
          {photos?.map((p) => (
            <li key={p.id} className="admin-photos__item admin-photos__item--up">
              <a href={photoAddress(p.url)} target="_blank" rel="noreferrer">
                <img src={photoAddress(p.url)} alt={`${titleOf(p.recipe)}, from ${p.by}`} loading="lazy" />
              </a>
              <span className="admin-photos__caption">
                <b>{titleOf(p.recipe)}</b>
                <span className="admin-inbox__sub">From {p.by}</span>
              </span>
              <button className="btn btn--ghost" disabled={busy === p.id} onClick={() => void takeDown(p)} aria-label={`Take down ${p.by}'s photo of ${titleOf(p.recipe)}`}>
                Take down
              </button>
            </li>
          ))}
        </ul>
        {error && <p className="share-error">{error}</p>}
      </details>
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
