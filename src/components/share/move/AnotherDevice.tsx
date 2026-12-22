import { useEffect, useState } from 'react';
import { href } from '../../../lib/route';
import { devices, hasSomethingToMove } from '../../../lib/share/devices';
import { useAction } from '../../../lib/share/useShare';

/** On Settings: put these recipes on another device, bring them from one, or sign devices out. */
export function AnotherDevice() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let live = true;
    devices
      .count()
      .then((n) => live && setCount(n))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  const movable = hasSomethingToMove();
  return (
    <>
      <div>
        <b>Use another device</b>
        <p className="share-muted move-about">
          {movable ? 'Put your recipes and favorites on a new phone, tablet or computer.' : 'Have recipes or favorites on another phone or computer? Bring them here.'}
        </p>
      </div>
      <div className="move-buttons">
        {movable && (
          <a className="btn btn--primary" href={href({ kind: 'move-show' })}>
            Show a code
          </a>
        )}
        <a className={`btn ${movable ? '' : 'btn--primary'}`} href={href({ kind: 'move' })}>
          I have a code
        </a>
      </div>
      {count > 1 && (
        <details className="move-more">
          <summary>Your recipes are on {count} devices</summary>
          <SignOutOthers onDone={() => setCount(1)} />
          <RemoveFromThis />
        </details>
      )}
    </>
  );
}

/** For a lost phone, or a code someone else used. */
export function SignOutOthers({ onDone }: { onDone: () => void }) {
  return (
    <Confirmed
      label="Sign out my other devices"
      ask="Only this device will have your recipes. Nothing you sent in is deleted."
      yes="Sign them out"
      act={async () => {
        await devices.signOutOthers();
        onDone();
      }}
    />
  );
}

/** For giving this phone away. Everything the site keeps here goes, so the page starts over. */
export function RemoveFromThis() {
  return (
    <Confirmed
      label="Remove my recipes from this device"
      ask="This takes your recipes, favorites and settings off this device. They stay on your other one."
      yes="Remove them"
      act={async () => {
        await devices.signOutThis();
        window.location.assign('/');
      }}
    />
  );
}

/** A button that asks once, in place, before it acts. */
function Confirmed({ label, ask, yes, act }: { label: string; ask: string; yes: string; act: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction();
  if (!asking) {
    return (
      <button className="btn move-wide" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div role="group" aria-label={label}>
      <p>{ask}</p>
      <div className="move-buttons">
        <button className="btn btn--primary" disabled={busy} onClick={() => void run(act).then((ok) => ok && setAsking(false))}>
          {yes}
        </button>
        <button className="btn" disabled={busy} onClick={() => setAsking(false)}>
          Cancel
        </button>
      </div>
      {error && (
        <p className="share-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
