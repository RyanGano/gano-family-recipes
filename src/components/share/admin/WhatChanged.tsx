import type { Ingredient, Recipe, Step } from '../../../api/types';
import { recipeChanges, type Pair } from '../../../lib/share/diff';
import { stepTags } from '../ReviewStep';

/** A change to a live recipe, old beside new: the card's fields, the ingredients, and each screen that differs. */
export function WhatChanged({ before, after }: { before: Recipe; after: Recipe }) {
  const changes = recipeChanges(before, after);
  const none = !changes.fields.length && !changes.ingredients.length && !changes.steps.length;
  const stepNumber = (list: Step[], id: string) => list.findIndex((x) => x.id === id) + 1;
  return (
    <article className="index-card share-card admin-panel admin-changes">
      <h2 className="admin-panel__head">What changed from the live recipe</h2>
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
            <Row key={p.id} label={p.id} pair={p} show={(i: Ingredient) => <span>{ingredient(i)}</span>} />
          ))}
        </Section>
      )}
      {changes.steps.length > 0 && (
        <Section title="Screens">
          {changes.steps.map((p) => (
            <Row
              key={p.id}
              label={p.after ? `Screen ${stepNumber(after.steps, p.id)}` : `Was screen ${stepNumber(before.steps, p.id)}`}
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
      )}
    </article>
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

function ingredient(i: Ingredient): string {
  const amount = i.quantity === undefined ? '' : `${i.quantity}${i.maxQuantity ? `–${i.maxQuantity}` : ''} `;
  return `${amount}${i.unit ? `${i.unit} ` : ''}${i.name}${i.note ? `, ${i.note}` : ''}`;
}

function field(v: unknown): string {
  if (v === undefined) return '—';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v.join(', ');
  if (v && typeof v === 'object' && 'amount' in v && 'unit' in v) {
    const y = v as Recipe['yield'];
    return `${y.amount}${y.maxAmount ? `–${y.maxAmount}` : ''} ${y.unit}`;
  }
  return JSON.stringify(v);
}
