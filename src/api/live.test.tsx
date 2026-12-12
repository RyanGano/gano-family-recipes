// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkForChanges, getRecipe, listRecipes, onRecipesChanged, setRecipeSource } from '.';
import { allRecipes } from './recipes';
import { useRecipeList } from '../lib/useRecipes';
import type { Recipe } from './types';

const fudge = allRecipes.find((r) => r.slug === 'chocolate-fudge')!;
const cookies = allRecipes.find((r) => r.slug === 'sugar-cookies')!;

let served: Recipe[] | Error;
const source = vi.fn(async () => {
  if (served instanceof Error) throw served;
  return served;
});

beforeEach(() => {
  served = [fudge];
  source.mockClear();
  setRecipeSource(source);
});
afterEach(cleanup);
afterAll(() => setRecipeSource(async () => allRecipes));

function Titles() {
  const list = useRecipeList();
  return <p>{list.kind === 'ready' ? list.value.map((r) => r.title).join(', ') : 'loading'}</p>;
}

describe('the box, fetched rather than bundled', () => {
  it('serves what the source serves', async () => {
    expect((await listRecipes()).map((r) => r.slug)).toEqual(['chocolate-fudge']);
    expect((await getRecipe('chocolate-fudge'))?.title).toBe(fudge.title);
    expect(await getRecipe('sugar-cookies')).toBeUndefined();
  });

  it('tells listeners when a recipe is added, and serves it from then on', async () => {
    await listRecipes();
    const heard = vi.fn();
    const stop = onRecipesChanged(heard);
    served = [fudge, cookies];
    await checkForChanges(true);
    stop();
    expect(heard).toHaveBeenCalledTimes(1);
    expect((await getRecipe('sugar-cookies'))?.title).toBe(cookies.title);
  });

  it('stays quiet when nothing changed', async () => {
    await listRecipes();
    const heard = vi.fn();
    const stop = onRecipesChanged(heard);
    await checkForChanges(true);
    stop();
    expect(heard).not.toHaveBeenCalled();
  });

  it('keeps the box it has when a check fails', async () => {
    await listRecipes();
    served = new Error('offline');
    await checkForChanges(true);
    expect((await listRecipes()).map((r) => r.slug)).toEqual(['chocolate-fudge']);
  });

  it('loads once a first load that failed can be tried again', async () => {
    served = new Error('offline');
    await expect(listRecipes()).rejects.toThrow('offline');
    served = [fudge];
    expect((await listRecipes()).map((r) => r.slug)).toEqual(['chocolate-fudge']);
  });

  it('shows a recipe added while the page is open when the page comes back into view', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      render(<Titles />);
      expect(await screen.findByText(fudge.title)).toBeTruthy();
      served = [fudge, cookies];
      vi.setSystemTime(Date.now() + 60_000);
      await act(async () => {
        window.dispatchEvent(new Event('focus'));
      });
      expect(await screen.findByText(`${fudge.title}, ${cookies.title}`)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
