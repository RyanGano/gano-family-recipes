import { useEffect, useId, useState, type ReactNode } from 'react';
import { sharingEnabled } from '../lib/share/api';
import { newsPushState, turnOffNewsPush, turnOnNewsPush, type PushState } from '../lib/share/push';
import { useHandsFreeSetting } from '../lib/handsFree';
import { href } from '../lib/route';
import { askForMic, voiceSupported } from '../lib/voice';
import { useWakeLock } from '../lib/wakeLock';
import { AnotherDevice } from './share/move/AnotherDevice';
import { ShareTop } from './share/ShareStart';

/** On the lid. The word stays, on any screen: a gear alone is easy to miss. */
export function SettingsPill() {
  return (
    <a className="pill" href={href({ kind: 'settings' })}>
      <span aria-hidden>⚙︎</span>
      <span>Settings</span>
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
        <p className="share-kicker">While you cook</p>
        <ScreenSwitch />
        <ListenSwitch />
      </article>
      {sharingEnabled && (
        <article className="index-card share-card">
          <p className="share-kicker">Notifications</p>
          <NewRecipeSwitch />
        </article>
      )}
      {sharingEnabled && (
        <article className="index-card share-card">
          <p className="share-kicker">Your recipes</p>
          <AnotherDevice />
        </article>
      )}
    </div>
  );
}

function Setting({
  name,
  about,
  on,
  busy = false,
  disabled = false,
  onFlip,
}: {
  name: string;
  about: ReactNode;
  on: boolean;
  busy?: boolean;
  disabled?: boolean;
  onFlip: () => void;
}) {
  const label = useId();
  return (
    <div className="setting">
      <div>
        <b id={label}>{name}</b>
        <p className="share-muted">{about}</p>
      </div>
      <button className="switch" role="switch" aria-checked={on} aria-labelledby={label} aria-busy={busy} disabled={busy || disabled} onClick={onFlip} />
    </div>
  );
}

function ScreenSwitch() {
  const { state, enabled, setEnabled } = useWakeLock();
  const supported = state !== 'unsupported';
  return (
    <Setting
      name="Keep the screen on"
      about={supported ? "Your screen won't go dark while the recipe box is open." : "This browser can't keep the screen on."}
      on={supported && enabled}
      disabled={!supported}
      onFlip={() => setEnabled(!enabled)}
    />
  );
}

/**
 * "Listen when I start cooking". Turning it on asks for the microphone right here, so the question
 * comes up now and not with flour on the cook's hands.
 */
function ListenSwitch() {
  const [on, setOn] = useHandsFreeSetting();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const supported = voiceSupported();

  const flip = async () => {
    setError('');
    if (on) return setOn(false);
    setBusy(true);
    const mic = await askForMic();
    setBusy(false);
    if (mic === 'ok') setOn(true);
    else if (mic === 'no-mic') setError("We couldn't find a microphone on this device.");
    else setError("The microphone is blocked for this site. Allow it in your browser's site settings, then try again.");
  };

  return (
    <>
      <Setting
        name="Listen when I start cooking"
        about={
          supported
            ? 'Turns on the 🎤 by itself in cook mode, so you can just say “next” or “back”. Tap the 🎤 to stop it.'
            : "This browser can't do voice control. Try Chrome on Android or Safari on iPhone."
        }
        on={supported && on}
        busy={busy}
        disabled={!supported}
        onFlip={() => void flip()}
      />
      {supported && on && (
        <p className="share-muted">
          It only listens while a recipe's steps are on screen. Your browser's speech service (Google's or Apple's, usually) turns what it hears into words. The recipe
          box doesn't record or keep any of it.
        </p>
      )}
      {error && (
        <p className="share-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/** "Tell me about new recipes". It only asks the browser for permission when switched on. */
function NewRecipeSwitch() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
      <Setting
        name="New recipes"
        about="Get a notification when a recipe is added to the box."
        on={on}
        busy={busy}
        disabled={state !== 'on' && state !== 'off'}
        onFlip={() => void flip()}
      />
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
