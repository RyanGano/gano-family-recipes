import { Fragment, useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Recipe } from '../api/types';
import { scaleIngredient, yieldLine } from '../lib/format';
import { useScale } from '../lib/prefs';
import { applyPicks, usePicks } from '../lib/choices';
import { go, href, MAX_COPIES, type PrintItem } from '../lib/route';
import { useRecipe, useRecipeList } from '../lib/useRecipes';
import { useStored } from '../lib/storage';
import {
  CARD_SIZES,
  cardsFor,
  dealCards,
  fits,
  pairs,
  parseCardSize,
  parseCardSteps,
  sheets,
  toCards,
  type Block,
  type CardSize,
  type CardSteps,
} from '../lib/printCards';
import { Amount } from './Amount';

/** One printed side of a card, ready to place on a page. */
interface Side {
  key: string;
  node: ReactNode;
}

/**
 * /print/<slug>/<slug>...: the recipes' ingredients and directions on real-size index cards,
 * a few to a letter page with dashed lines to cut along. Pages come in pairs, the cards'
 * fronts then their backs in the same places, for a printer set to print both sides. On
 * screen it is a preview with the controls; printed, only the pages come out.
 */
export function PrintCards({ recipes }: { recipes: PrintItem[] }) {
  const slugs = recipes.map((r) => r.slug);
  const update = (next: PrintItem[]) => go({ kind: 'print', recipes: next }, { replace: true });
  const setCopies = (slug: string, copies: number) =>
    update(recipes.map((r) => (r.slug === slug ? { ...r, copies: Math.min(MAX_COPIES, Math.max(1, copies)) } : r)));
  const [size, setSize] = useStored<CardSize>('printCardSize', parseCardSize, '4x6');
  const [steps, setSteps] = useStored<CardSteps>('printCardSteps', parseCardSteps, 'short');
  const list = useRecipeList();
  const others = list.kind === 'ready' ? list.value.filter((r) => !slugs.includes(r.slug)).sort((a, b) => a.title.localeCompare(b.title)) : [];
  const titleOf = (slug: string) => (list.kind === 'ready' ? list.value.find((r) => r.slug === slug)?.title : undefined) ?? slug;
  const back = slugs.length === 1 ? { label: '← Back to the recipe', to: href({ kind: 'recipe', slug: slugs[0] }) } : { label: '← Recipe box', to: href({ kind: 'box' }) };

  // Each recipe lays itself out, unseen, and hands back its sides; the pages are dealt from those.
  const [laid, setLaid] = useState<Record<string, Side[]>>({});
  const onLaid = useCallback((slug: string, sides: Side[]) => setLaid((l) => ({ ...l, [slug]: sides })), []);
  // Copies of a recipe sit next to each other, a long recipe's cards kept in order within each copy.
  const cards = recipes.flatMap(({ slug, copies }) =>
    Array.from({ length: copies }, (_, c) => toCards((laid[slug] ?? []).map((side) => ({ ...side, key: `${side.key}#${c}` })))).flat(),
  );
  const pages = sheets(cards, CARD_SIZES[size].perPage);
  const perPage = CARD_SIZES[size].perPage;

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
            Each recipe gets a card, front and back: {perPage} fronts to a page, then a page of their backs. Print on both sides,
            flipping on the long edge, then cut along the dashed lines.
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
            {recipes.map(({ slug, copies }) => {
              const many = cardsFor(laid[slug]?.length ?? 0) > 1;
              return (
                <li key={slug}>
                  <span>
                    {titleOf(slug)}
                    {many && <span className="print-controls__note"> · takes {cardsFor(laid[slug].length)} cards</span>}
                    {laid[slug]?.length === 0 && <span className="print-controls__note"> · not in the recipe box</span>}
                  </span>
                  <span className="print-copies" role="group" aria-label={`Copies of ${titleOf(slug)}`}>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`One fewer copy of ${titleOf(slug)}`}
                      disabled={copies <= 1}
                      onClick={() => setCopies(slug, copies - 1)}
                    >
                      −
                    </button>
                    <span className="print-copies__n" aria-live="polite">
                      {copies} {copies === 1 ? 'copy' : 'copies'}
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`One more copy of ${titleOf(slug)}`}
                      disabled={copies >= MAX_COPIES}
                      onClick={() => setCopies(slug, copies + 1)}
                    >
                      +
                    </button>
                  </span>
                  {slugs.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Take ${titleOf(slug)} off the page`}
                      onClick={() => update(recipes.filter((r) => r.slug !== slug))}
                    >
                      ✕
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {others.length > 0 && (
            <label className="print-controls__add">
              <span>Add another recipe</span>
              <select
                value=""
                onChange={(e) => e.target.value && update([...recipes, { slug: e.target.value, copies: 1 }])}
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
          <p className="print-controls__count">
            {cards.length} {cards.length === 1 ? 'card' : 'cards'} · {pages.length * 2} pages
          </p>
        </div>
      </div>

      {slugs.map((slug) => (
        <RecipeCards key={slug} slug={slug} size={size} steps={steps} onLaid={onLaid} />
      ))}

      <div className={`print-sheet print-sheet--${size}`}>
        {pages.map((page, n) => (
          <Fragment key={n}>
            <div className="print-paper" aria-label={`Page ${n * 2 + 1}: card fronts`}>
              <p className="print-paper__label">Page {n * 2 + 1} · fronts</p>
              {page.map((card) => (
                <Fragment key={card.front.key}>{card.front.node}</Fragment>
              ))}
            </div>
            <div className="print-paper" aria-label={`Page ${n * 2 + 2}: card backs`}>
              <p className="print-paper__label">Page {n * 2 + 2} · backs</p>
              {page.map((card) =>
                card.back ? (
                  <Fragment key={card.back.key}>{card.back.node}</Fragment>
                ) : (
                  <section key={`${card.front.key}/back`} className="pcard pcard--back" aria-label="Blank back" />
                ),
              )}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function RecipeCards({
  slug,
  size,
  steps,
  onLaid,
}: {
  slug: string;
  size: CardSize;
  steps: CardSteps;
  onLaid: (slug: string, sides: Side[]) => void;
}) {
  const loaded = useRecipe(slug);
  const [picks] = usePicks(slug);
  const [scale] = useScale(slug);
  const missing = loaded.kind === 'missing';
  useLayoutEffect(() => {
    if (missing) onLaid(slug, []);
  }, [missing, slug, onLaid]);
  // Short steps are the recipe's quick steps, picked through the cook's choices like the full ones.
  const recipe = useMemo(() => {
    if (loaded.kind !== 'ready') return undefined;
    const r = loaded.value;
    return applyPicks(steps === 'short' && r.quickSteps?.length ? { ...r, steps: r.quickSteps } : r, picks);
  }, [loaded, steps, picks]);
  const laidOut = useCallback((sides: Side[]) => onLaid(slug, sides), [onLaid, slug]);
  if (!recipe) return null;
  // A new key starts the fitting over whenever what goes on the card changes.
  return <CardsFor key={`${size}|${steps}|${scale}|${JSON.stringify(picks)}`} recipe={recipe} scale={scale} size={size} onLaid={laidOut} />;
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
 * One recipe's sides. The blocks are laid out, unseen, on a card of the chosen size and dealt
 * onto sides. A recipe that needs more than a card's two sides tries smaller type, down to the
 * size's smallest readable one, and keeps the largest type that needs the fewest cards.
 */
function CardsFor({
  recipe,
  scale,
  size,
  onLaid,
}: {
  recipe: Recipe;
  scale: number;
  size: CardSize;
  onLaid: (sides: Side[]) => void;
}) {
  const blocks = useMemo(() => blocksOf(recipe, scale), [recipe, scale]);
  const levels = useMemo(() => fits(size), [size]);
  const measure = useRef<HTMLDivElement>(null);
  const [fontsReady, setFontsReady] = useState(!document.fonts);
  const [level, setLevel] = useState(0);
  const tries = useRef<{ fit: number; dealt: number[][] }[]>([]);
  const report = useRef(onLaid);
  report.current = onLaid;

  useLayoutEffect(() => {
    // The card's hand-written title font may still be on its way; measure once it lands.
    let live = true;
    document.fonts?.ready.then(() => live && setFontsReady(true));
    return () => {
      live = false;
    };
  }, []);

  useLayoutEffect(() => {
    const root = measure.current;
    if (!fontsReady || !root) return;
    const [firstBody, restBody, flow] = root.querySelectorAll<HTMLElement>('[data-measure]');
    const heights: Block[] = [...flow.children].map((el, i) => ({
      height: el.getBoundingClientRect().height,
      keepWithNext: blocks[i].keepWithNext,
    }));
    const dealt = dealCards(heights, firstBody.clientHeight, restBody.clientHeight);
    tries.current.push({ fit: levels[level], dealt });
    if (cardsFor(dealt.length) > 1 && level < levels.length - 1) {
      setLevel(level + 1);
      return;
    }
    const fewest = Math.min(...tries.current.map((t) => cardsFor(t.dealt.length)));
    const best = tries.current.find((t) => cardsFor(t.dealt.length) === fewest)!;
    report.current(best.dealt.map((indexes, n) => ({ key: `${recipe.slug}/${n}`, node: side(indexes, n, best.dealt.length, best.fit) })));
  }, [fontsReady, level, blocks, levels]);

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

  const fitStyle = (fit: number) => ({ '--fit': fit }) as CSSProperties;

  function side(indexes: number[], n: number, total: number, fit: number) {
    const back = n % 2 === 1;
    const more = n + 1 < total;
    const foot = more ? (back ? 'continued on the next card' : 'continued on the back') : '';
    const cardNote = total > 2 ? `card ${Math.floor(n / 2) + 1} of ${cardsFor(total)}` : '';
    const words = [cardNote, foot].filter(Boolean).join(' · ');
    return (
      <section
        className={`pcard ${back ? 'pcard--back' : ''}`}
        style={fitStyle(fit)}
        aria-label={`${recipe.title}, ${back ? 'back' : 'front'}${total > 2 ? ` of card ${Math.floor(n / 2) + 1}` : ''}`}
      >
        {head(n === 0)}
        <div className="pcard__body">
          {indexes.map((i) => (
            <div key={i}>{blocks[i].node}</div>
          ))}
        </div>
        {words && <footer className="pcard__foot">{words}</footer>}
      </section>
    );
  }

  return createPortal(
    <div ref={measure} className={`print-measure print-sheet--${size}`} style={fitStyle(levels[level])} aria-hidden>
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
    // Kept out of the preview, which a phone shrinks, so it measures at true size.
    document.body,
  );
}
