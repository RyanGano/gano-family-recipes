import { useEffect, useState } from 'react';
import { href } from '../../../lib/route';
import { ApiError, type AdminApi, type AdminSummary, type Stage } from '../../../lib/share/api';
import type { Remote } from '../../../lib/share/useShare';
import { ShareTop } from '../ShareStart';
import { AdminGate } from './AdminGate';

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
