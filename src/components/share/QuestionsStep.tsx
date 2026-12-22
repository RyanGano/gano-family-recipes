import { useState } from 'react';
import { share, type Question, type Submission } from '../../lib/share/api';
import { useAction } from '../../lib/share/useShare';
import { OptionList } from './OptionList';

const LEAVE_OUT = "I don't know. Leave it out.";

/** Questions a brand-new cook would ask, each with the agent's best guess first. */
export function QuestionsStep({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  return (
    <QuestionForm
      questions={s.openQuestions}
      message={[...s.messages].reverse().find((m) => m.kind === 'questions')?.body}
      onSend={async (answers) => {
        await share.answers(s.id, answers);
        await reload();
      }}
    />
  );
}

/** The questions themselves, about a recipe or a meal. */
export function QuestionForm({ questions, message, onSend }: { questions: Question[]; message?: string; onSend: (answers: { questionId: string; answer: string }[]) => Promise<void> }) {
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.filter((q) => q.choices.length).map((q) => [q.id, q.choices[0]])),
  );
  const [typing, setTyping] = useState<Record<string, boolean>>({});
  const action = useAction();
  const done = questions.every((q) => answers[q.id]?.trim());

  const set = (id: string, answer: string) => setAnswers((a) => ({ ...a, [id]: answer }));
  const send = () =>
    void action.run(() => onSend(questions.map((q) => ({ questionId: q.id, answer: answers[q.id].trim() }))));

  const pick = (id: string, answer: string, typingNow = false) => {
    setTyping((t) => ({ ...t, [id]: typingNow }));
    set(id, answer);
  };

  return (
    <>
      <article className="index-card share-card">
        {message && <p className="share-muted">{message}</p>}
        {questions.some((q) => q.choices.length) && (
          <p className="share-hint">We've ticked our best guess for each one. If it's right, leave it. Tap another answer to change it.</p>
        )}
        {questions.map((q) => {
          const answer = answers[q.id] ?? '';
          const custom = !!typing[q.id] || (!!answer && !q.choices.includes(answer) && answer !== LEAVE_OUT);
          return (
            <fieldset key={q.id} className="share-question">
              <legend className="share-question__text">{q.text}</legend>
              <OptionList
                label={q.text}
                options={[
                  ...q.choices.map((c, i) => ({
                    key: `c${i}`,
                    label: c,
                    note: i === 0 ? 'Our best guess' : undefined,
                    on: !custom && answer === c,
                    onPick: () => pick(q.id, c),
                  })),
                  {
                    key: 'custom',
                    label: q.choices.length ? 'Something else…' : 'Type an answer…',
                    on: custom,
                    onPick: () => !custom && pick(q.id, '', true),
                  },
                  { key: 'leave', label: "I don't know, leave it out", on: answer === LEAVE_OUT, onPick: () => pick(q.id, LEAVE_OUT) },
                ]}
              />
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
