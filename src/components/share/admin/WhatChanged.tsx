import type { Ingredient, Recipe, Step } from '../../../api/types';
import { recipeChanges, type Pair } from '../../../lib/share/diff';
import { stepTags } from '../stepTags';
import { formatAmount, formatUnit } from '../../../lib/format';
import { noteText } from '../../../lib/choices';

/**
 * A change to a live recipe, old beside new: the card's fields, the ingredients, and each screen that
 * differs. `screens={false}` leaves the screens out, for a page that lists them itself.
 */
export function WhatChanged({ before, after, screens = true, title = 'What changed from the live recipe' }: { before: Recipe; after: Recipe; screens?: boolean; title?: string }) {
  const all = recipeChanges(before, after);
  const changes = screens ? all : { ...all, steps: [], quickSteps: [] };
  if (!screens && !changes.fields.length && !changes.ingredients.length) return null;
  const none = !changes.fields.length && !changes.ingredients.length && !changes.steps.length && !changes.quickSteps.length;
  return (
    <article className="index-card share-card admin-panel admin-changes">
      <h2 className="admin-panel__head">{title}</h2>
      {none && <p className="share-muted">Nothing on the card or in the steps changed.</p>}
      {changes.fields.length > 0 && (
        <Section title="On the card">
          {changes.fields.map((p) => (
            <Row key={p.id} label={p.id} pair={p} show={(v) => <span>{field(v)}</span>} />
          ))}
        </Section>
      )}
      {changes.ingredients.length > 0 && (
        <Section title="Ingredients">
          {changes.ingredients.map((p) => (
            <Row key={p.id} label={(p.after ?? p.before)?.name ?? p.id} pair={p} show={(i: Ingredient) => <span>{ingredientLine(i)}</span>} />
          ))}
        </Section>
      )}
      <Screens title="Screens" changes={changes.steps} before={before.steps} after={after.steps} />
      <Screens title="Quick screens (I know my way around)" changes={changes.quickSteps} before={before.quickSteps ?? []} after={after.quickSteps ?? []} />
    </article>
  );
}

function Screens({ title, changes, before, after }: { title: string; changes: Pair<Step>[]; before: Step[]; after: Step[] }) {
  if (!changes.length) return null;
  const number = (list: Step[], id: string) => list.findIndex((x) => x.id === id) + 1;
  return (
    <Section title={title}>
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="admin-changes__section">
      <h3>{title}</h3>
      <div className="admin-changes__grid">
        <span className="admin-changes__col">Live now</span>
        <span className="admin-changes__col">After the change</span>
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

export function ingredientLine(i: Ingredient): string {
  const amount = i.quantity === undefined ? '' : `${formatAmount(i.quantity)}${i.maxQuantity ? `–${formatAmount(i.maxQuantity)}` : ''} `;
  const unit = i.unit ? `${formatUnit(i.unit, i.maxQuantity ?? i.quantity ?? 1)} ` : '';
  return `${amount}${unit}${i.name}${i.note ? `, ${i.note}` : ''}`;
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
