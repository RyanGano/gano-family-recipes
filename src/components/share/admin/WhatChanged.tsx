import type { Ingredient, Recipe, Step } from '../../../api/types';
import { recipeChanges, type Pair } from '../../../lib/share/diff';
import { stepTags } from '../stepTags';
import { ingredientLine } from '../../../lib/share/ingredientLine';
import { noteText } from '../../../lib/choices';

type Cols = [string, string];
/** Fields about the recipe itself, which a version never shares. */
const ABOUT = new Set(['slug', 'title', 'from', 'source', 'story', 'goesWith']);

/**
 * A change to a live recipe, old beside new: the card's fields, the ingredients, and each screen that
 * differs. `screens={false}` leaves the screens out, for a page that lists them itself. `versionOf`
 * is for a new recipe beside the one it's based on: its name and story aren't differences.
 */
export function WhatChanged({ before, after, screens = true, title = 'What changed from the live recipe', versionOf }: { before: Recipe; after: Recipe; screens?: boolean; title?: string; versionOf?: string }) {
  const every = recipeChanges(before, after);
  const all = versionOf ? { ...every, fields: every.fields.filter((p) => !ABOUT.has(p.id)) } : every;
  const cols: Cols = versionOf ? [versionOf, 'This version'] : ['Live now', 'After the change'];
  const changes = screens ? all : { ...all, steps: [], quickSteps: [] };
  if (!screens && !changes.fields.length && !changes.ingredients.length) return null;
  const none = !changes.fields.length && !changes.ingredients.length && !changes.steps.length && !changes.quickSteps.length;
  return (
    <article className="index-card share-card admin-panel admin-changes">
      <h2 className="admin-panel__head">{title}</h2>
      {none && <p className="share-muted">Nothing on the card or in the steps changed.</p>}
      {changes.fields.length > 0 && (
        <Section cols={cols} title="On the card">
          {changes.fields.map((p) => (
            <Row key={p.id} label={p.id} pair={p} show={(v) => <span>{field(v)}</span>} />
          ))}
        </Section>
      )}
      {changes.ingredients.length > 0 && (
        <Section cols={cols} title="Ingredients">
          {changes.ingredients.map((p) => (
            <Row key={p.id} label={(p.after ?? p.before)?.name ?? p.id} pair={p} show={(i: Ingredient) => <span>{ingredientLine(i)}</span>} />
          ))}
        </Section>
      )}
      <Screens cols={cols} title="Screens" changes={changes.steps} before={before.steps} after={after.steps} />
      <Screens cols={cols} title="Quick screens (I know my way around)" changes={changes.quickSteps} before={before.quickSteps ?? []} after={after.quickSteps ?? []} />
    </article>
  );
}

function Screens({ cols, title, changes, before, after }: { cols: Cols; title: string; changes: Pair<Step>[]; before: Step[]; after: Step[] }) {
  if (!changes.length) return null;
  const number = (list: Step[], id: string) => list.findIndex((x) => x.id === id) + 1;
  return (
    <Section cols={cols} title={title}>
      {changes.map((p) => (
        <Row
          key={p.id}
          label={p.after ? `Screen ${number(after, p.id)}` : `Was screen ${number(before, p.id)}`}
          pair={p}
          show={(s: Step) => (
            <span>
              <b>{s.title}</b>
              <br />
              {s.text}
              {stepTags(s).length > 0 && <span className="share-muted"> · {stepTags(s).join(' · ')}</span>}
            </span>
          )}
        />
      ))}
    </Section>
  );
}

function Section({ cols, title, children }: { cols: Cols; title: string; children: React.ReactNode }) {
  return (
    <section className="admin-changes__section">
      <h3>{title}</h3>
      <div className="admin-changes__grid">
        <span className="admin-changes__col">{cols[0]}</span>
        <span className="admin-changes__col">{cols[1]}</span>
        {children}
      </div>
    </section>
  );
}

function Row<T>({ label, pair, show }: { label: string; pair: Pair<T>; show: (v: T) => React.ReactNode }) {
  return (
    <>
      <span className="admin-changes__label">{label}</span>
      <div className={`admin-changes__old ${pair.before ? '' : 'is-empty'}`}>{pair.before ? show(pair.before) : 'New'}</div>
      <div className={`admin-changes__new ${pair.after ? '' : 'is-empty'}`}>{pair.after ? show(pair.after) : 'Removed'}</div>
    </>
  );
}

function field(v: unknown): string {
  if (v === undefined) return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v.join(', ');
  // Notes, some tied to a choice ("at high altitude, bake 17 to 19 minutes").
  if (Array.isArray(v) && v.every((x) => typeof x === 'string' || (x && typeof x === 'object' && 'text' in x))) return v.map(noteText).join(' · ');
  if (v && typeof v === 'object' && 'amount' in v && 'unit' in v) {
    const y = v as Recipe['yield'];
    return `${y.amount}${y.maxAmount ? `–${y.maxAmount}` : ''} ${y.unit}`;
  }
  return JSON.stringify(v);
}
