// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { dealCards, pairs } from './printCards';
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
    expect(parseRoute('/print/sugar-cookies/fudge/sugar-cookies')).toEqual({ kind: 'print', slugs: ['sugar-cookies', 'fudge'] });
  });

  it('writes the path back', () => {
    expect(href({ kind: 'print', slugs: ['sugar-cookies', 'fudge'] })).toBe('/print/sugar-cookies/fudge');
  });

  it('sends a bare /print to the recipe box', () => {
    expect(parseRoute('/print')).toEqual({ kind: 'box' });
  });
});
