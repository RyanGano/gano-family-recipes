/**
 * Printed recipe cards: a recipe's ingredients and directions laid out on real-size index
 * cards, front and back, so a few fit on a letter page and can be cut out. Pages come in
 * pairs, a page of fronts then a page of their backs, for a printer set to print both sides.
 *
 * A recipe too long for one card's two sides prints as a folded card: a double-height piece
 * folded in half across the middle. Its cover is printed upside down on the top half of the
 * front, so it reads right way up once folded; inside, the whole double height is the
 * recipe's, read top to bottom when the cover is lifted.
 */

/** Index card sizes, by their inches. Both are printed landscape, stacked down a letter page. */
export const CARD_SIZES = {
  '4x6': { label: '4 × 6 card', perPage: 2, minFit: 0.85, width: 6, height: 4 },
  '3x5': { label: '3 × 5 card', perPage: 3, minFit: 0.88, width: 5, height: 3 },
} as const;

export type CardSize = keyof typeof CARD_SIZES;

/** Which steps go on the card: the recipe's fewer, fuller ones for a cook who knows the way, or every step. */
export type CardSteps = 'short' | 'full';

export const parseCardSteps = (raw: unknown): CardSteps | undefined => (raw === 'short' || raw === 'full' ? raw : undefined);

export const parseCardSize = (raw: unknown): CardSize | undefined =>
  typeof raw === 'string' && raw in CARD_SIZES ? (raw as CardSize) : undefined;

/** One piece of a card that is never split: a heading, a row of ingredients, a step. */
export interface Block {
  /** Height in pixels, as measured on the card. */
  height: number;
  /** A heading: kept on the same card as the block after it. */
  keepWithNext?: boolean;
}

/**
 * Deals blocks out onto cards in order. `first` is the room on the first card (it carries the
 * recipe's title), `rest` the room on each card after it, or a function of the card's number
 * (1 for the second card) where the room differs. Returns the block indexes on each card. A
 * heading that would sit alone at the bottom of a card moves to the next one; a block taller
 * than a whole card still gets a card of its own rather than vanishing.
 */
export function dealCards(blocks: Block[], first: number, rest: number | ((card: number) => number)): number[][] {
  const cards: number[][] = [[]];
  let room = first;
  const fresh = () => {
    cards.push([]);
    room = typeof rest === 'number' ? rest : rest(cards.length - 1);
  };
  blocks.forEach((block, i) => {
    const card = cards[cards.length - 1];
    // A heading, any headings right under it, and the first line they head go together.
    let needs = block.height;
    for (let j = i; blocks[j]?.keepWithNext && blocks[j + 1]; j++) needs += blocks[j + 1].height;
    if (card.length > 0 && needs > room) fresh();
    cards[cards.length - 1].push(i);
    room -= block.height;
  });
  return cards;
}

/** Pairs a list up into rows of two, for ingredients set in two columns. */
export function pairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return rows;
}

/**
 * How much smaller than normal the type may go to fit a recipe on fewer cards: 1 is normal.
 * The smallest is the size's `minFit`, which keeps the type readable (about 7pt on a 3 × 5).
 */
export function fits(size: CardSize): number[] {
  const out: number[] = [];
  for (let f = 1; f >= CARD_SIZES[size].minFit - 1e-9; f -= 0.03) out.push(Math.round(f * 100) / 100);
  return out;
}

/**
 * One printed card. A single card has a front and a back, blank for a recipe that fits on the
 * front. A folded card has a cover, the inside's top half and the inside's bottom half.
 */
export type PrintCard<T> = { kind: 'single'; front: T; back?: T } | { kind: 'folded'; cover: T; inside?: T; below?: T };

/** The panels of a folded card, in reading order: cover, inside top, inside bottom. */
export const FOLDED_PANELS = 3;

/** Whether a panel of a folded recipe is an inside bottom half, which needs no title over it. */
export const isBelowFold = (panel: number) => panel % FOLDED_PANELS === 2;

/**
 * Turns a recipe's sides into cards. Single cards take the sides two at a time, front and back;
 * folded cards three at a time, cover, inside top and inside bottom.
 */
export function toCards<T>(sides: T[], folded = false): PrintCard<T>[] {
  const cards: PrintCard<T>[] = [];
  if (folded) {
    for (let i = 0; i < sides.length; i += FOLDED_PANELS) cards.push({ kind: 'folded', cover: sides[i], inside: sides[i + 1], below: sides[i + 2] });
  } else {
    for (let i = 0; i < sides.length; i += 2) cards.push({ kind: 'single', front: sides[i], back: sides[i + 1] });
  }
  return cards;
}

/**
 * The letter page, in inches, and the gap left between cards. `margin` is the most the print
 * dialog may take off each edge: the cards on a page never stand taller than what is left
 * (10 inches), whatever margins the dialog is set to, up to half an inch. A page that goes
 * over the margins the browser prints with is split across two sheets, and the backs no
 * longer line up behind the fronts.
 */
export const PAGE = { width: 8.5, height: 11, margin: 0.5, gap: 0.2 };

/** How tall the cards on a page may stand, in inches. */
export const PAGE_ROOM = PAGE.height - PAGE.margin * 2;

/**
 * Whether a folded card of this size prints sideways: turned a quarter turn, it is as tall as
 * the card is wide, so two fit down a page. A folded 3 × 5 (5 × 6) fits sideways; a folded
 * 4 × 6 (6 × 8) would be 8 inches wide, too wide for the page, so it prints upright.
 */
export const foldsSideways = (size: CardSize) => CARD_SIZES[size].height * 2 <= PAGE.width - PAGE.margin * 2;

/** How tall a card stands on the page, in inches. */
export function heightOf(card: PrintCard<unknown>, size: CardSize): number {
  const { width, height } = CARD_SIZES[size];
  if (card.kind === 'single') return height;
  return foldsSideways(size) ? width : height * 2;
}

/**
 * Deals cards onto pairs of pages: a page of fronts stacked down the page, then a page of the
 * same cards' backs in the same places, so printing both sides (flipped on the long edge) puts
 * each back behind its front. Each card goes on the first page with room for it, so a single
 * card can fill a gap a folded one left on an earlier page.
 */
export function sheets<T>(cards: PrintCard<T>[], size: CardSize): PrintCard<T>[][] {
  const pages: PrintCard<T>[][] = [];
  const used: number[] = [];
  for (const card of cards) {
    const tall = heightOf(card, size);
    // Cards may stand edge to edge, sharing a cut line, when there is no room for gaps.
    const at = used.findIndex((n) => n + tall <= PAGE_ROOM + 1e-9);
    if (at === -1) {
      pages.push([card]);
      used.push(tall);
    } else {
      pages[at].push(card);
      used[at] += tall;
    }
  }
  return pages;
}

/**
 * The gap between the cards on a page, in inches: `PAGE.gap` where there is room for it, else
 * none, the cards sharing their cut lines (two sideways folded 3 × 5s fill the 10 inches).
 */
export function pageGap(page: PrintCard<unknown>[], size: CardSize): number {
  const tall = page.reduce((sum, card) => sum + heightOf(card, size), 0);
  return tall + PAGE.gap * (page.length - 1) <= PAGE_ROOM + 1e-9 ? PAGE.gap : 0;
}
