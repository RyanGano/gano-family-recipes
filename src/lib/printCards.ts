/**
 * Printed recipe cards: a recipe's ingredients and directions laid out on real-size index
 * cards, so a few fit on a letter page and can be cut out. A recipe too long for one card
 * carries on to a second, the way a family card says "(over)".
 */

/** Index card sizes, by their inches. Both are printed landscape, stacked down a letter page. */
export const CARD_SIZES = {
  '4x6': { label: '4 × 6 card', perPage: 2 },
  '3x5': { label: '3 × 5 card', perPage: 3 },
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
