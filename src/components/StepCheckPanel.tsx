import { useEffect, useRef } from 'react';
import type { Advice, CheckOption, StepCheck } from '../api/types';
import { adviceFor } from '../lib/routine';
import { GlossaryText } from './GlossaryText';

const TONE: Record<Advice['tone'], { icon: string; label: string }> = {
  good: { icon: '✅', label: 'Looking good' },
  okay: { icon: '👍', label: 'This is normal' },
  fix: { icon: '🔧', label: 'Easy to fix' },
  stop: { icon: '🛑', label: 'Stop here' },
};

/** "What do you see?": tap an answer, and the others fold away to show what it means and what to do. */
export function StepCheckPanel({
  check,
  chosen,
  day,
  onChoose,
  onStartOver,
}: {
  check: StepCheck;
  chosen: CheckOption | undefined;
  day: number | undefined;
  onChoose: (option: CheckOption | undefined) => void;
  onStartOver?: () => void;
}) {
  const advice = chosen && adviceFor(chosen, day);
  // Bring the answer up to the top, so what to do isn't left below the fold. Not for one already picked on arrival.
  const options = useRef<HTMLDivElement>(null);
  const shown = useRef(chosen?.id);
  useEffect(() => {
    if (chosen && chosen.id !== shown.current) options.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    shown.current = chosen?.id;
  }, [chosen?.id]);
  return (
    <div className="step-check">
      <p className="step-check__question">{check.question}</p>
      <div ref={options} className="step-check__options" role="group" aria-label={check.question}>
        {(chosen ? [chosen] : check.options).map((o) => (
          <button key={o.id} className={`step-check__option ${o === chosen ? 'is-on' : ''}`} aria-pressed={o === chosen} onClick={() => onChoose(o === chosen ? undefined : o)}>
            {o.emoji && (
              <span className="step-check__emoji" aria-hidden>
                {o.emoji}
              </span>
            )}
            <span>{o.label}</span>
          </button>
        ))}
      </div>
      <div role="status">
        {chosen && advice && (
          <div className={`advice advice--${advice.tone}`}>
            <p className="advice__label">
              <span aria-hidden>{TONE[advice.tone].icon}</span> {TONE[advice.tone].label}
            </p>
            <p className="advice__title">{advice.title}</p>
            <p>
              <GlossaryText key={`${chosen.id}:${day}`} text={advice.text} />
            </p>
            {advice.todo && (
              <>
                <p className="advice__next">What to do next</p>
                <ol>
                  {advice.todo.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
              </>
            )}
          </div>
        )}
      </div>
      {advice?.tone === 'stop' && onStartOver && (
        <button className="btn btn--primary btn--big" onClick={onStartOver}>
          Start over from day 1
        </button>
      )}
      {chosen && (
        <button className="btn btn--ghost" onClick={() => onChoose(undefined)}>
          Change my answer
        </button>
      )}
    </div>
  );
}
