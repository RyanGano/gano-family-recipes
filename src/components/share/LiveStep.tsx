import { useState } from 'react';
import { href } from '../../lib/route';
import { share, type Submission } from '../../lib/share/api';
import { useAction } from '../../lib/share/useShare';
import { MayAlsoChange } from './AlsoChanges';
import { ADMIN_NAME } from './names';

/** It's in the box: open it, share it, add another, or ask for a change. */
export function LiveStep({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [change, setChange] = useState('');
  const action = useAction();
  const slug = s.liveSlug ?? s.slug ?? '';
  const url = `${location.origin}${href({ kind: 'recipe', slug })}`;
  const lastChange = [...s.messages].reverse().find((m) => m.kind === 'change-declined' || m.kind === 'changed');

  const shareLink = async () => {
    if (navigator.share) await navigator.share({ title: s.title, url }).catch(() => undefined);
    else await navigator.clipboard?.writeText(url);
  };
  const send = () =>
    void action.run(async () => {
      await share.change(s.id, change.trim());
      setAsking(false);
      await reload();
    });

  return (
    <>
      <article className="index-card share-card share-card--center">
        <div className="share-big-icon" aria-hidden>
          🎉
        </div>
        <h2 className="share-hand">It's in the box!</h2>
        <p className="share-muted">{s.title} is now part of the Gano Family Recipe Box.</p>
        {lastChange?.kind === 'change-declined' && <p className="share-muted">About your last change: {lastChange.body}</p>}
        {lastChange?.kind === 'changed' && <p className="share-muted">Your last change is in.</p>}
      </article>
      <div className="share-actions">
        <a className="btn btn--primary btn--big" href={href({ kind: 'recipe', slug })}>
          Open the recipe ›
        </a>
        <button className="btn btn--big" onClick={() => void shareLink()}>
          ↗ Share the link
        </button>
        {!asking ? (
          <button className="btn" onClick={() => setAsking(true)}>
            ✎ Ask for a change
          </button>
        ) : (
          <article className="index-card share-card">
            <label className="field">
              <span>What should change?</span>
              <textarea className="field__input" rows={3} maxLength={1000} value={change} onChange={(e) => setChange(e.target.value)} placeholder="It's 2 cans of soup, not 1." autoFocus />
            </label>
            <MayAlsoChange slug={slug} />
            <p className="share-muted">
              We'll draft the fix, you check it, and {s.ownerPreapproved ? 'then it goes straight to the site.' : `it goes to ${ADMIN_NAME} again before it changes in the box.`}
            </p>
            {action.error && <p className="share-error">{action.error}</p>}
            <div className="share-row">
              <button className="btn" onClick={() => setAsking(false)}>
                Cancel
              </button>
              <button className="btn btn--primary" disabled={change.trim().length < 3 || action.busy} onClick={send}>
                Send the change
              </button>
            </div>
          </article>
        )}
        <a className="btn btn--ghost share-on-wood" href={href({ kind: 'share-recipe' })}>
          ＋ Add another recipe
        </a>
      </div>
    </>
  );
}
