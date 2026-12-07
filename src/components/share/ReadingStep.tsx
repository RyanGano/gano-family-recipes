import { useState } from 'react';
import { share, type Submission } from '../../lib/share/api';
import { useAction } from '../../lib/share/useShare';

/** "Here's what we read": the transcript, editable, with the parts we couldn't read offered as guesses. */
export function ReadingStep({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const transcript = s.transcript ?? { text: '', unclear: [] };
  const [text, setText] = useState(transcript.text);
  const action = useAction();
  const open = transcript.unclear.filter((u) => text.includes(u.text));

  const pick = (part: string, guess: string) => setText((t) => t.replace(part, guess));
  const confirm = () =>
    void action.run(async () => {
      await share.reading(s.id, text);
      await reload();
    });

  return (
    <>
      {open.length > 0 && (
        <article className="index-card share-card">
          {open.map((u) => (
            <div key={u.text} className="share-question share-question--unclear">
              <p className="share-question__text">
                We couldn't quite read this: <mark>{u.text}</mark>
              </p>
              <div className="share-chips">
                {u.guesses.map((g) => (
                  <button key={g} className="share-chip" onClick={() => pick(u.text, g)}>
                    {g}
                  </button>
                ))}
                <span className="share-muted">or fix it in the text below</span>
              </div>
            </div>
          ))}
        </article>
      )}
      <article className="index-card share-card">
        <p className="share-kicker">Here's what we read</p>
        <textarea
          className="share-transcript"
          value={text}
          rows={Math.min(24, Math.max(8, text.split('\n').length + 1))}
          onChange={(e) => setText(e.target.value)}
          aria-label="What we read from the card. Fix anything we got wrong."
        />
        <p className="share-muted">Tap any line to fix it. Leave in notes from the margins: they help.</p>
        {action.error && <p className="share-error">{action.error}</p>}
      </article>
      <nav className="share-bottom">
        <button className="btn btn--primary btn--big" disabled={!text.trim() || action.busy} onClick={confirm}>
          {open.length ? 'Looks right anyway ›' : "That's right ›"}
        </button>
      </nav>
    </>
  );
}
