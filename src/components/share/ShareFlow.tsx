import { useEffect, useState } from 'react';
import { ADMIN_NAME } from './names';
import { canReconsider, share, sharingEnabled, type Stage, type Submission } from '../../lib/share/api';
import { useAction, useSubmission } from '../../lib/share/useShare';
import { go, href } from '../../lib/route';
import { ShareTop, SharingOff } from './ShareStart';
import { PhotoStep } from './PhotoStep';
import { ReadingStep } from './ReadingStep';
import { QuestionsStep } from './QuestionsStep';
import { ReviewStep } from './ReviewStep';
import { LiveStep } from './LiveStep';
import { NotifyMe } from './NotifyMe';
import { ForMeal, PutInMeal, WhileYouWait } from './meal/MealLinks';

const STOPPABLE: Stage[] = ['new', 'reading', 'check-reading', 'thinking', 'questions', 'review', 'revising', 'approval'];
/** A recipe that never went live can be deleted outright. */
const REMOVABLE: Stage[] = [...STOPPABLE, 'declined', 'withdrawn'];

/** Nothing for the sender to do on the recipe itself, so its meal is offered. */
const SENT: Stage[] = ['reading', 'thinking', 'revising', 'approval', 'publishing', 'live'];

/** /share/<id>: whichever step the recipe is at. */
export function ShareFlow({ id }: { id: string }) {
  const [state, reload] = useSubmission(id);
  const stage = state.kind === 'ready' ? state.value.stage : undefined;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  if (!sharingEnabled) return <SharingOff />;
  if (state.kind === 'loading') return <div className="share-page" />;
  if (state.kind === 'error') {
    return (
      <div className="share-page">
        <ShareTop title="Add a recipe" back={{ kind: 'mine' }} />
        <article className="index-card share-card">
          <p>{state.error.status === 404 ? "We couldn't find that recipe. It may have been sent from another phone or browser." : state.error.message}</p>
          {state.error.status !== 404 && (
            <button className="btn btn--primary" onClick={() => void reload()}>
              Try again
            </button>
          )}{' '}
          <a className="btn" href={href({ kind: 'mine' })}>
            My recipes
          </a>
        </article>
      </div>
    );
  }

  const s = state.value;
  return (
    <div className="share-page">
      <ShareTop title={s.title} sub={subtitle(s)} back={s.meal ? { kind: 'share-meal', id: s.meal.id } : { kind: 'mine' }} />
      {s.stage !== 'new' && <Track submission={s} />}
      {s.meal && <ForMeal meal={s.meal} />}
      <Step submission={s} reload={reload} />
      {SENT.includes(s.stage) && (s.meal ? <WhileYouWait key={s.stage} submission={s} /> : !s.isChange && <PutInMeal submission={s} />)}
      {STOPPABLE.includes(s.stage) && <Withdraw submission={s} reload={reload} />}
      {REMOVABLE.includes(s.stage) && !s.isChange && !s.liveSlug && <Remove submission={s} />}
    </div>
  );
}

function Step({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  switch (s.stage) {
    case 'new':
      return <PhotoStep submission={s} reload={reload} />;
    case 'check-reading':
      return <ReadingStep submission={s} reload={reload} />;
    case 'questions':
      return <QuestionsStep submission={s} reload={reload} />;
    case 'review':
      return <ReviewStep submission={s} reload={reload} />;
    case 'live':
      return <LiveStep submission={s} reload={reload} />;
    case 'declined':
    case 'withdrawn':
      return <Stopped submission={s} reload={reload} />;
    default:
      return <Waiting submission={s} />;
  }
}

function subtitle(s: Submission): string {
  if (s.isChange) return 'A change to your recipe';
  switch (s.stage) {
    case 'new':
      return 'Adding a recipe';
    case 'check-reading':
      return 'Step 2 · Check our reading';
    case 'questions':
      return 'Step 3 · A few questions';
    case 'review':
      return 'Step 4 · Review the steps';
    default:
      return '';
  }
}

const TRACK = ['Sent', 'Check', 'Questions', 'Review', `${ADMIN_NAME}'s OK`, 'In the box'] as const;

function trackIndex(stage: Stage): number {
  switch (stage) {
    case 'new':
      return 0;
    case 'reading':
    case 'check-reading':
      return 1;
    case 'thinking':
    case 'questions':
      return 2;
    case 'review':
    case 'revising':
      return 3;
    case 'approval':
    case 'publishing':
      return 4;
    default:
      return 5;
  }
}

/** Where the recipe is, from sent to in the box. */
function Track({ submission: s }: { submission: Submission }) {
  if (s.stage === 'declined' || s.stage === 'withdrawn') return null;
  const now = trackIndex(s.stage);
  const typed = !!s.sourceText;
  return (
    <ol className="share-track" aria-label="Progress">
      {TRACK.map((label, i) => {
        const done = i < now || (s.stage === 'live' && i === now) || (typed && i === 1);
        const current = i === now && !done;
        return (
          <li key={label} className={done ? 'is-done' : current ? 'is-now' : ''} aria-current={current ? 'step' : undefined}>
            <i aria-hidden>{done ? '✓' : ''}</i>
            {i === 4 && s.ownerPreapproved && s.stage !== 'approval' ? 'Going in' : label}
          </li>
        );
      })}
    </ol>
  );
}

const WAITING: Partial<Record<Stage, { icon: string; title: string; text: (s: Submission) => string }>> = {
  reading: { icon: '🔎', title: 'Reading your card…', text: () => "We're reading the photos word for word. This usually takes a few minutes; you can close this page and come back." },
  thinking: { icon: '🧑‍🍳', title: 'Reading it as a new cook…', text: () => "We're working out what someone who has never cooked would need to know. Questions or a draft come next." },
  revising: {
    icon: '✏️',
    title: 'Making your changes…',
    text: (s) => (s.isChange ? "We're working on the change you asked for." : "We're working your notes into the steps. You'll review it again."),
  },
  approval: { icon: '📬', title: `Sent to ${ADMIN_NAME}!`, text: (s) => `${s.title} is waiting for a final look. You'll see it here when it's in the box, or if there's a question.` },
  publishing: { icon: '📦', title: 'Adding it to the box…', text: (s) => `${s.ownerPreapproved ? '' : `${ADMIN_NAME} said yes! `}It takes a few minutes to go live.` },
};

function Waiting({ submission: s }: { submission: Submission }) {
  const w = WAITING[s.stage];
  if (!w) return null;
  return (
    <article className="index-card share-card share-card--center">
      <div className="share-big-icon" aria-hidden>
        {w.icon}
      </div>
      <h2 className="share-hand">{w.title}</h2>
      <p className="share-muted">{w.text(s)}</p>
      <NotifyMe />
    </article>
  );
}

/** Turned down or stopped; the sender may ask the agent to look again at its decline. */
export function Stopped({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const last = [...s.messages].reverse().find((m) => m.kind === 'declined' || m.kind === 'withdrawn');
  return (
    <article className="index-card share-card">
      <h2 className="share-hand">{s.stage === 'withdrawn' ? 'You stopped this one' : 'Not added to the box'}</h2>
      {last?.body && <p>{last.body}</p>}
      {canReconsider(s) && <AskAgain submission={s} reload={reload} />}
      <a className="btn" href={href({ kind: 'share-recipe' })}>
        Add another recipe
      </a>
    </article>
  );
}

/** The sender thinks the agent got it wrong: one more look, with a note if they like. */
function AskAgain({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const action = useAction();
  if (!open) {
    return (
      <p>
        <button className="link-btn" onClick={() => setOpen(true)}>
          Think we got this wrong? Ask us to look again.
        </button>
      </p>
    );
  }
  return (
    <div>
      <label className="field">
        <span>Anything we should know? (optional)</span>
        <textarea className="field__input" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="It's my own version, changed a lot from the book." autoFocus />
      </label>
      <p className="share-muted">You can ask once. We'll check it again and let you know.</p>
      {action.error && <p className="share-error">{action.error}</p>}
      <div className="share-row">
        <button className="btn" onClick={() => setOpen(false)} disabled={action.busy}>
          Cancel
        </button>
        <button
          className="btn btn--primary"
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              await share.reconsider(s.id, note.trim() || undefined);
              await reload();
            })
          }
        >
          {action.busy ? 'Sending…' : 'Look at it again'}
        </button>
      </div>
    </div>
  );
}

function Withdraw({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const action = useAction();
  const stop = () => {
    const question = s.isChange ? 'Stop this change? The recipe stays as it is in the box.' : `Stop sending ${s.title}? You can start again later.`;
    if (window.confirm(question)) void action.run(async () => {
      await share.withdraw(s.id);
      await reload();
    });
  };
  return (
    <p className="share-withdraw">
      <button className="link-btn" onClick={stop} disabled={action.busy}>
        {s.isChange ? 'Stop this change' : 'Stop sending this recipe'}
      </button>
      {action.error && <span className="share-error"> {action.error}</span>}
    </p>
  );
}

function Remove({ submission: s }: { submission: Submission }) {
  const action = useAction();
  const remove = () => {
    if (window.confirm(`Delete ${s.title}? Its photos and answers go too, and this can't be undone.`)) void action.run(async () => {
      await share.remove(s.id);
      go({ kind: 'mine' }, { replace: true });
    });
  };
  return (
    <p className="share-withdraw">
      <button className="link-btn" onClick={remove} disabled={action.busy}>
        Delete this recipe
      </button>
      {action.error && <span className="share-error"> {action.error}</span>}
    </p>
  );
}
