import { useEffect, useState, type FormEvent } from 'react';
import { go, href } from '../../../lib/route';
import { ApiError, currentUser, sharingEnabled } from '../../../lib/share/api';
import { devices, showCode, type CodePreview } from '../../../lib/share/devices';
import { isInstalled, isIos } from '../../../lib/share/push';
import { useAction, type Remote } from '../../../lib/share/useShare';
import { ADMIN_NAME } from '../names';
import { ShareTop, SharingOff } from '../ShareStart';

/** /move on the new device: type the code, or with one in the address, see whose it is and add it. */
export function MoveHere({ code }: { code?: string }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  if (!sharingEnabled) return <SharingOff />;
  return code ? <Confirm code={code} /> : <TypeCode />;
}

function TypeCode() {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = text.replace(/[^a-z0-9]/gi, '').toLowerCase();
    if (code.length !== 8) setError('The code is 8 letters and numbers, like K7MP-4XQD.');
    else go({ kind: 'move', code });
  };
  return (
    <form className="share-page" onSubmit={submit}>
      <ShareTop title="Bring your recipes here" back={{ kind: 'settings' }} />
      <article className="index-card share-card">
        <p>On the device that has your recipes, open Settings and tap “Show a code”.</p>
        <label className="field">
          <span>Type the code</span>
          <input
            className="field__input move-code"
            value={text}
            maxLength={12}
            onChange={(e) => (setText(e.target.value.toUpperCase()), setError(''))}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={!!error}
          />
        </label>
        {error && (
          <p className="share-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn--primary btn--big move-wide">Next</button>
      </article>
      <article className="index-card share-card">
        <b>Don't have the old device?</b>
        <p className="share-muted move-about">Ask {ADMIN_NAME} for a code. {ADMIN_NAME} can make one for the recipes you sent in.</p>
      </article>
    </form>
  );
}

function Confirm({ code }: { code: string }) {
  const [found, setFound] = useState<Remote<CodePreview>>({ kind: 'loading' });
  const [added, setAdded] = useState(false);
  const { busy, error, run } = useAction();
  useEffect(() => {
    let live = true;
    devices
      .peek(code)
      .then((value) => live && setFound({ kind: 'ready', value }))
      .catch((e: unknown) => live && setFound({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'error', String(e)) }));
    return () => {
      live = false;
    };
  }, [code]);

  if (found.kind !== 'ready') {
    return (
      <div className="share-page">
        <ShareTop title="Bring your recipes here" back={{ kind: 'move' }} />
        <article className="index-card share-card">
          {found.kind === 'loading' ? (
            <p className="share-muted">Looking up the code…</p>
          ) : (
            <>
              <p className="share-error" role="alert">
                {found.error.message}
              </p>
              <a className="btn" href={href({ kind: 'move' })}>
                Type a code
              </a>
            </>
          )}
        </article>
      </div>
    );
  }

  const { name, theirs, here, data } = found.value;
  const logs = Object.keys(data.routines).length;
  if (added) {
    return (
      <div className="share-page">
        <ShareTop title="All set" back={{ kind: 'box' }} />
        <article className="index-card share-card">
          <p className="share-hand">{name ? 'Your recipes are here' : 'Your favorites are here'}</p>
          <p>They're still on your other device too. You can use both.</p>
          {logs > 0 && <p className="share-muted">Daily reminders still go to your other device. Open the recipe here to set one on this device.</p>}
          {currentUser() && (
            <a className="btn btn--primary move-wide" href={href({ kind: 'mine' })}>
              See my recipes
            </a>
          )}
          <a className={`btn move-wide ${currentUser() ? '' : 'btn--primary'}`} href={href({ kind: 'box' })}>
            Open the recipe box
          </a>
        </article>
      </div>
    );
  }

  const add = () =>
    run(async () => {
      await devices.claim(code);
      setAdded(true);
    });
  return (
    <div className="share-page">
      <ShareTop title="Is this you?" back={{ kind: 'move' }} />
      <article className="index-card share-card">
        <p className="share-hand">{name ? `${name}'s recipes` : 'From your other device'}</p>
        <dl className="move-list">
          {theirs && <Row what="Recipes sent in" n={theirs.recipes} />}
          {theirs && theirs.meals > 0 && <Row what="Meals sent in" n={theirs.meals} />}
          {data.favorites.length > 0 && <Row what="Favorites" n={data.favorites.length} />}
          {logs > 0 && <Row what="Starter logs" n={logs} />}
        </dl>
        {here && <p>This device already has {counted(here)} you sent in. We'll put the two lists together, under the name {name}. This can't be undone.</p>}
      </article>
      {isIos() && !isInstalled() && (
        <article className="index-card share-card">
          <p>
            Do you open the recipe box from your Home Screen? Go there instead, tap Settings, then “I have a code”, and type <b>{showCode(code)}</b>. The Home Screen
            app and Safari don't share recipes.
          </p>
        </article>
      )}
      {error && (
        <p className="share-error" role="alert">
          {error}
        </p>
      )}
      <div className="share-actions">
        <button className="btn btn--primary btn--big" disabled={busy} onClick={() => void add()}>
          {busy ? 'Adding…' : 'Add them to this device'}
        </button>
        <a className="btn" href={href({ kind: 'box' })}>
          Not me
        </a>
      </div>
    </div>
  );
}

function Row({ what, n }: { what: string; n: number }) {
  return (
    <div>
      <dt>{what}</dt>
      <dd>{n}</dd>
    </div>
  );
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const counted = ({ recipes, meals }: { recipes: number; meals: number }) =>
  [recipes > 0 && plural(recipes, 'recipe'), meals > 0 && plural(meals, 'meal')].filter(Boolean).join(' and ');
