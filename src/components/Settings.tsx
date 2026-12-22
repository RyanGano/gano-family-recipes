import { useEffect, useId, useState } from 'react';
import { sharingEnabled } from '../lib/share/api';
import { newsPushState, turnOffNewsPush, turnOnNewsPush, type PushState } from '../lib/share/push';
import { href } from '../lib/route';
import { ShareTop } from './share/ShareStart';

/** On the lid: the way to /settings. Hidden where there is no API to send notices, its only setting. */
export function SettingsPill() {
  if (!sharingEnabled) return null;
  return (
    <a className="pill" href={href({ kind: 'settings' })}>
      <span aria-hidden>⚙︎</span> Settings
    </a>
  );
}

/** /settings: choices for this phone or browser. Nothing here needs a name or an account. */
export function Settings() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <div className="share-page">
      <ShareTop title="Settings" sub="For this device only" back={{ kind: 'box' }} />
      <article className="index-card share-card">
        <p className="share-kicker">Notifications</p>
        <NewRecipeSwitch />
      </article>
    </div>
  );
}

/** "Tell me about new recipes". It only asks the browser for permission when switched on. */
function NewRecipeSwitch() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const label = useId();

  useEffect(() => {
    let live = true;
    const read = () =>
      newsPushState()
        .then((s) => live && setState(s))
        .catch(() => live && setState('unsupported'));
    void read();
    // They may have gone to the browser's settings to allow notices, and come back.
    const onVisible = () => document.visibilityState === 'visible' && void read();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const on = state === 'on';
  const flip = async () => {
    setBusy(true);
    setError('');
    try {
      setState(await (on ? turnOffNewsPush() : turnOnNewsPush()));
    } catch {
      setError(on ? "We couldn't turn this off. Try again in a minute." : "We couldn't turn this on. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="setting">
        <div>
          <b id={label}>New recipes</b>
          <p className="share-muted">Get a notification when a recipe is added to the box.</p>
        </div>
        <button
          className="switch"
          role="switch"
          aria-checked={on}
          aria-labelledby={label}
          aria-busy={busy}
          disabled={busy || (state !== 'on' && state !== 'off')}
          onClick={() => void flip()}
        />
      </div>
      {state === 'needs-install' && (
        <p className="share-muted">
          On iPhone and iPad, notifications only work from the Home Screen. In Safari, tap Share, then “Add to Home Screen”. Open the recipe box from there and come
          back to Settings.
        </p>
      )}
      {state === 'blocked' && <p className="share-muted">Notifications are blocked for this site. Allow them in your browser's site settings, then come back.</p>}
      {state === 'unsupported' && <p className="share-muted">This browser can't show notifications. Try Chrome, Edge or Firefox.</p>}
      {error && (
        <p className="share-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
