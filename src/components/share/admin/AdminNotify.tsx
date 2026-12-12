import { useEffect, useState } from 'react';
import { adminPushState, turnOffAdminPush, turnOnAdminPush, type AdminPush, type PushState } from '../../../lib/share/push';

/**
 * The admin's switch for notices on this device: a recipe ready for review, a photo to look at,
 * a publish that failed. It only asks the browser for permission when tapped.
 */
export function AdminNotify({ api }: { api: AdminPush }) {
  const [state, setState] = useState<PushState | 'busy' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    adminPushState()
      .then((s) => live && setState(s))
      .catch(() => live && setState('unsupported'));
    return () => {
      live = false;
    };
  }, []);

  const run = (change: () => Promise<PushState>, failed: string) => {
    const before = state;
    setState('busy');
    setError('');
    change()
      .then(setState)
      .catch(() => {
        setError(failed);
        setState(before === 'busy' ? 'off' : before);
      });
  };

  let body: React.ReactNode;
  switch (state) {
    case null:
      return null;
    case 'unsupported':
      body = <p className="share-muted">This browser can't show notices. Try Chrome, Edge or Firefox.</p>;
      break;
    case 'needs-install':
      body = <p className="share-muted">On iPhone, add this site to your Home Screen, open it from there, and turn notices on here.</p>;
      break;
    case 'blocked':
      body = <p className="share-muted">Notices are blocked for this site. Allow them in your browser's site settings, then come back.</p>;
      break;
    case 'on':
      body = (
        <p className="admin-notify__row">
          <span>🔔 This device gets a notice when something needs you.</span>
          <button className="btn btn--ghost" onClick={() => run(() => turnOffAdminPush(api), "We couldn't turn notices off. Try again in a minute.")}>
            Turn off
          </button>
        </p>
      );
      break;
    default:
      body = (
        <p className="admin-notify__row">
          <span>Get a notice on this device when a recipe or photo needs you.</span>
          <button className="btn" disabled={state === 'busy'} onClick={() => run(() => turnOnAdminPush(api), "We couldn't turn on notices. Try again in a minute.")}>
            🔔 Turn on notices
          </button>
        </p>
      );
  }

  return (
    <article className="index-card share-card admin-inbox admin-notify">
      {body}
      {error && <p className="share-error">{error}</p>}
    </article>
  );
}
