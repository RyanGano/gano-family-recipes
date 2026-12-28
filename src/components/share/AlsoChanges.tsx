import type { Ingredient, Step } from '../../api/types';
import { useLiveRecipes } from '../../api';
import { variationsOf, type Kept, type Reach } from '../../lib/share/reach';
import { ingredientLine } from '../../lib/share/ingredientLine';
import { OptionList } from './OptionList';
import { stepTags } from './stepTags';

/** What the sender wants for a part the other recipe has its own version of. Without a pick, it stays. */
export type AlsoPick = 'work' | 'use';

export const alsoKey = (reach: Reach, kept: Kept) => `${reach.recipe.slug}/${kept.id}`;

/** The picks as notes for the agent, which drafts both recipes' changes. */
export function alsoNotes(reaches: Reach[], picks: Record<string, AlsoPick>, first: string): string[] {
  return reaches.flatMap((reach) =>
    reach.keeps.flatMap((k) => {
      const pick = picks[alsoKey(reach, k)];
      if (!pick) return [];
      const where = `Also change ${reach.recipe.title}, “${k.label}”`;
      return [pick === 'work' ? `${where}: work this change in, and keep what's different there.` : `${where}: make it the same as ${first}.`];
    }),
  );
}

interface Props {
  reaches: Reach[];
  /** The title of the recipe being changed. */
  first: string;
  /** Shows the admin the exact reason when the change doesn't fit. */
  details?: boolean;
  /** Lets the sender choose what happens to the parts that keep their own version. */
  picks?: Record<string, AlsoPick>;
  onPick?: (key: string, pick: AlsoPick | undefined) => void;
  /** Whether this recipe's parts may be picked: a pre-approved sender changes only their own without the admin. */
  mayPick?: (reach: Reach) => boolean;
}

/** On a change to a recipe others are based on: each of those recipes, and what happens to it. */
export function AlsoChanges({ reaches, ...rest }: Props) {
  return reaches.map((reach) => <Reached key={reach.recipe.slug} reach={reach} {...rest} />);
}

function Reached({ reach, first, details, picks = {}, onPick, mayPick }: Omit<Props, 'reaches'> & { reach: Reach }) {
  const { recipe, changes, rewrites, keeps, problems } = reach;
  const choosing = onPick && (mayPick?.(reach) ?? true);
  return (
    <article className="index-card share-card also-changes">
      <h2 className="share-hand">
        {problems.length ? `Doesn't fit ${recipe.title}` : changes.length || rewrites.length ? `Also changes ${recipe.title}` : `${recipe.title} stays the same`}
      </h2>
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
      {rewrites.length > 0 && (
        <>
          <p className="share-kicker">Its own version changes too</p>
          <ul className="also-changes__list">
            {rewrites.map((r) => (
              <li key={r.id}>
                <b>{r.label}</b>
                <Words of={r.after} />
                <p className="share-muted">
                  Was: <Text of={r.before} />
                </p>
              </li>
            ))}
          </ul>
          {onPick && <p className="share-muted">Not right? Say so under “Anything else?”.</p>}
        </>
      )}
      {keeps.length > 0 && (
        <>
          <p className="share-kicker">Keeps its own version</p>
          <ul className="also-changes__list also-changes__list--own">
            {keeps.map((k) => (
              <li key={k.id}>
                <b>{k.label}</b>
                {k.parts.length > 0 && <span className="share-muted"> · {k.parts.join(', ')}</span>}
                {(k.step ?? k.ingredient) && <Words of={(k.step ?? k.ingredient)!} />}
                {choosing && <Choice kept={k} title={recipe.title} first={first} pick={picks[alsoKey(reach, k)]} onPick={(pick) => onPick(alsoKey(reach, k), pick)} />}
              </li>
            ))}
          </ul>
          {!choosing && !details && <p className="share-muted">These don't get your change. To change them too, ask whoever shared {recipe.title}.</p>}
        </>
      )}
    </article>
  );
}

function Choice({ kept, title, first, pick, onPick }: { kept: Kept; title: string; first: string; pick?: AlsoPick; onPick: (pick: AlsoPick | undefined) => void }) {
  // A card field such as the prep time is one value: it stays or it matches.
  const mixes = !!(kept.step ?? kept.ingredient);
  return (
    <OptionList
      label={`${kept.label} in ${title}`}
      options={[
        { key: 'keep', label: 'Leave it as it is', on: !pick, onPick: () => onPick(undefined) },
        ...(mixes ? [{ key: 'work', label: 'Work my change in', note: "Keeps what's different. You check it next.", on: pick === 'work', onPick: () => onPick('work' as const) }] : []),
        { key: 'use', label: `Make it the same as ${first}`, on: pick === 'use', onPick: () => onPick('use' as const) },
      ]}
    />
  );
}

const Words = ({ of }: { of: Step | Ingredient }) => (
  <p>
    <Text of={of} />
  </p>
);

function Text({ of }: { of: Step | Ingredient }) {
  if (!('title' in of)) return <>{ingredientLine(of)}</>;
  const tags = stepTags(of);
  return (
    <>
      {of.text}
      {tags.length > 0 && <span className="share-muted"> · {tags.join(' · ')}</span>}
    </>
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
