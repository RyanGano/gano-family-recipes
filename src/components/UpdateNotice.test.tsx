// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UpdateNotice } from './UpdateNotice';
import { thisBuild } from '../lib/update';

const serving = (build: string | null) =>
  vi.fn(async () => (build === null ? new Response('', { status: 404 }) : Response.json({ build }))) as unknown as typeof fetch;

const settle = () => act(async () => {});

afterEach(cleanup);

describe('UpdateNotice', () => {
  it('offers a refresh once a newer build is live', async () => {
    render(<UpdateNotice current="aaa" fetcher={serving('bbb')} />);
    await settle();
    expect(screen.getByRole('status').textContent).toContain('The recipe box has been updated.');
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeTruthy();
  });

  it('stays hidden while the page runs the live build', async () => {
    render(<UpdateNotice current="aaa" fetcher={serving('aaa')} />);
    await settle();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('stays hidden when the live build cannot be told', async () => {
    render(<UpdateNotice current="aaa" fetcher={serving(null)} />);
    await settle();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('never checks under the dev server', async () => {
    const fetcher = serving('bbb');
    render(<UpdateNotice current="dev" fetcher={fetcher} />);
    await settle();
    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('goes away when put off', async () => {
    render(<UpdateNotice current="aaa" fetcher={serving('bbb')} />);
    await settle();
    act(() => screen.getByRole('button', { name: 'Not now' }).click());
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('thisBuild', () => {
  it("names the page's code by its entry script, which the build names after the code", () => {
    const script = Object.assign(document.createElement('script'), { type: 'module', src: '/assets/index-D83Q-X-h.js' });
    document.head.append(script);
    try {
      expect(thisBuild()).toBe('/assets/index-D83Q-X-h.js');
    } finally {
      script.remove();
    }
  });

  it("is 'dev' under the dev server", () => {
    expect(thisBuild()).toBe('dev');
  });
});
