import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Recipe } from '../api/types';
import { scaleIngredient, yieldLine } from '../lib/format';
import { useScale } from '../lib/prefs';
import { applyPicks, usePicks } from '../lib/choices';
import { go, href } from '../lib/route';
import { useRecipe, useRecipeList } from '../lib/useRecipes';
import { useStored } from '../lib/storage';
import { CARD_SIZES, dealCards, pairs, parseCardSize, parseCardSteps, type Block, type CardSize, type CardSteps } from '../lib/printCards';
import { createPortal } from 'react-dom';
import { Amount } from './Amount';

/**
 * /print/<slug>/<slug>...: the recipes' ingredients and directions on real-size index cards,
 * a few to a letter page with dashed lines to cut along. On screen it is a preview with the
 * controls; printed, only the cards come out.
 */
export function PrintCards({ slugs }: { slugs: string[] }) {
  const [size, setSize] = useStored<CardSize>('printCardSize', parseCardSize, '4x6');
  const [steps, setSteps] = useStored<CardSteps>('printCardSteps', parseCardSteps, 'short');
  const list = useRecipeList();
  const others = list.kind === 'ready' ? list.value.filter((r) => !slugs.includes(r.slug)).sort((a, b) => a.title.localeCompare(b.title)) : [];
  const titleOf = (slug: string) => (list.kind === 'ready' ? list.value.find((r) => r.slug === slug)?.title : undefined) ?? slug;
  const back = slugs.length === 1 ? { label: '← Back to the recipe', to: href({ kind: 'recipe', slug: slugs[0] }) } : { label: '← Recipe box', to: href({ kind: 'box' }) };

  return (
    <div className="print-page">
      <div className="print-controls">
        <nav className="topbar">
          <a className="pill" href={back.to}>
            {back.label}
          </a>
          <button type="button" className="btn btn--primary print-controls__go" onClick={() => window.print()}>
            🖨 Print
          </button>
        </nav>
        <div className="index-card print-controls__card">
          <h1 className="hand-title">Print recipe cards</h1>
          <p className="print-controls__hint">
            Cut along the dashed lines. A {CARD_SIZES[size].label.toLowerCase()} fits {CARD_SIZES[size].perPage} to a page; a long recipe
            carries on to a second card.
          </p>
          <div className="print-controls__row" role="group" aria-label="Card size">
            {(Object.keys(CARD_SIZES) as CardSize[]).map((s) => (
              <button key={s} type="button" className={`chip ${s === size ? 'is-active' : ''}`} aria-pressed={s === size} onClick={() => setSize(s)}>
                {CARD_SIZES[s].label} · {CARD_SIZES[s].perPage} per page
              </button>
            ))}
          </div>
          <div className="print-controls__row" role="group" aria-label="Steps">
            {(
              [
                ['short', 'Short steps'],
                ['full', 'Every step, spelled out'],
              ] as const
            ).map(([s, label]) => (
              <button key={s} type="button" className={`chip ${s === steps ? 'is-active' : ''}`} aria-pressed={s === steps} onClick={() => setSteps(s)}>
                {label}
              </button>
            ))}
          </div>
          <ul className="print-controls__list" aria-label="Recipes to print">
            {slugs.map((slug) => (
              <li key={slug}>
                <span>{titleOf(slug)}</span>
                {slugs.length > 1 && (
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Take ${titleOf(slug)} off the page`}
                    onClick={() => go({ kind: 'print', slugs: slugs.filter((s) => s !== slug) }, { replace: true })}
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
          {others.length > 0 && (
            <label className="print-controls__add">
              <span>Fill the page with another recipe</span>
              <select
                value=""
                onChange={(e) => e.target.value && go({ kind: 'print', slugs: [...slugs, e.target.value] }, { replace: true })}
              >
                <option value="">Add a recipe…</option>
                {others.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      <div className={`print-sheet print-sheet--${size}`}>
        {slugs.map((slug) => (
          <RecipeCards key={slug} slug={slug} size={size} steps={steps} />
        ))}
      </div>
    </div>
  );
}

function RecipeCards({ slug, size, steps }: { slug: string; size: CardSize; steps: CardSteps }) {
  const loaded = useRecipe(slug);
  const [picks] = usePicks(slug);
  const [scale] = useScale(slug);
  if (loaded.kind === 'loading') return null;
  if (loaded.kind === 'missing') return <p className="print-missing">“{slug}” isn't in the recipe box.</p>;
  const recipe = loaded.value;
  // Short steps are the recipe's quick steps, picked through the cook's choices like the full ones.
  const chosen = steps === 'short' && recipe.quickSteps?.length ? { ...recipe, steps: recipe.quickSteps } : recipe;
  return <CardsFor recipe={applyPicks(chosen, picks)} scale={scale} size={size} />;
}

/** The pieces of the card, in reading order: what `dealCards` splits across cards. */
function blocksOf(recipe: Recipe, scale: number): { node: ReactNode; keepWithNext?: boolean }[] {
  const many = recipe.sections.length > 1;
  const blocks: { node: ReactNode; keepWithNext?: boolean }[] = [];
  const heading = (text: string, sub = false) =>
    blocks.push({ node: <h3 className={sub ? 'pcard__sub' : 'pcard__section'}>{text}</h3>, keepWithNext: true });

  heading('Ingredients');
  for (const section of recipe.sections) {
    const items = recipe.ingredients.filter((i) => i.section === section);
    if (!items.length) continue;
    if (many) heading(section, true);
    for (const row of pairs(items)) {
      blocks.push({
        node: (
          <div className="pcard__ings">
            {row.map((ing) => (
              <span key={ing.id}>
                <Amount line={scaleIngredient(ing, { scale })} />
              </span>
            ))}
          </div>
        ),
      });
    }
  }

  heading('Directions');
  for (const section of recipe.sections) {
    const steps = recipe.steps.filter((s) => s.section === section);
    if (!steps.length) continue;
    if (many) heading(section, true);
    for (const step of steps) {
      blocks.push({
        node: (
          <p className="pcard__step">
            <span className="pcard__num">{recipe.steps.indexOf(step) + 1}.</span> {step.text}
          </p>
        ),
      });
    }
  }
  return blocks;
}

/**
 * One recipe's cards. The blocks are first laid out, unseen, on a card of the chosen size to
 * measure them; then they are dealt onto as many cards as they need.
 */
function CardsFor({ recipe, scale, size }: { recipe: Recipe; scale: number; size: CardSize }) {
  const blocks = useMemo(() => blocksOf(recipe, scale), [recipe, scale]);
  const measure = useRef<HTMLDivElement>(null);
  const [cards, setCards] = useState<number[][] | null>(null);

  useLayoutEffect(() => {
    let live = true;
    const deal = () => {
      const root = measure.current;
      if (!live || !root) return;
      const [firstBody, restBody, flow] = root.querySelectorAll<HTMLElement>('[data-measure]');
      const heights: Block[] = [...flow.children].map((el, i) => ({
        height: (el as HTMLElement).getBoundingClientRect().height,
        keepWithNext: blocks[i].keepWithNext,
      }));
      setCards(dealCards(heights, firstBody.clientHeight, restBody.clientHeight));
    };
    deal();
    // The card's hand-written title font may still be on its way; measure again once it lands.
    document.fonts?.ready.then(deal);
    return () => {
      live = false;
    };
  }, [blocks, size]);

  const head = (first: boolean) => (
    <header className="pcard__head">
      <h2 className="pcard__title">
        {recipe.title}
        {!first && <span className="pcard__cont"> (continued)</span>}
      </h2>
      {first && (
        <p className="pcard__meta">
          {recipe.from && <>From the kitchen of {recipe.from} · </>}
          Makes {yieldLine(recipe.yield, scale)}
          {scale !== 1 && <> ({scale === 0.5 ? '½' : scale}× batch)</>}
        </p>
      )}
    </header>
  );

  const dealt = cards ?? [blocks.map((_, i) => i)];
  return (
    <>
      {/* Kept out of the preview, which a phone shrinks, so it measures at true size. */}
      {createPortal(
        <div ref={measure} className={`print-measure print-sheet--${size}`} aria-hidden>
          <section className="pcard">
            {head(true)}
            <div className="pcard__body" data-measure />
          </section>
          <section className="pcard">
            {head(false)}
            <div className="pcard__body" data-measure />
          </section>
          <section className="pcard">
            <div className="pcard__flow" data-measure>
              {blocks.map((b, i) => (
                <div key={i}>{b.node}</div>
              ))}
            </div>
          </section>
        </div>,
        document.body,
      )}
      {dealt.map((indexes, n) => (
        <section key={n} className="pcard" aria-label={`${recipe.title}, card ${n + 1} of ${dealt.length}`}>
          {head(n === 0)}
          <div className="pcard__body">
            {indexes.map((i) => (
              <div key={i}>{blocks[i].node}</div>
            ))}
          </div>
          {dealt.length > 1 && (
            <footer className="pcard__foot">
              {n + 1} of {dealt.length}
              {n + 1 < dealt.length && ' · continued on next card'}
            </footer>
          )}
        </section>
      ))}
    </>
  );
}
