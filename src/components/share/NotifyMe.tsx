import { useEffect, useState } from 'react';
import { pushState, turnOnPush, type PushState } from '../../lib/share/push';

/**
 * "Tell me when it needs me": an opt-in for push notices about this browser's recipes. It only
 * asks the browser for permission when tapped.
 */
export function NotifyMe({ what = 'it' }: { what?: 'it' | 'a recipe' }) {
  const [state, setState] = useState<PushState | 'busy' | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    pushState()
      .then((s) => live && setState(s))
      .catch(() => live && setState('unsupported'));
    return () => {
      live = false;
    };
  }, []);

  const turnOn = () => {
    setState('busy');
    setError(false);
    turnOnPush()
      .then(setState)
      .catch(() => {
        setError(true);
        setState('off');
      });
  };

  switch (state) {
    case null:
    case 'unsupported':
      return null;
    case 'needs-install':
      return <p className="share-muted share-notify">On iPhone, add this site to your Home Screen to get a notice when {what === 'it' ? 'your recipe' : 'a recipe'} needs you.</p>;
    case 'blocked':
      return <p className="share-muted share-notify">Notices are turned off for this site in your browser settings.</p>;
    case 'on':
      return <p className="share-muted share-notify">🔔 We'll let you know on this device when {what} needs you.</p>;
    default:
      return (
        <div className="share-notify">
          <button className="btn" onClick={turnOn} disabled={state === 'busy'}>
            🔔 Tell me when {what} needs me
          </button>
          {error && <p className="share-error">We couldn't turn on notices. Try again in a minute.</p>}
        </div>
      );
  }
}
