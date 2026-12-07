import { useState } from 'react';
import { share, type Submission } from '../../lib/share/api';
import { useAction } from '../../lib/share/useShare';
import { OptionList } from './OptionList';

/** "Here's what we read": the transcript, editable, with the parts we couldn't read offered as guesses. */
export function ReadingStep({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const transcript = s.transcript ?? { text: '', unclear: [] };
  const [text, setText] = useState(transcript.text);
  const action = useAction();
  // Which guess was picked for each unclear part, so the pick stays shown and can be changed or undone.
  const [picked, setPicked] = useState<Record<string, string>>({});
  const showing = (part: string) => picked[part] ?? part;
  const open = transcript.unclear.filter((u) => text.includes(showing(u.text)));
  const waiting = open.filter((u) => !picked[u.text]);

  const pick = (part: string, guess: string) => {
    const next = picked[part] === guess ? part : guess;
    setText((t) => t.replace(showing(part), next));
    setPicked((p) => {
      const rest = { ...p };
      if (next === part) delete rest[part];
      else rest[part] = next;
      return rest;
    });
  };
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
              <OptionList
                label={`We couldn't quite read: ${u.text}`}
                options={u.guesses.map((g) => ({ key: g, label: g, on: picked[u.text] === g, onPick: () => pick(u.text, g) }))}
              />
              <p className="share-muted">{picked[u.text] ? '✓ Changed in the text below. Tap it again to undo.' : 'Tap the right one, or fix it in the text below.'}</p>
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
          {waiting.length ? 'Looks right anyway ›' : "That's right ›"}
        </button>
      </nav>
    </>
  );
}
