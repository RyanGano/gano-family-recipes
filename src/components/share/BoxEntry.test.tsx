// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const mine = vi.fn(async () => [] as { id: string; title: string; stage: string }[]);

vi.mock('../../lib/share/api', async (real) => ({
  ...(await real<typeof import('../../lib/share/api')>()),
  sharingEnabled: true,
  currentUser: () => ({ name: 'Jenny' }),
  share: { mine: () => mine() },
}));

const { MinePill } = await import('./BoxEntry');

afterEach(cleanup);

describe('My recipes on the box lid', () => {
  it('is hidden before this phone has sent anything in', async () => {
    mine.mockResolvedValueOnce([]);
    const { container } = render(<MinePill />);
    await new Promise((r) => setTimeout(r, 0));
    expect(container.textContent).toBe('');
  });

  it('stays once every recipe is finished, declined or stopped', async () => {
    mine.mockResolvedValueOnce([
      { id: 'a', title: 'Gingersnaps', stage: 'live' },
      { id: 'b', title: 'Pot Roast', stage: 'declined' },
      { id: 'c', title: 'Fudge', stage: 'withdrawn' },
    ]);
    render(<MinePill />);
    const link = await screen.findByRole('link');
    expect(link.textContent).toBe('My recipes');
    expect(link.getAttribute('href')).toBe('/mine');
  });

  it('counts the ones still going', async () => {
    mine.mockResolvedValueOnce([
      { id: 'a', title: 'Gingersnaps', stage: 'live' },
      { id: 'b', title: 'Pot Roast', stage: 'questions' },
      { id: 'c', title: 'Fudge', stage: 'approval' },
    ]);
    render(<MinePill />);
    expect((await screen.findByRole('link')).textContent).toBe('My recipes · 2');
  });
});
