import { useCallback, useEffect, useRef, useState } from 'react';
import { href } from '../../../lib/route';
import { currentUser, sharingEnabled } from '../../../lib/share/api';
import { devices, hasSomethingToMove, showCode, type DeviceCode } from '../../../lib/share/devices';
import { useAction } from '../../../lib/share/useShare';
import { linkTo } from '../../../lib/shareLink';
import { QrCode } from '../../QrCode';
import { ShareButton } from '../../ShareButton';
import { ShareTop, SharingOff } from '../ShareStart';
import { RemoveFromThis, SignOutOthers } from './AnotherDevice';

const CHECK_EVERY_MS = 4000;

/** /move/show, on the device that has the recipes: a code for the other one, until it's used. */
export function MoveShow() {
  const [code, setCode] = useState<DeviceCode | null>(null);
  const [state, setState] = useState<'waiting' | 'used' | 'expired'>('waiting');
  const { error, run } = useAction();
  const asked = useRef(false);

  const make = useCallback(
    () =>
      run(async () => {
        setCode(await devices.newCode());
        setState('waiting');
      }),
    [run],
  );
  useEffect(() => {
    window.scrollTo(0, 0);
    // Once: each new code stops the last one.
    if (asked.current || !sharingEnabled || !hasSomethingToMove()) return;
    asked.current = true;
    void make();
  }, [make]);

  useEffect(() => {
    if (!code || state !== 'waiting') return;
    let live = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        if ((await devices.isUsed(code.id)) && live) setState('used');
      } catch (e) {
        // Offline for a moment is not an expired code.
        if (live && (e as { reason?: string }).reason === 'bad-code') setState('expired');
      }
    };
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      live = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [code, state]);

  if (!sharingEnabled) return <SharingOff />;
  const url = code && linkTo(href({ kind: 'move', code: code.code }));
  return (
    <div className="share-page">
      <ShareTop title={state === 'used' ? 'All set' : 'Use another device'} back={{ kind: 'settings' }} />
      {state === 'used' ? (
        <Used />
      ) : (
        <article className="index-card share-card share-card--center">
          {!hasSomethingToMove() && <p>There's nothing on this device to move yet. Open this page on the one that has your recipes.</p>}
          {error && (
            <>
              <p className="share-error" role="alert">
                {error}
              </p>
              <button className="btn" onClick={() => void make()}>
                Try again
              </button>
            </>
          )}
          {!code && !error && hasSomethingToMove() && <p className="share-muted">Getting a code…</p>}
          {code && !error && state === 'expired' && (
            <>
              <p>That code has expired.</p>
              <button className="btn btn--primary" onClick={() => void make()}>
                Get a new code
              </button>
            </>
          )}
          {code && url && !error && state === 'waiting' && (
            <>
              <p>Point your other device's camera at this.</p>
              <QrCode text={url} label="QR code that opens your recipes on another device" />
              <p className="share-muted">Or open {linkTo(href({ kind: 'move' })).replace(/^https?:\/\//, '')} there and type</p>
              <p className="move-code">{showCode(code.code)}</p>
              <p className="share-muted">It works once, for 10 minutes. Anyone who uses it gets your recipes, so only share it with your own devices.</p>
              <ShareButton label="Send the link instead" link={() => ({ title: 'My recipes', text: 'Open this on your other device to get your recipes there.', url })} />
            </>
          )}
        </article>
      )}
    </div>
  );
}

function Used() {
  const [alone, setAlone] = useState(false);
  return (
    <>
      <article className="index-card share-card">
        <p className="share-hand">{alone ? 'Only this device has your recipes' : 'Your other device is ready'}</p>
        {!alone && <p>Your recipes are still on this one too. You can use both.</p>}
        <a className="btn btn--primary move-wide" href={href({ kind: 'box' })}>
          Done
        </a>
      </article>
      {currentUser() && !alone && (
        <article className="index-card share-card">
          <p className="share-kicker">Giving this device away?</p>
          <RemoveFromThis />
          <p className="share-kicker">Wasn't you?</p>
          <SignOutOthers onDone={() => setAlone(true)} />
        </article>
      )}
    </>
  );
}
