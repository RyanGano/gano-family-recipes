// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { href, parseRoute, type Route } from '../route';
import { previewRecipe, type Submission } from './api';
import { allRecipes } from '../../api/recipes';

describe('share routes', () => {
  const cases: [string, Route][] = [
    ['/share', { kind: 'share-start' }],
    ['/share/abc123', { kind: 'share', id: 'abc123' }],
    ['/share/abc123/cook/3', { kind: 'share-cook', id: 'abc123', step: 3 }],
    ['/mine', { kind: 'mine' }],
    ['/admin', { kind: 'admin' }],
    ['/admin/abc123', { kind: 'admin-item', id: 'abc123' }],
    ['/admin/abc123/cook/0', { kind: 'admin-cook', id: 'abc123', step: 0 }],
  ];

  it.each(cases)('reads %s', (path, route) => {
    expect(parseRoute(path)).toEqual(route);
  });

  it.each(cases)('writes %s back', (path, route) => {
    expect(href(route)).toBe(path);
  });

  it('treats a bad cook step as the gather screen', () => {
    expect(parseRoute('/share/abc123/cook/nope')).toEqual({ kind: 'share-cook', id: 'abc123', step: 0 });
  });
});

describe('previewRecipe', () => {
  const draft = { ...allRecipes[0], photos: undefined };
  const submission = (over: Partial<Submission> = {}) =>
    ({
      draft,
      cardPhotosOnRecipe: false,
      dishPhotoOnRecipe: true,
      photos: [
        { id: 'c1', role: 'card', url: 'https://api.test/c1' },
        { id: 'd1', role: 'dish', url: 'https://api.test/d1' },
      ],
      ...over,
    }) as Submission;

  it('shows the dish photo and leaves the card off by default', () => {
    expect(previewRecipe(submission())?.photos).toEqual([{ src: 'https://api.test/d1', caption: 'The finished dish' }]);
  });

  it('adds the card pages when the admin ticks them', () => {
    expect(previewRecipe(submission(), { cardPhotos: true, dishPhoto: false })?.photos).toEqual([
      { src: 'https://api.test/c1', caption: 'The recipe card, page 1' },
    ]);
  });

  it('has nothing to show before there is a draft', () => {
    expect(previewRecipe(submission({ draft: null }))).toBeUndefined();
  });
});
