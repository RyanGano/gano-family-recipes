import { useEffect, useRef, useState } from 'react';
import { currentUser, ensureUser, share, sharingEnabled } from '../../lib/share/api';
import { useAction, useMine } from '../../lib/share/useShare';
import { useStored, writeStored } from '../../lib/storage';
import { go, href } from '../../lib/route';

interface StartForm {
  title: string;
  from: string;
  name: string;
  story: string;
  how: 'photos' | 'text';
  text: string;
}

const FORM_KEY = 'share.start';
const blankForm = (): StartForm => ({ title: '', from: '', name: currentUser()?.name ?? '', story: '', how: 'photos', text: '' });
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const parseForm = (raw: unknown): StartForm | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  return { title: str(r.title), from: str(r.from), name: str(r.name), story: str(r.story), how: r.how === 'text' ? 'text' : 'photos', text: str(r.text) };
};

/** Screen 1 of "Share a recipe": what it's called, whose it is, who's sending it, and photos or typing. */
export function ShareStart() {
  // Kept on the phone as it's typed, so a refresh doesn't wipe it and tempt a second copy.
  const [form, setForm] = useStored<StartForm>(FORM_KEY, parseForm, blankForm());
  const { title, from, name, story, how, text } = form;
  const set = (patch: Partial<StartForm>) => setForm({ ...form, ...patch });
  const [tried, setTried] = useState(false);
  const textBox = useRef<HTMLTextAreaElement>(null);
  const action = useAction();
  const mine = useMine();
  const unfinished = mine.kind === 'ready' ? mine.value.filter((r) => r.stage === 'new') : [];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!sharingEnabled) return <SharingOff />;

  const missing = [title.trim().length < 2 && 'title', name.trim().length < 2 && 'name'].filter(Boolean) as string[];
  const ready = missing.length === 0 && (how === 'photos' || text.trim().length > 10);
  const start = (mode: 'photos' | 'text') =>
    action.run(async () => {
      await ensureUser(name);
      const { id } = await share.create({
        title: title.trim(),
        from: from.trim() || undefined,
        story: story.trim() || undefined,
        text: mode === 'text' ? text.trim() : undefined,
      });
      setForm(blankForm());
      writeStored(FORM_KEY, blankForm());
      // Replace, so "back" or a refresh can't land on the empty form and start a second copy.
      go({ kind: 'share', id }, { replace: true });
    });

  /** Points at the first box still empty, instead of a button that silently does nothing. */
  const showMissing = () => {
    setTried(true);
    document.getElementById(`share-${missing[0]}`)?.focus();
  };
  const choosePhotos = () => {
    set({ how: 'photos' });
    if (missing.length) showMissing();
    else void start('photos');
  };
  const chooseText = () => {
    set({ how: 'text' });
    window.setTimeout(() => textBox.current?.focus(), 0);
  };
  const sendText = () => {
    if (missing.length) showMissing();
    else void start('text');
  };

  return (
    <div className="share-page">
      <ShareTop title="Add a recipe" sub="Step 1 · The card" back={{ kind: 'box' }} />
      {unfinished.length > 0 && (
        <article className="index-card share-card share-card--resume">
          <p className="share-kicker">Not finished yet</p>
          {unfinished.map((r) => (
            <a key={r.id} className="btn btn--sage" href={href({ kind: 'share', id: r.id })}>
              Keep going with {r.title} ›
            </a>
          ))}
        </article>
      )}
      <article className="index-card share-card">
        <label className="field">
          <span>What's it called?</span>
          <input
            id="share-title"
            className="field__input field__input--hand"
            value={title}
            maxLength={40}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="Mom's Pot Roast"
            aria-invalid={tried && missing.includes('title')}
          />
          {tried && missing.includes('title') && <small className="share-error">Give it a name first.</small>}
        </label>
        <label className="field">
          <span>Whose recipe is it?</span>
          <input className="field__input" value={from} maxLength={60} onChange={(e) => set({ from: e.target.value })} placeholder="Grandma Ruth" />
        </label>
        <label className="field">
          <span>
            Your name <small>· shown as “Shared by”</small>
          </span>
          <input
            id="share-name"
            className="field__input"
            value={name}
            maxLength={20}
            onChange={(e) => set({ name: e.target.value })}
            autoComplete="given-name"
            aria-invalid={tried && missing.includes('name')}
          />
          {tried && missing.includes('name') && <small className="share-error">Add your name first.</small>}
        </label>
        <label className="field">
          <span>
            A line of family story <small>· optional</small>
          </span>
          <textarea className="field__input" rows={2} value={story} maxLength={500} onChange={(e) => set({ story: e.target.value })} placeholder="Every Sunday after church…" />
        </label>

        <p className="share-kicker">How do you want to give it to us?</p>
        <div className="share-choices">
          <button className="share-choice" onClick={choosePhotos} disabled={action.busy}>
            <span className="share-choice__icon" aria-hidden>
              📷
            </span>
            <b>{action.busy && how === 'photos' ? 'Starting…' : 'Take photos ›'}</b>
            <small>Of the card, front and back</small>
          </button>
          <button className={`share-choice ${how === 'text' ? 'is-on' : ''}`} onClick={chooseText} disabled={action.busy}>
            <span className="share-choice__icon" aria-hidden>
              ⌨️
            </span>
            <b>Type it in ›</b>
            <small>Or paste it</small>
          </button>
        </div>
        {how === 'text' && (
          <label className="field">
            <span>The recipe, as it's written</span>
            <textarea
              ref={textBox}
              className="field__input"
              rows={10}
              value={text}
              maxLength={8000}
              onChange={(e) => set({ text: e.target.value })}
              placeholder={'Ingredients and directions, just as they are on the card.'}
            />
          </label>
        )}
        {action.error && <p className="share-error">{action.error}</p>}
      </article>
      {how === 'text' && (
        <nav className="share-bottom">
          <button className="btn btn--primary btn--big" disabled={(!ready && !missing.length) || action.busy} onClick={sendText}>
            {action.busy ? 'Starting…' : 'Send it in ›'}
          </button>
        </nav>
      )}
    </div>
  );
}

export function SharingOff() {
  return (
    <div className="share-page">
      <ShareTop title="Add a recipe" back={{ kind: 'box' }} />
      <article className="index-card share-card">
        <p>Sending in recipes isn't turned on here yet.</p>
        <a className="btn" href={href({ kind: 'box' })}>
          Back to the recipe box
        </a>
      </article>
    </div>
  );
}

export function ShareTop({ title, sub, back }: { title: string; sub?: string; back: Parameters<typeof href>[0] }) {
  return (
    <header className="share-top">
      <a className="icon-btn icon-btn--light" href={href(back)} aria-label="Back">
        ‹
      </a>
      <div>
        <h1 className="share-top__title">{title}</h1>
        {sub && <p className="share-top__sub">{sub}</p>}
      </div>
    </header>
  );
}
