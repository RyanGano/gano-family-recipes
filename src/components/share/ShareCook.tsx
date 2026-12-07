import { useMemo, useState } from 'react';
import type { Step } from '../../api/types';
import { DraftCookMode } from '../CookMode';
import type { RecipeHost } from '../../lib/recipeHost';
import { previewRecipe } from '../../lib/share/api';
import { readNotes, writeNotes } from '../../lib/share/drafts';
import { useSubmission } from '../../lib/share/useShare';
import { draftKey } from './ReviewStep';
import { go } from '../../lib/route';

/** /share/<id>/cook/<n>: the draft in the real cook mode, with "Something's off here" on each step. */
export function ShareCook({ id, step }: { id: string; step: number }) {
  const [state] = useSubmission(id);
  const host = useMemo<RecipeHost>(
    () => ({
      key: `draft:${id}`,
      draft: true,
      card: { kind: 'share', id },
      cook: (n) => ({ kind: 'share-cook', id, step: n }),
      back: { label: '‹ Back to the review', to: { kind: 'share', id } },
    }),
    [id],
  );
  const recipe = useMemo(() => (state.kind === 'ready' ? previewRecipe(state.value) : undefined), [state]);

  if (state.kind === 'loading') return <div className="cook" />;
  if (state.kind === 'error' || !recipe) {
    go({ kind: 'share', id }, { replace: true });
    return null;
  }
  const s = state.value;
  const canNote = s.stage === 'review';
  return (
    <DraftCookMode
      recipe={recipe}
      host={host}
      step={step}
      extra={(current) => (canNote && current ? <StepNoteButton key={current.id} id={id} draftAt={draftKey(s)} step={current} /> : null)}
    />
  );
}

function StepNoteButton({ id, draftAt, step }: { id: string; draftAt: string; step: Step }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(() => readNotes(id, draftAt).steps[step.id] ?? '');
  const save = () => {
    const notes = readNotes(id, draftAt);
    const steps = { ...notes.steps };
    if (note.trim()) steps[step.id] = note.trim();
    else delete steps[step.id];
    writeNotes(id, draftAt, { ...notes, steps, ok: notes.ok.filter((x) => x !== step.id) });
    setOpen(false);
  };
  if (!open) {
    return (
      <button className={`share-fab ${note ? 'is-noted' : ''}`} onClick={() => setOpen(true)}>
        ✎ {note ? 'Your note on this step' : "Something's off here"}
      </button>
    );
  }
  return (
    <div className="share-sheet" role="dialog" aria-label={`Note on ${step.title}`}>
      <label className="field">
        <span>What's off on “{step.title}”?</span>
        <textarea className="field__input" rows={3} maxLength={1000} autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Say it in your own words." />
      </label>
      <p className="share-muted">Your note goes on the review list; send it from there.</p>
      <div className="share-row">
        <button className="btn" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button className="btn btn--primary" onClick={save}>
          Save note
        </button>
      </div>
    </div>
  );
}
