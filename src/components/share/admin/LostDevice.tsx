import { useState } from 'react';
import { href } from '../../../lib/route';
import type { AdminApi, RecipeSender } from '../../../lib/share/api';
import { showCode } from '../../../lib/share/devices';
import { linkTo } from '../../../lib/shareLink';
import { ShareButton } from '../../ShareButton';

/** For someone whose old phone is gone: the admin finds them by what they sent and gives them a code. */
export function LostDevice({ api }: { api: AdminApi }) {
  const [people, setPeople] = useState<RecipeSender[] | null>(null);
  const [made, setMade] = useState<{ id: string; code: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  const load = () => {
    setError('');
    api.senders().then(setPeople).catch(fail);
  };
  const make = async (id: string) => {
    setBusy(id);
    setError('');
    try {
      setMade({ id, code: (await api.deviceCode(id)).code });
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  return (
    <article className="index-card share-card admin-inbox">
      <details className="admin-turned-away" onToggle={(e) => e.currentTarget.open && load()}>
        <summary className="admin-inbox__head">Someone lost their phone?</summary>
        <p className="share-muted">
          Make a code that puts their recipes on their new device. It works once, for 24 hours. Whoever uses it can change their recipes, so give it to them yourself.
        </p>
        {!people && !error && <p className="share-muted">Getting the list…</p>}
        {people?.length === 0 && <p className="share-muted">Nobody has sent anything in yet.</p>}
        <ul className="admin-inbox__list">
          {people?.map((p) => (
            <li key={p.id} className="admin-inbox__item">
              <span className="admin-inbox__row">
                <span>
                  <b className="admin-inbox__title">{p.name}</b>
                  <span className="admin-inbox__sub">{sentIn(p)}</span>
                </span>
              </span>
              {made?.id === p.id ? (
                <div className="move-made">
                  <b className="move-code">{showCode(made.code)}</b>
                  <ShareButton
                    label="Send the link"
                    link={() => ({ title: 'Your recipes', text: `Open this on your new device to get your recipes, or type ${showCode(made.code)}.`, url: linkTo(href({ kind: 'move', code: made.code })) })}
                  />
                </div>
              ) : (
                <button className="btn btn--ghost admin-inbox__act" aria-label={`Make a code for ${p.name}`} disabled={busy === p.id} onClick={() => void make(p.id)}>
                  Make a code
                </button>
              )}
            </li>
          ))}
        </ul>
        {error && <p className="share-error">{error}</p>}
      </details>
    </article>
  );
}

function sentIn({ titles, photos }: RecipeSender): string {
  const shown = titles.slice(0, 3).join(', ') + (titles.length > 3 ? ` and ${titles.length - 3} more` : '');
  return [shown, photos > 0 && `${photos} photo${photos === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
}
