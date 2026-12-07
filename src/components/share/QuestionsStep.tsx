import { useState } from 'react';
import { share, type Submission } from '../../lib/share/api';
import { useAction } from '../../lib/share/useShare';

const LEAVE_OUT = "I don't know. Leave it out.";

/** Questions a brand-new cook would ask, each with the agent's best guess first. */
export function QuestionsStep({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const questions = s.openQuestions;
  const message = [...s.messages].reverse().find((m) => m.kind === 'questions')?.body;
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.filter((q) => q.choices.length).map((q) => [q.id, q.choices[0]])),
  );
  const [typing, setTyping] = useState<Record<string, boolean>>({});
  const action = useAction();
  const done = questions.every((q) => answers[q.id]?.trim());

  const set = (id: string, answer: string) => setAnswers((a) => ({ ...a, [id]: answer }));
  const send = () =>
    void action.run(async () => {
      await share.answers(
        s.id,
        questions.map((q) => ({ questionId: q.id, answer: answers[q.id].trim() })),
      );
      await reload();
    });

  return (
    <>
      <article className="index-card share-card">
        {message && <p className="share-muted">{message}</p>}
        {questions.map((q) => {
          const answer = answers[q.id] ?? '';
          const custom = typing[q.id] || (answer && !q.choices.includes(answer) && answer !== LEAVE_OUT);
          return (
            <fieldset key={q.id} className="share-question">
              <legend className="share-question__text">{q.text}</legend>
              <div className="share-chips">
                {q.choices.map((c) => (
                  <button
                    key={c}
                    className={`share-chip ${answer === c ? 'is-on' : ''}`}
                    aria-pressed={answer === c}
                    onClick={() => (setTyping((t) => ({ ...t, [q.id]: false })), set(q.id, c))}
                  >
                    {c}
                  </button>
                ))}
                <button
                  className={`share-chip share-chip--dashed ${custom ? 'is-on' : ''}`}
                  aria-pressed={!!custom}
                  onClick={() => (setTyping((t) => ({ ...t, [q.id]: true })), set(q.id, ''))}
                >
                  {q.choices.length ? 'Something else…' : 'Type an answer…'}
                </button>
              </div>
              {custom && (
                <input
                  className="field__input"
                  autoFocus
                  value={answer}
                  maxLength={1000}
                  onChange={(e) => set(q.id, e.target.value)}
                  placeholder="Your answer"
                  aria-label={`Your answer to: ${q.text}`}
                />
              )}
              <button className={`link-btn share-leave-out ${answer === LEAVE_OUT ? 'is-on' : ''}`} onClick={() => (setTyping((t) => ({ ...t, [q.id]: false })), set(q.id, LEAVE_OUT))}>
                {answer === LEAVE_OUT ? '✓ ' : ''}I don't know, leave it out
              </button>
            </fieldset>
          );
        })}
        {action.error && <p className="share-error">{action.error}</p>}
      </article>
      <nav className="share-bottom">
        <button className="btn btn--primary btn--big" disabled={!done || action.busy} onClick={send}>
          Send answers ›
        </button>
      </nav>
    </>
  );
}
