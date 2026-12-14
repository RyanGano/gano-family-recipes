/**
 * Printed recipe cards: a recipe's ingredients and directions laid out on real-size index
 * cards, front and back, so a few fit on a letter page and can be cut out. Pages come in
 * pairs, a page of fronts then a page of their backs, for a printer set to print both sides.
 */

/** Index card sizes, by their inches. Both are printed landscape, stacked down a letter page. */
export const CARD_SIZES = {
  '4x6': { label: '4 × 6 card', perPage: 2, minFit: 0.85 },
  '3x5': { label: '3 × 5 card', perPage: 3, minFit: 0.88 },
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
 * recipe's title), `rest` the room on each card after it. Returns the block indexes on each
 * card. A heading that would sit alone at the bottom of a card moves to the next one; a block
 * taller than a whole card still gets a card of its own rather than vanishing.
 */
export function dealCards(blocks: Block[], first: number, rest: number): number[][] {
  const cards: number[][] = [[]];
  let room = first;
  const fresh = () => {
    cards.push([]);
    room = rest;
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

/** The number of index cards a recipe's sides take: two sides to a card. */
export const cardsFor = (sides: number) => Math.ceil(sides / 2);

/** One printed card: its front, and its back, which is blank for a recipe that fits on the front. */
export interface PrintCard<T> {
  front: T;
  back?: T;
}

/** Folds a recipe's sides into cards: sides 1 and 2 are the first card's front and back, and so on. */
export function toCards<T>(sides: T[]): PrintCard<T>[] {
  const cards: PrintCard<T>[] = [];
  for (let i = 0; i < sides.length; i += 2) cards.push({ front: sides[i], back: sides[i + 1] });
  return cards;
}

/**
 * Deals cards onto pairs of pages: a page of up to `perPage` fronts, then a page of the same
 * cards' backs in the same places, so printing both sides (flipped on the long edge) puts
 * each back behind its front.
 */
export function sheets<T>(cards: PrintCard<T>[], perPage: number): PrintCard<T>[][] {
  const out: PrintCard<T>[][] = [];
  for (let i = 0; i < cards.length; i += perPage) out.push(cards.slice(i, i + perPage));
  return out;
}
