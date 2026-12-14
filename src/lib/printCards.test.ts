// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { dealCards, fits, pairs, sheets, toCards } from './printCards';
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
  const pages = (n: number, perPage: number) =>
    sheets(recipes(n), perPage).flatMap((page) => [page.map((c) => c.front), page.map((c) => c.back)]);

  it('prints one recipe as a page of its front and a page of its back', () => {
    expect(pages(1, 3)).toEqual([['front 1'], ['back 1']]);
  });

  it('puts three recipes on one page of fronts and one of backs', () => {
    expect(pages(3, 3)).toEqual([
      ['front 1', 'front 2', 'front 3'],
      ['back 1', 'back 2', 'back 3'],
    ]);
  });

  it('prints seven recipes as six pages, fronts then backs, three to a page', () => {
    expect(pages(7, 3)).toEqual([
      ['front 1', 'front 2', 'front 3'],
      ['back 1', 'back 2', 'back 3'],
      ['front 4', 'front 5', 'front 6'],
      ['back 4', 'back 5', 'back 6'],
      ['front 7'],
      ['back 7'],
    ]);
  });

  it('leaves the back blank for a recipe that fits on the front', () => {
    expect(toCards(['front'])).toEqual([{ front: 'front', back: undefined }]);
  });

  it('gives a recipe too long for one card a second card', () => {
    expect(toCards(['a', 'b', 'c'])).toEqual([
      { front: 'a', back: 'b' },
      { front: 'c', back: undefined },
    ]);
  });
});

describe('fits', () => {
  it('shrinks the type no smaller than the card size allows', () => {
    expect(fits('4x6')[0]).toBe(1);
    expect(Math.min(...fits('4x6'))).toBeGreaterThanOrEqual(0.85);
    expect(Math.min(...fits('3x5'))).toBeGreaterThanOrEqual(0.88);
  });
});
