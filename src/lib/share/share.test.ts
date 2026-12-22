// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { href, parseRoute, type Route } from '../route';
import { ApiError, call, previewRecipe, type Submission } from './api';
import { allRecipes } from '../../api/recipes';

describe('share routes', () => {
  const cases: [string, Route][] = [
    ['/share', { kind: 'share-start' }],
    ['/share/recipe', { kind: 'share-recipe' }],
    ['/share/meal', { kind: 'share-meal-start' }],
    ['/share/meal/abcdefghij', { kind: 'share-meal', id: 'abcdefghij' }],
    ['/share/meal/abcdefghij/salsa', { kind: 'share-meal', id: 'abcdefghij', dish: 'salsa' }],
    ['/share/meal/abcdefghij/salsa/recipe', { kind: 'share-dish', meal: 'abcdefghij', dish: 'salsa' }],
    ['/admin/meal/abcdefghij', { kind: 'admin-meal', id: 'abcdefghij' }],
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

describe('reaching the server', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const brokenReply = () => ({ ok: true, status: 200, text: () => Promise.reject(new TypeError('Failed to fetch')) }) as unknown as Response;

  it('tries a read again when the reply breaks off, and returns the second reply', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(brokenReply())
      .mockResolvedValueOnce({ ok: true, status: 200, text: () => Promise.resolve('{"id":"abc"}') } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);
    const result = call<{ id: string }>('GET', '/api/recipes/submissions/abc', undefined, {});
    await vi.runAllTimersAsync();
    expect(await result).toEqual({ id: 'abc' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('gives a plain message, not the browser error, when the server stays out of reach', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(brokenReply()));
    const result = call('GET', '/api/recipes/mine', undefined, {}).catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    const error = (await result) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe("We couldn't reach the server. Check your connection and try again.");
  });

  it('sends a change only once, so it is never made twice', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(call('POST', '/api/recipes/submissions/abc/answers', { answers: [] }, {})).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
