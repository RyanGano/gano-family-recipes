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
  dealCards,
  fits,
  foldsSideways,
  FOLDED_PANELS,
  pageGap,
  isBelowFold,
  pairs,
  parseCardSize,
  parseCardSteps,
  sheets,
  toCards,
  type Block,
  type CardSize,
  type CardSteps,
  type PrintCard,
} from '../lib/printCards';
import { Amount } from './Amount';

/** One printed side of a card (or panel of a folded card), ready to place on a page. */
interface Side {
  key: string;
  node: ReactNode;
}

/** A recipe laid out: its sides, and whether they make a folded card. */
interface Laid {
  sides: Side[];
  folded: boolean;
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
  const [laid, setLaid] = useState<Record<string, Laid>>({});
  const onLaid = useCallback((slug: string, layout: Laid) => setLaid((l) => ({ ...l, [slug]: layout })), []);
  // Copies of a recipe sit next to each other, a long recipe's cards kept in order within each copy.
  const cards = recipes.flatMap(({ slug, copies }) =>
    Array.from({ length: copies }, (_, c) =>
      toCards(
        (laid[slug]?.sides ?? []).map((side) => ({ ...side, key: `${side.key}#${c}` })),
        laid[slug]?.folded,
      ),
    ).flat(),
  );
  const pages = sheets(cards, size);
  const sideways = foldsSideways(size);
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
            flipping on the long edge, then cut along the dashed lines. A recipe too long for one card prints as a folded card,
            twice as tall: fold it in half along the dotted line, title outside, and lift the cover to read the rest.
            {sideways && ' Folded cards print sideways, two to a page.'}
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
              const layout = laid[slug];
              const folds = layout?.folded ? Math.ceil(layout.sides.length / FOLDED_PANELS) : 0;
              return (
                <li key={slug}>
                  <span>
                    {titleOf(slug)}
                    {folds === 1 && <span className="print-controls__note"> · folded card</span>}
                    {folds > 1 && <span className="print-controls__note"> · {folds} folded cards</span>}
                    {layout?.sides.length === 0 && <span className="print-controls__note"> · not in the recipe box</span>}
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
            <div className="print-paper" style={{ gap: `${pageGap(page, size)}in` }} aria-label={`Page ${n * 2 + 1}: card fronts`}>
              <p className="print-paper__label">Page {n * 2 + 1} · fronts</p>
              {page.map((card) => (
                <Fragment key={keyOf(card)}>{frontOf(card, sideways)}</Fragment>
              ))}
            </div>
            <div className="print-paper" style={{ gap: `${pageGap(page, size)}in` }} aria-label={`Page ${n * 2 + 2}: card backs`}>
              <p className="print-paper__label">Page {n * 2 + 2} · backs</p>
              {page.map((card) => (
                <Fragment key={keyOf(card)}>{backOf(card, sideways)}</Fragment>
              ))}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

const keyOf = (card: PrintCard<Side>) => (card.kind === 'single' ? card.front.key : card.cover.key);

const blank = (label: string) => <section className="pcard pcard--back" aria-label={label} />;

/**
 * A folded card turned sideways on the page: a quarter turn one way on the fronts, the other
 * way on the backs. Turning the sheet over on its long edge mirrors it, which turns the inside
 * back round to sit behind the cover.
 */
function turned(piece: ReactNode, side: 'out' | 'in', sideways: boolean): ReactNode {
  return sideways ? <div className={`pfold-turn pfold-turn--${side}`}>{piece}</div> : piece;
}

/** What goes on the page of fronts: a card's front, or a folded card's outside with its cover upside down on top. */
function frontOf(card: PrintCard<Side>, sideways: boolean): ReactNode {
  if (card.kind === 'single') return card.front.node;
  return turned(
    <div className="pfold" aria-label="Folded card, outside">
      <div className="pfold__cover">{card.cover.node}</div>
      <div className="pfold__half" />
    </div>,
    'out',
    sideways,
  );
}

/** What goes behind it on the page of backs, in the same place: a card's back, or a folded card's inside. */
function backOf(card: PrintCard<Side>, sideways: boolean): ReactNode {
  if (card.kind === 'single') return card.back?.node ?? blank('Blank back');
  return turned(
    <div className="pfold pfold--inside" aria-label="Folded card, inside">
      {card.inside?.node ?? blank('Blank inside')}
      {card.below?.node ?? blank('Blank inside')}
    </div>,
    'in',
    sideways,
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
  onLaid: (slug: string, layout: Laid) => void;
}) {
  const loaded = useRecipe(slug);
  const [picks] = usePicks(slug);
  const [scale] = useScale(slug);
  const missing = loaded.kind === 'missing';
  useLayoutEffect(() => {
    if (missing) onLaid(slug, { sides: [], folded: false });
  }, [missing, slug, onLaid]);
  // Short steps are the recipe's quick steps, picked through the cook's choices like the full ones.
  const recipe = useMemo(() => {
    if (loaded.kind !== 'ready') return undefined;
    const r = loaded.value;
    return applyPicks(steps === 'short' && r.quickSteps?.length ? { ...r, steps: r.quickSteps } : r, picks);
  }, [loaded, steps, picks]);
  const laidOut = useCallback((layout: Laid) => onLaid(slug, layout), [onLaid, slug]);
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
 * onto sides. A recipe that needs more than a card's two sides first tries smaller type, down
 * to the size's smallest readable one. If it still needs more, it becomes a folded card, whose
 * cover and double-height inside hold more, at the largest type that needs the fewest cards.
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
  onLaid: (layout: Laid) => void;
}) {
  const blocks = useMemo(() => blocksOf(recipe, scale), [recipe, scale]);
  const levels = useMemo(() => fits(size), [size]);
  const measure = useRef<HTMLDivElement>(null);
  const [fontsReady, setFontsReady] = useState(!document.fonts);
  const [attempt, setAttempt] = useState<{ folded: boolean; level: number }>({ folded: false, level: 0 });
  const folds = useRef<{ fit: number; dealt: number[][] }[]>([]);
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
    const { folded, level } = attempt;
    const [firstBody, restBody, fullBody, flow] = root.querySelectorAll<HTMLElement>('[data-measure]');
    const heights: Block[] = [...flow.children].map((el, i) => ({
      height: el.getBoundingClientRect().height,
      keepWithNext: blocks[i].keepWithNext,
    }));
    const fit = levels[level];
    const laidOut = (dealt: number[][], asFolded: boolean, at: number) =>
      report.current({
        folded: asFolded,
        sides: dealt.map((indexes, n) => ({ key: `${recipe.slug}/${n}`, node: side(indexes, n, dealt.length, at, asFolded) })),
      });

    if (!folded) {
      const dealt = dealCards(heights, firstBody.clientHeight, restBody.clientHeight);
      if (dealt.length <= 2) laidOut(dealt, false, fit);
      else if (level < levels.length - 1) setAttempt({ folded: false, level: level + 1 });
      else setAttempt({ folded: true, level: 0 });
      return;
    }
    // Inside a folded card, the bottom half has no title over it, so it holds more.
    const dealt = dealCards(heights, firstBody.clientHeight, (n) => (isBelowFold(n) ? fullBody.clientHeight : restBody.clientHeight));
    folds.current.push({ fit, dealt });
    if (dealt.length > FOLDED_PANELS && level < levels.length - 1) {
      setAttempt({ folded: true, level: level + 1 });
      return;
    }
    const cardsOf = (t: { dealt: number[][] }) => Math.ceil(t.dealt.length / FOLDED_PANELS);
    const fewest = Math.min(...folds.current.map(cardsOf));
    const best = folds.current.find((t) => cardsOf(t) === fewest)!;
    laidOut(best.dealt, true, best.fit);
  }, [fontsReady, attempt, blocks, levels]);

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

  function side(indexes: number[], n: number, total: number, fit: number, folded: boolean) {
    const per = folded ? FOLDED_PANELS : 2;
    const card = Math.floor(n / per) + 1;
    const cards = Math.ceil(total / per);
    const at = n % per;
    const more = n + 1 < total;
    const below = folded && isBelowFold(n);
    const foot = !more ? '' : at === per - 1 ? 'continued on the next card' : folded ? (at === 0 ? 'continued inside' : '') : 'continued on the back';
    const words = [cards > 1 ? `card ${card} of ${cards}` : '', foot].filter(Boolean).join(' · ');
    const part = folded ? ['cover', 'inside, top', 'inside, bottom'][at] : at === 0 ? 'front' : 'back';
    return (
      <section
        className={`pcard ${at > 0 ? 'pcard--back' : ''} ${folded ? 'pcard--panel' : ''}`}
        style={fitStyle(fit)}
        aria-label={`${recipe.title}, ${part}${cards > 1 ? ` of card ${card}` : ''}`}
      >
        {!below && head(n === 0)}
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
    <div ref={measure} className={`print-measure print-sheet--${size}`} style={fitStyle(levels[attempt.level])} aria-hidden>
      <section className="pcard">
        {head(true)}
        <div className="pcard__body" data-measure />
      </section>
      <section className="pcard">
        {head(false)}
        <div className="pcard__body" data-measure />
      </section>
      <section className="pcard">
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
