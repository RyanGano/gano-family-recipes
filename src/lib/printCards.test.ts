// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { dealCards, fits, foldsSideways, heightOf, pageGap, PAGE_ROOM, pairs, sheets, toCards, type CardSize, type PrintCard } from './printCards';
import { href, parseRoute } from './route';

describe('dealCards', () => {
  it('keeps a recipe that fits on one card', () => {
    expect(dealCards([{ height: 20 }, { height: 30 }, { height: 40 }], 100, 120)).toEqual([[0, 1, 2]]);
  });

  it('carries on to more cards, with the room a card after the first has', () => {
    const blocks = [{ height: 60 }, { height: 50 }, { height: 70 }, { height: 50 }, { height: 60 }];
    expect(dealCards(blocks, 100, 120)).toEqual([[0], [1, 2], [3, 4]]);
  });

  it('moves a heading to the next card rather than leave it at the bottom alone', () => {
    const blocks = [{ height: 80 }, { height: 10, keepWithNext: true }, { height: 30 }];
    expect(dealCards(blocks, 100, 100)).toEqual([[0], [1, 2]]);
  });

  it('keeps a heading and a subheading under it with the first line they head', () => {
    const blocks = [{ height: 70 }, { height: 10, keepWithNext: true }, { height: 10, keepWithNext: true }, { height: 20 }];
    expect(dealCards(blocks, 100, 100)).toEqual([[0], [1, 2, 3]]);
  });

  it('gives a block taller than a card a card of its own', () => {
    expect(dealCards([{ height: 50 }, { height: 300 }, { height: 20 }], 100, 100)).toEqual([[0], [1], [2]]);
  });
});

describe('pairs', () => {
  it('sets a list in rows of two', () => {
    expect(pairs(['a', 'b', 'c'])).toEqual([['a', 'b'], ['c']]);
  });
});

describe('print route', () => {
  it('reads one or more recipes from the path, each once', () => {
    expect(parseRoute('/print/sugar-cookies/fudge/sugar-cookies')).toEqual({
      kind: 'print',
      recipes: [
        { slug: 'sugar-cookies', copies: 1 },
        { slug: 'fudge', copies: 1 },
      ],
    });
  });

  it('reads how many copies of each recipe', () => {
    expect(parseRoute('/print/sugar-cookies~3/fudge')).toEqual({
      kind: 'print',
      recipes: [
        { slug: 'sugar-cookies', copies: 3 },
        { slug: 'fudge', copies: 1 },
      ],
    });
  });

  it('keeps a hand-typed copy count between 1 and 30', () => {
    expect(parseRoute('/print/fudge~0/mints~500')).toEqual({
      kind: 'print',
      recipes: [
        { slug: 'fudge', copies: 1 },
        { slug: 'mints', copies: 30 },
      ],
    });
  });

  it('writes the path back', () => {
    expect(
      href({
        kind: 'print',
        recipes: [
          { slug: 'sugar-cookies', copies: 3 },
          { slug: 'fudge', copies: 1 },
        ],
      }),
    ).toBe('/print/sugar-cookies~3/fudge');
  });

  it('sends a bare /print to the recipe box', () => {
    expect(parseRoute('/print')).toEqual({ kind: 'box' });
  });
});

describe('front and back pages', () => {
  /** Each recipe as one card: its front side and its back side. */
  const recipes = (n: number) => Array.from({ length: n }, (_, i) => toCards([`front ${i + 1}`, `back ${i + 1}`])[0]);
  const front = (c: PrintCard<string>) => (c.kind === 'single' ? c.front : `${c.cover} (folded)`);
  const back = (c: PrintCard<string>) => (c.kind === 'single' ? c.back : `${c.inside} / ${c.below} (folded)`);
  const pages = (cards: PrintCard<string>[], size: CardSize) =>
    sheets(cards, size).flatMap((page) => [page.map(front), page.map(back)]);
  const folded = (name: string) => toCards([`${name}1`, `${name}2`, `${name}3`], true)[0];

  it('prints one recipe as a page of its front and a page of its back', () => {
    expect(pages(recipes(1), '3x5')).toEqual([['front 1'], ['back 1']]);
  });

  it('puts three recipes on one page of fronts and one of backs', () => {
    expect(pages(recipes(3), '3x5')).toEqual([
      ['front 1', 'front 2', 'front 3'],
      ['back 1', 'back 2', 'back 3'],
    ]);
  });

  it('prints seven recipes as six pages, fronts then backs, three to a page', () => {
    expect(pages(recipes(7), '3x5')).toEqual([
      ['front 1', 'front 2', 'front 3'],
      ['back 1', 'back 2', 'back 3'],
      ['front 4', 'front 5', 'front 6'],
      ['back 4', 'back 5', 'back 6'],
      ['front 7'],
      ['back 7'],
    ]);
  });

  it('leaves the back blank for a recipe that fits on the front', () => {
    expect(toCards(['front'])).toEqual([{ kind: 'single', front: 'front', back: undefined }]);
  });

  it('makes a long recipe one folded card: cover, then the inside top and bottom', () => {
    expect(toCards(['cover', 'top', 'bottom'], true)).toEqual([{ kind: 'folded', cover: 'cover', inside: 'top', below: 'bottom' }]);
  });

  it('fits two recipes on a 4 × 6 page', () => {
    expect(pages(recipes(3), '4x6')).toEqual([['front 1', 'front 2'], ['back 1', 'back 2'], ['front 3'], ['back 3']]);
  });

  it('turns a folded 3 × 5 sideways, so two share a page', () => {
    expect(foldsSideways('3x5')).toBe(true);
    expect(pages([folded('A'), folded('B'), folded('C')], '3x5')).toEqual([
      ['A1 (folded)', 'B1 (folded)'],
      ['A2 / A3 (folded)', 'B2 / B3 (folded)'],
      ['C1 (folded)'],
      ['C2 / C3 (folded)'],
    ]);
  });

  it('fits a single 3 × 5 under a sideways folded one', () => {
    expect(pages([folded('A'), ...recipes(2)], '3x5')).toEqual([
      ['A1 (folded)', 'front 1'],
      ['A2 / A3 (folded)', 'back 1'],
      ['front 2'],
      ['back 2'],
    ]);
  });

  it('keeps a folded 4 × 6 upright, too wide to turn, on a page of its own', () => {
    expect(foldsSideways('4x6')).toBe(false);
    expect(pages([folded('A'), ...recipes(1)], '4x6')).toEqual([['A1 (folded)'], ['A2 / A3 (folded)'], ['front 1'], ['back 1']]);
  });

  it('fills a gap a folded card left with a later single card', () => {
    expect(pages([...recipes(2), folded('A'), ...recipes(1).map((c) => ({ ...c, front: 'front 3', back: 'back 3' }))], '3x5')).toEqual([
      ['front 1', 'front 2', 'front 3'],
      ['back 1', 'back 2', 'back 3'],
      ['A1 (folded)'],
      ['A2 / A3 (folded)'],
    ]);
  });
});

describe('page room', () => {
  const single = toCards(['f', 'b'])[0];
  const folded = toCards(['c', 'i', 'b'], true)[0];
  const stands = (page: PrintCard<string>[], size: CardSize) =>
    page.reduce((sum, c) => sum + heightOf(c, size), 0) + pageGap(page, size) * (page.length - 1);

  it('never stands cards taller than fits inside half-inch print margins', () => {
    expect(PAGE_ROOM).toBe(10);
    for (const size of ['3x5', '4x6'] as CardSize[]) {
      for (const page of sheets([folded, single, folded, single, single, folded, single, single, single], size)) {
        expect(stands(page, size)).toBeLessThanOrEqual(10);
      }
    }
  });

  it('leaves a gap between cards where there is room', () => {
    expect(pageGap([single, single, single], '3x5')).toBe(0.2);
    expect(pageGap([folded, single], '3x5')).toBe(0.2);
  });

  it('sets two sideways folded 3 × 5s edge to edge, sharing a cut line', () => {
    expect(pageGap([folded, folded], '3x5')).toBe(0);
  });
});

describe('fits', () => {
  it('shrinks the type no smaller than the card size allows', () => {
    expect(fits('4x6')[0]).toBe(1);
    expect(Math.min(...fits('4x6'))).toBeGreaterThanOrEqual(0.85);
    expect(Math.min(...fits('3x5'))).toBeGreaterThanOrEqual(0.88);
  });
});
