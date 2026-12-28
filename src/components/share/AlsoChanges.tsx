import type { Recipe } from '../../api/types';
import { useLiveRecipes } from '../../api';
import { reachOf, variationsOf, type Kept, type Reach } from '../../lib/share/reach';
import { ingredientLine } from './admin/WhatChanged';
import { stepTags } from './stepTags';

/**
 * On a change to a recipe others are based on: each of those recipes, and what happens to it.
 * `details` gives the admin the exact reason when the change doesn't fit one.
 */
export function AlsoChanges({ before, after, box, details = false }: { before: Recipe; after: Recipe; box: Recipe[]; details?: boolean }) {
  return reachOf(before, after, box).map((reach) => <Reached key={reach.recipe.slug} reach={reach} first={before.title} details={details} />);
}

function Reached({ reach: { recipe, changes, keeps, problems }, first, details }: { reach: Reach; first: string; details: boolean }) {
  return (
    <article className="index-card share-card also-changes">
      <h2 className="share-hand">{problems.length ? `Doesn't fit ${recipe.title}` : changes.length ? `Also changes ${recipe.title}` : `${recipe.title} stays the same`}</h2>
      <p className="share-muted">It's based on {first}.</p>
      {problems.length > 0 && (
        <div className="share-error">
          <b>This change doesn't fit {recipe.title}, so it can't go in yet.</b>
          {details ? (
            <ul className="plain-list">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            <> It takes away something that recipe needs. Under “Anything else?”, ask us to make the change fit both.</>
          )}
        </div>
      )}
      {changes.length > 0 && (
        <>
          <p className="share-kicker">Gets the same change</p>
          <ul className="plain-list">
            {changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </>
      )}
      {keeps.length > 0 && (
        <>
          <p className="share-kicker">Keeps its own version</p>
          <ul className="also-changes__keeps">
            {keeps.map((k) => (
              <li key={k.id}>
                <b>{k.label}</b>
                {k.parts.length > 0 && <span className="share-muted"> · {k.parts.join(', ')}</span>}
                <KeptText kept={k} />
              </li>
            ))}
          </ul>
          <p className="share-muted">These don't get your change. To change them too, ask for a change to {recipe.title}.</p>
        </>
      )}
    </article>
  );
}

function KeptText({ kept: { step, ingredient } }: { kept: Kept }) {
  if (ingredient) return <p>{ingredientLine(ingredient)}</p>;
  if (!step) return null;
  const tags = stepTags(step);
  return (
    <p>
      {step.text}
      {tags.length > 0 && <span className="share-muted"> · {tags.join(' · ')}</span>}
    </p>
  );
}

/** While asking for a change: which other recipes it may reach. */
export function MayAlsoChange({ slug }: { slug: string }) {
  const titles = variationsOf(slug, useLiveRecipes()).map((r) => r.title);
  if (!titles.length) return null;
  return (
    <p className="share-muted">
      <b>{titles.join(' and ')}</b> {titles.length === 1 ? 'is' : 'are'} based on this recipe, so the change may show there too. You'll see how before you send it.
    </p>
  );
}
