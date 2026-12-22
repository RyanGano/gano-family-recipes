// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PushState } from '../lib/share/push';

const push = { state: vi.fn(async (): Promise<PushState> => 'off'), on: vi.fn(async (): Promise<PushState> => 'on'), off: vi.fn(async (): Promise<PushState> => 'off') };
vi.mock('../lib/share/push', () => ({ newsPushState: () => push.state(), turnOnNewsPush: () => push.on(), turnOffNewsPush: () => push.off() }));

const { Settings } = await import('./Settings');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const newRecipes = () => screen.getByRole('switch', { name: 'New recipes' }) as HTMLButtonElement;
const isOn = () => newRecipes().getAttribute('aria-checked') === 'true';

describe('Settings', () => {
  it('turns new recipe notifications on and off again', async () => {
    render(<Settings />);
    await waitFor(() => expect(newRecipes().disabled).toBe(false));
    expect(isOn()).toBe(false);

    fireEvent.click(newRecipes());
    await waitFor(() => expect(isOn()).toBe(true));

    fireEvent.click(newRecipes());
    await waitFor(() => expect(isOn()).toBe(false));
  });

  it('stays off and says so when it cannot be turned on', async () => {
    push.on.mockRejectedValueOnce(new Error('offline'));
    render(<Settings />);
    await waitFor(() => expect(newRecipes().disabled).toBe(false));

    fireEvent.click(newRecipes());

    expect((await screen.findByRole('alert')).textContent).toContain("couldn't turn this on");
    expect(isOn()).toBe(false);
  });

  it.each([
    ['needs-install', 'Add to Home Screen'],
    ['blocked', "browser's site settings"],
    ['unsupported', "can't show notifications"],
  ] as const)('explains what to do when notifications are %s', async (state, hint) => {
    push.state.mockResolvedValueOnce(state);
    render(<Settings />);
    expect(await screen.findByText(new RegExp(hint))).toBeTruthy();
    expect(newRecipes().disabled).toBe(true);
  });
});
