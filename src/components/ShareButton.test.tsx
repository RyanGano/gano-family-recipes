// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShareButton } from './ShareButton';

const link = () => ({ title: 'Sugar Cookies', text: 'Sugar Cookies from the box', url: 'https://recipes.ryangano.com/recipe/sugar-cookies' });

function touch(isTouch: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: isTouch && q === '(pointer: coarse)' }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'clipboard');
});

async function press() {
  await act(async () => fireEvent.click(screen.getByRole('button')));
}

describe('ShareButton', () => {
  it('copies the link on a computer and says so', async () => {
    touch(false);
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    Object.defineProperty(navigator, 'share', { value: vi.fn(), configurable: true });
    render(<ShareButton link={link} />);
    await press();
    expect(writeText).toHaveBeenCalledWith('https://recipes.ryangano.com/recipe/sugar-cookies');
    expect(screen.getByRole('button').textContent).toContain('Link copied!');
  });

  it('opens the share sheet on a phone', async () => {
    touch(true);
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    render(<ShareButton link={link} />);
    await press();
    expect(share).toHaveBeenCalledWith(link());
    expect(screen.getByRole('button').textContent).toContain('Shared!');
  });

  it('says nothing when the share sheet is closed', async () => {
    touch(true);
    const share = vi.fn(async () => {
      throw new DOMException('closed', 'AbortError');
    });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    render(<ShareButton link={link} />);
    await press();
    expect(screen.getByRole('button').textContent).toContain('Share');
    expect(screen.getByRole('button').textContent).not.toContain('Shared!');
  });
});
