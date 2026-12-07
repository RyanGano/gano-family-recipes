import { useEffect, useState } from 'react';
import { currentUser, ensureUser, share, sharingEnabled } from '../../lib/share/api';
import { useAction } from '../../lib/share/useShare';
import { go, href } from '../../lib/route';

/** Screen 1 of "Share a recipe": what it's called, whose it is, who's sending it, and photos or typing. */
export function ShareStart() {
  const [title, setTitle] = useState('');
  const [from, setFrom] = useState('');
  const [name, setName] = useState(() => currentUser()?.name ?? '');
  const [story, setStory] = useState('');
  const [how, setHow] = useState<'photos' | 'text'>('photos');
  const [text, setText] = useState('');
  const action = useAction();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!sharingEnabled) return <SharingOff />;

  const ready = title.trim().length >= 2 && name.trim().length >= 2 && (how === 'photos' || text.trim().length > 10);
  const start = () =>
    action.run(async () => {
      await ensureUser(name);
      const { id } = await share.create({
        title: title.trim(),
        from: from.trim() || undefined,
        story: story.trim() || undefined,
        text: how === 'text' ? text.trim() : undefined,
      });
      go({ kind: 'share', id });
    });

  return (
    <div className="share-page">
      <ShareTop title="Add a recipe" sub="Step 1 · The card" back={{ kind: 'box' }} />
      <article className="index-card share-card">
        <label className="field">
          <span>What's it called?</span>
          <input className="field__input field__input--hand" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} placeholder="Mom's Pot Roast" />
        </label>
        <label className="field">
          <span>Whose recipe is it?</span>
          <input className="field__input" value={from} maxLength={60} onChange={(e) => setFrom(e.target.value)} placeholder="Grandma Ruth" />
        </label>
        <label className="field">
          <span>
            Your name <small>· shown as “Shared by”</small>
          </span>
          <input className="field__input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
        </label>
        <label className="field">
          <span>
            A line of family story <small>· optional</small>
          </span>
          <textarea className="field__input" rows={2} value={story} maxLength={500} onChange={(e) => setStory(e.target.value)} placeholder="Every Sunday after church…" />
        </label>

        <p className="share-kicker">How do you want to give it to us?</p>
        <div className="share-choices" role="radiogroup" aria-label="How to send the recipe">
          <button role="radio" aria-checked={how === 'photos'} className={`share-choice ${how === 'photos' ? 'is-on' : ''}`} onClick={() => setHow('photos')}>
            <span className="share-choice__icon" aria-hidden>
              📷
            </span>
            <b>Take photos</b>
            <small>Of the card, front and back</small>
          </button>
          <button role="radio" aria-checked={how === 'text'} className={`share-choice ${how === 'text' ? 'is-on' : ''}`} onClick={() => setHow('text')}>
            <span className="share-choice__icon" aria-hidden>
              ⌨️
            </span>
            <b>Type it in</b>
            <small>Or paste it</small>
          </button>
        </div>
        {how === 'text' && (
          <label className="field">
            <span>The recipe, as it's written</span>
            <textarea className="field__input" rows={10} value={text} maxLength={8000} onChange={(e) => setText(e.target.value)} placeholder={'Ingredients and directions, just as they are on the card.'} />
          </label>
        )}
        {action.error && <p className="share-error">{action.error}</p>}
      </article>
      <nav className="share-bottom">
        <button className="btn btn--primary btn--big" disabled={!ready || action.busy} onClick={() => void start()}>
          {action.busy ? 'Starting…' : how === 'photos' ? 'Next: photos ›' : 'Send it in ›'}
        </button>
      </nav>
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
