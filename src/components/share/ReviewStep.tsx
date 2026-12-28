import { useMemo, useState } from 'react';
import { ADMIN_NAME } from './names';
import { href } from '../../lib/route';
import { share, type Submission } from '../../lib/share/api';
import { readNotes, writeNotes, type ReviewNotes } from '../../lib/share/drafts';
import { useAction } from '../../lib/share/useShare';
import { useLiveRecipes } from '../../api';
import { WhatChanged } from './admin/WhatChanged';
import { reviewVersion } from '../../lib/share/version';
import { reachOf } from '../../lib/share/reach';
import { AlsoChanges, alsoNotes, type AlsoPick } from './AlsoChanges';
import { stepTags } from './stepTags';
import { NoteHint, WhereItGoes } from './WhereItGoes';

/** The newest draft's message id: notes made on an older draft don't carry over. */
export const draftKey = (s: Submission) => String([...s.messages].reverse().find((m) => m.kind === 'draft')?.id ?? 0);

/** Step 4: every cook-mode screen of the draft, to mark right or to note what's off. */
export function ReviewStep({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const recipe = s.draft;
  const key = draftKey(s);
  const [notes, setNotesState] = useState<ReviewNotes>(() => readNotes(s.id, key));
  const [editing, setEditing] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const action = useAction();
  const box = useLiveRecipes();
  const live = s.isChange && s.liveSlug ? box?.find((r) => r.slug === s.liveSlug) : undefined;
  const reaches = useMemo(() => (live && recipe && box ? reachOf(live, recipe, box) : []), [live, recipe, box]);
  const version = useMemo(() => (recipe && !s.isChange ? reviewVersion(recipe, box) : undefined), [s.isChange, recipe, box]);
  if (!recipe) return null;

  const setNotes = (next: ReviewNotes) => {
    setNotesState(next);
    writeNotes(s.id, key, next);
  };
  const noteFor = (step: string) => notes.steps[step] ?? '';
  const setNote = (step: string, note: string) => {
    const steps = { ...notes.steps };
    if (note) steps[step] = note;
    else delete steps[step];
    setNotes({ ...notes, steps, ok: notes.ok.filter((x) => x !== step) });
  };
  const toggleOk = (step: string) =>
    setNotes({ ...notes, ok: notes.ok.includes(step) ? notes.ok.filter((x) => x !== step) : [...notes.ok, step] });
  const setFilled = (index: number, value: { ok: boolean; note?: string } | undefined) => {
    const filled = { ...notes.filled };
    if (value) filled[index] = value;
    else delete filled[index];
    setNotes({ ...notes, filled });
  };

  const stepNotes = Object.entries(notes.steps)
    .filter(([, note]) => note.trim())
    .map(([step, note]) => ({ step, note: note.trim() }));
  const filledChecks = Object.entries(notes.filled).map(([index, v]) => ({ index: Number(index), ok: v.ok, note: v.note?.trim() || null }));
  // The "Anything else?" note (step "") goes with either button; notes on screens and answers
  // marked wrong can only go back as changes.
  const wholeNote = noteFor('').trim();
  const also = alsoNotes(reaches, notes.also, recipe.title);
  const pickAlso = (key: string, pick: AlsoPick | undefined) => {
    const next = { ...notes.also };
    if (pick) next[key] = pick;
    else delete next[key];
    setNotes({ ...notes, also: next });
  };
  const hasChanges = also.length > 0 || stepNotes.some((n) => n.step !== '') || filledChecks.some((f) => !f.ok);

  const submit = (send: boolean) =>
    void action.run(async () => {
      await share.review(s.id, send ? { send, notes: [], filled: filledChecks, note: wholeNote || undefined } : { send, notes: [...stepNotes, ...also.map((note) => ({ step: '', note }))], filled: filledChecks });
      await reload();
    });

  // A change, or a version of a recipe in the box, starts with only the screens that differ.
  const differ = version ? version.steps : new Set(s.isChange ? s.changed : []);
  const short = differ.size > 0 && !showAll;
  const steps = recipe.steps.map((step, i) => ({ step, num: i + 1 })).filter(({ step }) => !short || differ.has(step.id));
  const tag = (id: string) => (s.changed.includes(id) ? 'Changed' : !version || !differ.has(id) ? '' : version.base.steps.some((x) => x.id === id) ? 'Different' : 'New');
  const leftOut = version?.changes.steps.filter((p) => !p.after).map((p) => p.before!.title) ?? [];

  return (
    <>
      {live && <WhatChanged before={live} after={recipe} screens={false} title="What's changing" />}
      {version && (
        <>
          <article className="index-card share-card">
            <p>
              Based on <b>{version.base.title}</b>. {recipe.steps.length - version.steps.size} of {recipe.steps.length} steps are the same.
            </p>
            {leftOut.length > 0 && <p className="share-muted">Left out: {leftOut.join(', ')}.</p>}
          </article>
          <WhatChanged before={version.base} after={recipe} screens={false} title="What's different" versionOf={version.base.title} />
        </>
      )}
      <AlsoChanges reaches={reaches} first={recipe.title} picks={notes.also} onPick={pickAlso} mayPick={(r) => !s.ownerPreapproved || r.recipe.sharedBy === s.ownerName} />
      <article className="index-card share-card">
        <a className="btn btn--sage btn--big" href={href({ kind: 'share-cook', id: s.id, step: 0 })}>
          ▶ Try it in cook mode
        </a>
        <p className="share-kicker">
          {short ? `${steps.length} ${version ? 'different' : 'changed'} ${steps.length === 1 ? 'screen' : 'screens'}` : `${recipe.steps.length} screens`} · tap one to check it
        </p>
        {differ.size > 0 && (
          <button className="link-btn" onClick={() => setShowAll(!showAll)}>
            {showAll ? version ? "Show only what's different" : 'Show only what changed' : 'Show every screen'}
          </button>
        )}
        <ol className="share-steps">
          {steps.map(({ step, num }) => {
            const note = noteFor(step.id);
            const ok = notes.ok.includes(step.id);
            return (
              <li key={step.id} className="share-step">
                <div className="share-step__row">
                  <span className="share-step__num">{num}</span>
                  <div className="share-step__body">
                    <b className="share-step__title">
                      {step.title}
                      {tag(step.id) && <span className="share-tag share-tag--changed">{tag(step.id)}</span>}
                    </b>
                    <p className="share-step__text">{step.text}</p>
                    <div className="share-tags">
                      {stepTags(step).map((t) => (
                        <span key={t} className="share-tag">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="share-step__actions">
                    <button className={`share-ok ${ok ? 'is-on' : ''}`} aria-pressed={ok} onClick={() => toggleOk(step.id)} disabled={!!note}>
                      {ok ? '✓' : 'Looks right'}
                    </button>
                    <button className={`share-ok share-ok--flag ${note ? 'is-on' : ''}`} onClick={() => setEditing(editing === step.id ? null : step.id)} aria-label={`Note on step ${num}`}>
                      ✎
                    </button>
                  </div>
                </div>
                {(editing === step.id || note) && (
                  <textarea
                    className="field__input share-note"
                    rows={2}
                    value={note}
                    maxLength={1000}
                    autoFocus={editing === step.id}
                    placeholder="What's off? Say it in your own words."
                    onChange={(e) => setNote(step.id, e.target.value)}
                    aria-label={`Your note on step ${num}`}
                  />
                )}
              </li>
            );
          })}
        </ol>

        {s.filled.length > 0 && (
          <>
            <p className="share-kicker">We filled these in. Right?</p>
            <ul className="share-filled">
              {s.filled.map((f, i) => {
                const check = notes.filled[i];
                return (
                  <li key={i}>
                    <div className="share-filled__row">
                      <span>
                        {f.text} <small className="share-muted">({f.where})</small>
                      </span>
                      <button className={`share-ok ${check?.ok ? 'is-on' : ''}`} aria-pressed={check?.ok === true} onClick={() => setFilled(i, check?.ok ? undefined : { ok: true })}>
                        ✓
                      </button>
                      <button className={`share-ok share-ok--flag ${check && !check.ok ? 'is-on' : ''}`} aria-pressed={check?.ok === false} onClick={() => setFilled(i, check && !check.ok ? undefined : { ok: false, note: '' })}>
                        ✗
                      </button>
                    </div>
                    {check && !check.ok && (
                      <input
                        className="field__input share-note"
                        value={check.note ?? ''}
                        maxLength={1000}
                        placeholder="How does your family do it?"
                        onChange={(e) => setFilled(i, { ok: false, note: e.target.value })}
                        aria-label={`What's right instead of: ${f.text}`}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <label className="field">
          <span>Anything else?</span>
          <textarea className="field__input" rows={2} maxLength={1000} value={noteFor('')} onChange={(e) => setNote('', e.target.value)} placeholder="A note about the whole recipe (optional)" />
          <NoteHint straightIn={s.ownerPreapproved} />
        </label>
        {hasChanges && <p className="share-muted">{also.length > 0 ? 'Your notes and picks go back as changes, and you check them next. Clear them to' : 'Your notes on screens go back as changes. Clear them to'} {s.ownerPreapproved ? 'finish' : `send it to ${ADMIN_NAME}`}.</p>}
        {!hasChanges && <WhereItGoes straightIn={s.ownerPreapproved} what={s.isChange ? 'change' : 'recipe'} />}
        {action.error && <p className="share-error">{action.error}</p>}
      </article>
      <nav className="share-bottom share-bottom--two">
        <button className="btn btn--big" disabled={!(hasChanges || wholeNote) || action.busy} onClick={() => submit(false)}>
          Ask for changes
        </button>
        <button className="btn btn--primary btn--big" disabled={hasChanges || action.busy} onClick={() => submit(true)}>
          {!s.ownerPreapproved ? `Send to ${ADMIN_NAME}` : s.isChange ? 'Make the change' : 'Put it in the box'} ›
        </button>
      </nav>
    </>
  );
}
