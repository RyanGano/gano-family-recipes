import { useEffect, useState } from 'react';
import { pushState, turnOffPush, turnOnPush, type PushState } from '../../lib/share/push';

/**
 * "Tell me when it needs me": an opt-in for push notices about this browser's recipes. It only
 * asks the browser for permission when tapped.
 */
export function NotifyMe({ what = 'it' }: { what?: 'it' | 'a recipe' | 'your meal' | 'a recipe or meal' }) {
  const [state, setState] = useState<PushState | 'busy' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    pushState()
      .then((s) => live && setState(s))
      .catch(() => live && setState('unsupported'));
    return () => {
      live = false;
    };
  }, []);

  const run = (change: () => Promise<PushState>, before: PushState, failed: string) => {
    setState('busy');
    setError(null);
    change()
      .then(setState)
      .catch(() => {
        setError(failed);
        setState(before);
      });
  };
  const turnOn = () => run(turnOnPush, 'off', "We couldn't turn on notices. Try again in a minute.");
  const turnOff = () => run(turnOffPush, 'on', "We couldn't turn notices off. Try again in a minute.");

  switch (state) {
    case null:
    case 'unsupported':
      return null;
    case 'needs-install':
      return <p className="share-muted share-notify">On iPhone, add this site to your Home Screen to get a notice when {what === 'it' ? 'your recipe' : what} needs you.</p>;
    case 'blocked':
      return <p className="share-muted share-notify">Notices are turned off for this site in your browser settings.</p>;
    case 'on':
      return (
        <div className="share-notify">
          <p className="share-muted">🔔 We'll let you know on this device when {what} needs you.</p>
          <button className="btn btn--ghost" onClick={turnOff}>
            Turn off notices
          </button>
          {error && <p className="share-error">{error}</p>}
        </div>
      );
    default:
      return (
        <div className="share-notify">
          <button className="btn" onClick={turnOn} disabled={state === 'busy'}>
            🔔 Tell me when {what} needs me
          </button>
          {error && <p className="share-error">{error}</p>}
        </div>
      );
  }
}
