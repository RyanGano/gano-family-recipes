import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Category, Recipe } from '../../../api/types';
import { useLiveRecipes } from '../../../api';
import { validateRecipe } from '../../../lib/validate';
import { href } from '../../../lib/route';
import type { RecipeHost } from '../../../lib/recipeHost';
import { ApiError, canRecall, photoAddress, previewRecipe, type AdminApi, type Message, type Submission } from '../../../lib/share/api';
import { useAction, type Remote } from '../../../lib/share/useShare';
import { DraftRecipeCard } from '../../RecipeCard';
import { BoxCard } from '../../BoxCard';
import { ShareTop } from '../ShareStart';
import { STAGE_BADGE } from '../MyRecipes';
import { AdminGate } from './AdminGate';
import { WAITING_ON } from './AdminInbox';
import { PreapproveToggle } from './Preapprove';
import { reviewVersion } from '../../../lib/share/version';
import { reachOf } from '../../../lib/share/reach';
import { AlsoChanges } from '../AlsoChanges';
import { WhatChanged } from './WhatChanged';

export const CATEGORIES: Category[] = ['Breakfast', 'Breads', 'Mains', 'Sides', 'Soups', 'Salads', 'Desserts', 'Cookies', 'Drinks', 'Snacks', 'Holiday'];

/** /admin/<id>: the review desk for one recipe sent in. */
export function AdminReview({ id }: { id: string }) {
  return (
    <AdminGate title="Review" back={{ kind: 'admin' }}>
      {(api) => <Desk api={api} id={id} />}
    </AdminGate>
  );
}

/** One recipe for the admin, reloaded after every move. */
export function useAdminSubmission(api: AdminApi, id: string): [Remote<Submission>, () => Promise<void>] {
  const [state, setState] = useState<Remote<Submission>>({ kind: 'loading' });
  const load = useCallback(async () => {
    try {
      setState({ kind: 'ready', value: await api.get(id) });
    } catch (e) {
      setState({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'error', String(e)) });
    }
  }, [api, id]);
  useEffect(() => {
    void load();
  }, [load]);
  return [state, load];
}

/** The checks the admin sees: the same rules the tests and the publish step run, plus a title clash. */
export function reviewChecks(recipe: Recipe, s: Submission, live: Recipe[]): { ok: boolean; text: string }[] {
  const box = live.filter((r) => r.slug !== s.liveSlug);
  const problems = validateRecipe(recipe, box);
  const before = s.liveSlug ? live.find((r) => r.slug === s.liveSlug) : undefined;
  const reach = before ? reachOf(before, recipe, live) : [];
  const version = s.draft && !s.isChange ? reviewVersion(s.draft, live) : undefined;
  const first = version && live.find((r) => r.slug === s.draft?.basedOn)?.title;
  const sameTitle = box.find((r) => r.title.trim().toLowerCase() === recipe.title.trim().toLowerCase());
  return [
    problems.length ? { ok: false, text: `Recipe checks: ${problems.join(' ')}` } : { ok: true, text: 'Recipe checks pass (ingredients used, timers valid)' },
    sameTitle ? { ok: false, text: `The box already has "${sameTitle.title}".` } : { ok: true, text: 'Not a duplicate of a recipe in the box' },
    ...reach.map((r) =>
      r.problems.length
        ? { ok: false, text: `Doesn't fit ${r.recipe.title}, which is based on this. The changes above say why.` }
        : { ok: true, text: `Fits ${r.recipe.title}, which is based on this` },
    ),
    ...(version
      ? [
          version.problem
            ? { ok: false, text: `Doesn't fit ${first} as it is now, so it can't go in. Send it back to be written again. ${version.problem}` }
            : { ok: true, text: `Based on ${first}. ${version.updated ? `That recipe changed since this was written, and those updates will show here too.` : 'It gets later updates to that recipe.'}` },
        ]
      : []),
    s.flags.length ? { ok: false, text: `Food safety: ${s.flags.join(' ')}` } : { ok: true, text: 'Food safety: no concerns flagged' },
  ];
}

export function Desk({ api, id }: { api: AdminApi; id: string }) {
  const [state, reload] = useAdminSubmission(api, id);
  const box = useLiveRecipes();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  if (state.kind === 'loading' || (state.kind === 'ready' && !box))
    return (
      <div className="share-page">
        <p className="share-muted admin-loading">Opening it…</p>
      </div>
    );
  if (state.kind === 'error')
    return (
      <div className="share-page">
        <ShareTop title="Review" back={{ kind: 'admin' }} />
        <article className="index-card share-card">
          <p className="share-error">{state.error.status === 404 ? 'There is no recipe with that id.' : state.error.message}</p>
        </article>
      </div>
    );
  return <DeskView key={state.value.updatedAt} api={api} s={state.value} box={box!} reload={reload} />;
}

function DeskView({ api, s, box, reload }: { api: AdminApi; s: Submission; box: Recipe[]; reload: () => Promise<void> }) {
  const [cardPhotos, setCardPhotos] = useState(s.cardPhotosOnRecipe);
  const [dishPhoto, setDishPhoto] = useState(s.dishPhotoOnRecipe);
  const live = s.isChange && s.liveSlug ? box.find((r) => r.slug === s.liveSlug) : undefined;
  const version = useMemo(() => (s.draft && !s.isChange ? reviewVersion(s.draft, box) : undefined), [s, box]);
  const [view, setView] = useState<'changes' | 'card' | 'box'>(live || version ? 'changes' : 'card');
  const recipe = useMemo(() => previewRecipe(s, { cardPhotos, dishPhoto }), [s, cardPhotos, dishPhoto]);
  const host = useMemo<RecipeHost>(
    () => ({
      key: `admin:${s.id}`,
      draft: true,
      card: { kind: 'admin-item', id: s.id },
      cook: (n) => ({ kind: 'admin-cook', id: s.id, step: n }),
      back: { label: '‹ Inbox', to: { kind: 'admin' } },
    }),
    [s.id],
  );
  const ready = s.stage === 'approval';
  /** Adapted from a book or website: its card photos are of someone else's page, so they stay off (they can only be turned off). */
  const copiedFrom = s.draft?.source;
  const photoAction = useAction();
  const savePhotos = (next: { cardPhotos: boolean; dishPhoto: boolean }) => {
    setCardPhotos(next.cardPhotos);
    setDishPhoto(next.dishPhoto);
    void photoAction.run(() => api.edit(s.id, next));
  };

  return (
    <div className="admin-desk">
      <header className="admin-desk__top">
        <a className="icon-btn icon-btn--light" href={href({ kind: 'admin' })} aria-label="Back to the inbox">
          ‹
        </a>
        <div>
          <h1 className="share-top__title">{s.draft?.title ?? s.title}</h1>
          <p className="share-top__sub">
            {s.isChange ? 'A change, asked by ' : 'Shared by '}
            {s.ownerName}
            {s.from ? ` · from ${s.from}` : ''}
            {s.meal && (
              <>
                {' · for '}
                <a href={href({ kind: 'admin-meal', id: s.meal.id })}>{s.meal.title}</a>
              </>
            )}
          </p>
        </div>
        <span className={`share-badge share-badge--${ready ? 'need' : STAGE_BADGE[s.stage].tone}`}>{ready ? 'Ready for you' : WAITING_ON[s.stage](s.ownerName)}</span>
      </header>

      <div className="admin-desk__cols">
        <section className="admin-col admin-col--source" aria-label="What was sent in">
          <SourceTabs s={s} />
          {s.photos.length > 0 && (
            <div className="admin-photo-choices">
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={cardPhotos}
                  disabled={!ready || photoAction.busy || (!!copiedFrom && !cardPhotos)}
                  onChange={(e) => savePhotos({ cardPhotos: e.target.checked, dishPhoto })}
                />
                <span>{copiedFrom ? `No card photos: it's adapted from ${copiedFrom}` : 'Put the card photos on the recipe too'}</span>
              </label>
              {s.photos.some((p) => p.role === 'dish') && (
                <label className="check-row">
                  <input type="checkbox" checked={dishPhoto} disabled={!ready || photoAction.busy} onChange={(e) => savePhotos({ cardPhotos, dishPhoto: e.target.checked })} />
                  <span>Use {s.ownerName}'s dish photo</span>
                </label>
              )}
              {photoAction.error && <p className="share-error">{photoAction.error}</p>}
            </div>
          )}
        </section>

        <section className="admin-col admin-col--draft" aria-label="The draft">
          {recipe ? (
            <>
              <div className="admin-views" role="group" aria-label="Show the draft as">
                <a className="btn btn--small" href={href({ kind: 'admin-cook', id: s.id, step: 0 })}>
                  ▶ Cook mode
                </a>
                {(live || version) && (
                  <button className={`btn btn--small ${view === 'changes' ? 'is-on' : ''}`} aria-pressed={view === 'changes'} onClick={() => setView('changes')}>
                    {version ? "What's different" : 'What changed'}
                  </button>
                )}
                <button className={`btn btn--small ${view === 'card' ? 'is-on' : ''}`} aria-pressed={view === 'card'} onClick={() => setView('card')}>
                  Recipe card
                </button>
                <button className={`btn btn--small ${view === 'box' ? 'is-on' : ''}`} aria-pressed={view === 'box'} onClick={() => setView('box')}>
                  Box card
                </button>
              </div>
              {view === 'changes' && live && s.draft ? (
                <>
                  <WhatChanged before={live} after={s.draft} />
                  <AlsoChanges reaches={reachOf(live, s.draft, box)} first={live.title} details />
                </>
              ) : view === 'changes' && version && s.draft ? (
                <WhatChanged before={version.base} after={s.draft} title={`What's different from ${version.base.title}`} versionOf={version.base.title} />
              ) : view === 'card' ? (
                <div className="admin-draft-card">
                  <DraftRecipeCard recipe={recipe} host={host} />
                </div>
              ) : (
                <ul className="card-stack admin-box-card">
                  <BoxCard recipe={recipe} />
                </ul>
              )}
            </>
          ) : (
            <article className="index-card share-card">
              <p className="share-muted">No draft yet. {WAITING_ON[s.stage](s.ownerName)}.</p>
            </article>
          )}
        </section>

        <section className="admin-col admin-col--side" aria-label="Checks and actions">
          {recipe && (
            <Panel title="Checks">
              <ul className="admin-checks">
                {reviewChecks(recipe, s, box).map((c) => (
                  <li key={c.text} className={c.ok ? 'is-ok' : 'is-bad'}>
                    {c.ok ? '✓' : '⚠'} {c.text}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <OwnerNote s={s} />
          <PrivateNotes s={s} />
          {recipe && s.draft && <CardDetails api={api} s={s} box={box} draft={s.draft} editable={ready} reload={reload} />}
          <Actions api={api} s={s} reload={reload} />
          {s.ownerId && <Preapprove api={api} ownerId={s.ownerId} s={s} />}
        </section>
      </div>
    </div>
  );
}

/** Lets this sender's next recipes, changes and photos in without a review. This one still needs its button. */
export function Preapprove({ api, ownerId, s }: { api: AdminApi; ownerId: string; s: Pick<Submission, 'ownerName' | 'ownerPreapproved'> }) {
  const [on, setOn] = useState(!!s.ownerPreapproved);
  const action = useAction();
  const change = (next: boolean) =>
    action.run(async () => {
      await api.setPreapproved(ownerId, next);
      setOn(next);
    });
  return (
    <article className="index-card share-card admin-panel">
      <PreapproveToggle name={s.ownerName} on={on} onChange={async (next) => void (await change(next))} />
      {action.error && <p className="share-error">{action.error}</p>}
    </article>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="index-card share-card admin-panel">
      <h2 className="admin-panel__head">{title}</h2>
      {children}
    </article>
  );
}

const QA_KINDS = new Set(['questions', 'answers']);
const CHANGE_KINDS = new Set(['review-notes', 'sent-back', 'recalled', 'change', 'draft', 'sent-for-approval', 'declined', 'change-declined', 'approved', 'published', 'publish-failed', 'live', 'changed', 'withdrawn', 'change-withdrawn', 'reconsider']);

function SourceTabs({ s }: { s: Submission }) {
  const tabs = [
    ...(s.photos.length ? (['Photos'] as const) : []),
    'What we read' as const,
    'Q&A' as const,
    'History' as const,
  ];
  const [tab, setTab] = useState<(typeof tabs)[number]>(tabs[0]);
  const reading = s.transcript?.text ?? s.sourceText ?? '';
  const note = s.messages.find((m) => m.kind === 'sent')?.body;
  return (
    <article className="index-card share-card admin-panel admin-source">
      <div className="admin-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`admin-tab ${tab === t ? 'is-on' : ''}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'Photos' && (
        <div className="admin-photos">
          {s.photos.map((p, i) => (
            <figure key={p.id}>
              <a href={photoAddress(p.url)} target="_blank" rel="noreferrer">
                <img src={photoAddress(p.url)} alt={p.role === 'dish' ? 'The finished dish' : `The recipe card, page ${i + 1}`} loading="lazy" />
              </a>
              <figcaption>{p.role === 'dish' ? 'The finished dish' : `Card, page ${s.photos.filter((x) => x.role === 'card').indexOf(p) + 1}`}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {tab === 'What we read' && (
        <>
          {s.story && <p className="admin-story">“{s.story}”</p>}
          {note && (
            <p className="admin-story">
              <b>Their note:</b> {note}
            </p>
          )}
          {reading ? <pre className="admin-transcript">{reading}</pre> : <p className="share-muted">Not read yet.</p>}
        </>
      )}
      {tab === 'Q&A' && <MessageList messages={s.messages.filter((m) => QA_KINDS.has(m.kind))} empty="No questions were asked." />}
      {tab === 'History' && <MessageList messages={s.messages.filter((m) => CHANGE_KINDS.has(m.kind))} empty="Nothing yet." />}
    </article>
  );
}

const WHO = { user: 'Them', agent: 'Agent', admin: 'You' } as const;

export function MessageList({ messages, empty }: { messages: Message[]; empty: string }) {
  if (!messages.length) return <p className="share-muted">{empty}</p>;
  return (
    <ol className="admin-messages">
      {messages.map((m) => (
        <li key={m.id} className={`admin-msg admin-msg--${m.author}`}>
          <span className="admin-msg__who">
            {WHO[m.author]} · {m.kind.replace(/-/g, ' ')}
            {m.private && ' · private'} · {new Date(m.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </span>
          {m.body && <p>{m.body}</p>}
          {m.questions?.map((q) => (
            <p key={q.id}>❓ {q.text}</p>
          ))}
          {m.answers?.map((a) => (
            <p key={a.questionId}>
              <b>{a.question}</b> {a.answer}
            </p>
          ))}
          {m.notes?.map((n) => (
            <p key={`${n.step}:${n.note}`}>
              ✎ <b>{n.step || 'Whole recipe'}:</b> {n.note}
            </p>
          ))}
          {m.filled?.filter((f) => !f.ok).map((f) => (
            <p key={f.index}>✗ Filled-in answer {f.index + 1} is wrong{f.note ? `: ${f.note}` : ''}</p>
          ))}
          {m.url && (
            <a href={m.url} target="_blank" rel="noreferrer">
              Open the run
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}

/** What the owner wrote for the admin when they sent this draft in, while it waits on the admin. */
export function OwnerNote({ s }: { s: Submission }) {
  if (s.stage !== 'approval') return null;
  const sent = [...s.messages].reverse().find((m) => m.kind === 'sent-for-approval');
  if (!sent?.body) return null;
  return (
    <Panel title={`Note from ${s.ownerName}`}>
      <p className="admin-notes">{sent.body}</p>
    </Panel>
  );
}

function PrivateNotes({ s }: { s: Submission }) {
  const notes = s.messages.filter((m) => m.author === 'agent' && m.kind === 'notes');
  const latest = notes[notes.length - 1];
  if (!latest && !s.filled.length) return null;
  return (
    <Panel title="Agent's private notes">
      {latest && <p className="admin-notes">{latest.body}</p>}
      {s.filled.length > 0 && (
        <>
          <p className="share-muted">Filled in from general cooking knowledge:</p>
          <ul className="admin-filled">
            {s.filled.map((f) => (
              <li key={`${f.where}:${f.text}`}>
                {f.text} <span className="share-muted">({f.where})</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function CardDetails({ api, s, box, draft, editable, reload }: { api: AdminApi; s: Submission; box: Recipe[]; draft: Recipe; editable: boolean; reload: () => Promise<void> }) {
  const [card, setCard] = useState({
    title: draft.title,
    slug: draft.slug,
    category: draft.category,
    from: draft.from ?? '',
    amount: String(draft.yield.amount),
    unit: draft.yield.unit,
  });
  const action = useAction();
  const amount = Number(card.amount);
  const edited: Recipe = {
    ...draft,
    title: card.title.trim(),
    slug: s.liveSlug ?? card.slug.trim(),
    category: card.category,
    from: card.from.trim() || undefined,
    yield: { ...draft.yield, amount: Number.isFinite(amount) && amount > 0 ? amount : draft.yield.amount, unit: card.unit.trim() || draft.yield.unit },
  };
  const changed = JSON.stringify(edited) !== JSON.stringify(draft);
  const problems = changed ? validateRecipe(edited, box.filter((r) => r.slug !== s.liveSlug)) : [];
  const field = (key: keyof typeof card, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="admin-field">
      <span>{label}</span>
      <input className="field__input" value={card[key]} disabled={!editable || action.busy} onChange={(e) => setCard({ ...card, [key]: e.target.value })} {...extra} />
    </label>
  );
  return (
    <Panel title="On the card">
      {field('title', 'Title')}
      {field('slug', 'Slug', { disabled: !editable || action.busy || !!s.liveSlug, title: s.liveSlug ? 'A change keeps the live address' : undefined })}
      <label className="admin-field">
        <span>Category</span>
        <select className="field__input" value={card.category} disabled={!editable || action.busy} onChange={(e) => setCard({ ...card, category: e.target.value as Category })}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {field('from', 'From')}
      <div className="admin-field admin-field--yield">
        <span>Yield</span>
        <input className="field__input" inputMode="decimal" aria-label="Yield amount" value={card.amount} disabled={!editable || action.busy} onChange={(e) => setCard({ ...card, amount: e.target.value })} />
        <input className="field__input" aria-label="Yield unit" value={card.unit} disabled={!editable || action.busy} onChange={(e) => setCard({ ...card, unit: e.target.value })} />
      </div>
      {problems.length > 0 && <p className="share-error">{problems.join(' ')}</p>}
      {action.error && <p className="share-error">{action.error}</p>}
      {editable && changed && (
        <button className="btn btn--sage" disabled={action.busy || problems.length > 0} onClick={() => void action.run(() => api.edit(s.id, { recipe: edited }).then(reload))}>
          Save card details
        </button>
      )}
    </Panel>
  );
}

/** Make it live, send back with a note, take back one sent back, or decline. A declined recipe can go back to the agent. */
function Actions({ api, s, reload }: { api: AdminApi; s: Submission; reload: () => Promise<void> }) {
  const [open, setOpen] = useState<'send-back' | 'decline' | null>(null);
  const [note, setNote] = useState('');
  const action = useAction();
  const ready = s.stage === 'approval';
  const canDecline = !['live', 'declined', 'withdrawn', 'publishing'].includes(s.stage);
  if (s.stage === 'declined') return <Reconsider api={api} s={s} reload={reload} />;
  if (!ready && !canDecline && s.stage !== 'publishing') return null;
  const last = s.messages[s.messages.length - 1];
  const failed = ready && last?.kind === 'publish-failed' ? last : null;

  const submit = () =>
    void action.run(async () => {
      if (open === 'send-back') await api.sendBack(s.id, note.trim());
      else if (open === 'decline') await api.decline(s.id, note.trim());
      setOpen(null);
      setNote('');
      await reload();
    });

  return (
    <div className="admin-actions">
      {failed && (
        <p className="share-error">
          The last publish failed: {failed.body}{' '}
          {failed.url && (
            <a href={failed.url} target="_blank" rel="noreferrer">
              Open the run
            </a>
          )}
        </p>
      )}
      {ready && (
        <button
          className="btn btn--primary btn--big"
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              await api.approve(s.id);
              await reload();
            })
          }
        >
          {action.busy ? 'Starting the publish…' : '✓ Make it live'}
        </button>
      )}
      {s.stage === 'publishing' && <p className="share-muted">Publishing: it's in the box in a few minutes, once the site deploys.</p>}
      {canRecall(s) && (
        <>
          <p className="share-muted">You sent this back. Put it back in review to make it live as it is now, without waiting for the agent or {s.ownerName}.</p>
          <button
            className="btn btn--primary"
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                await api.recall(s.id);
                await reload();
              })
            }
          >
            {action.busy ? 'Putting it back…' : '↩ Put it back in review'}
          </button>
        </>
      )}
      <div className="admin-actions__pair">
        {ready && (
          <button className={`btn ${open === 'send-back' ? 'is-on' : ''}`} onClick={() => setOpen(open === 'send-back' ? null : 'send-back')}>
            ↩ Send back with a note
          </button>
        )}
        {canDecline && (
          <button className={`btn btn--dashed ${open === 'decline' ? 'is-on' : ''}`} onClick={() => setOpen(open === 'decline' ? null : 'decline')}>
            Decline
          </button>
        )}
      </div>
      {open && (
        <div className="admin-note">
          <textarea
            className="field__input"
            rows={3}
            maxLength={1000}
            autoFocus
            value={note}
            placeholder={open === 'send-back' ? 'What should the agent change? (only the agent sees this)' : `Why, for ${s.ownerName}: "Already in the box!"`}
            onChange={(e) => setNote(e.target.value)}
            aria-label={open === 'send-back' ? 'Note for the agent' : `Reason for ${s.ownerName}`}
          />
          <button className="btn btn--primary" disabled={!note.trim() || action.busy} onClick={submit}>
            {open === 'send-back' ? 'Send it back' : 'Decline it'}
          </button>
        </div>
      )}
      {action.error && <p className="share-error">{action.error}</p>}
    </div>
  );
}

/** Turned down: send it back to the agent to check again under today's rules, with an optional note. */
function Reconsider({ api, s, reload }: { api: AdminApi; s: Submission; reload: () => Promise<void> }) {
  const [note, setNote] = useState('');
  const action = useAction();
  const declined = [...s.messages].reverse().find((m) => m.kind === 'declined');
  return (
    <div className="admin-actions">
      {declined && (
        <p className="share-muted">
          {declined.author === 'agent' ? 'The agent' : 'You'} turned this down: “{declined.body}”
        </p>
      )}
      <div className="admin-note">
        <textarea
          className="field__input"
          rows={3}
          maxLength={2000}
          value={note}
          placeholder="Anything the agent should know? (optional, only the agent sees this)"
          onChange={(e) => setNote(e.target.value)}
          aria-label="Note for the agent"
        />
        <button
          className="btn btn--primary"
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              await api.reconsider(s.id, note.trim() || undefined);
              setNote('');
              await reload();
            })
          }
        >
          {action.busy ? 'Sending…' : '↻ Send back to the agent'}
        </button>
      </div>
      {action.error && <p className="share-error">{action.error}</p>}
    </div>
  );
}
