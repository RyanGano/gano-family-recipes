// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PushState } from '../lib/share/push';

const push = { state: vi.fn(async (): Promise<PushState> => 'off'), on: vi.fn(async (): Promise<PushState> => 'on'), off: vi.fn(async (): Promise<PushState> => 'off') };
vi.mock('../lib/share/api', async (real) => ({ ...(await real<object>()), sharingEnabled: true }));
vi.mock('../lib/share/push', () => ({ newsPushState: () => push.state(), turnOnNewsPush: () => push.on(), turnOffNewsPush: () => push.off() }));

const { Settings } = await import('./Settings');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const newRecipes = () => screen.getByRole('switch', { name: 'New recipes' }) as HTMLButtonElement;
const isOn = () => newRecipes().getAttribute('aria-checked') === 'true';

describe('Listen when I start cooking', () => {
  const listen = () => screen.getByRole('switch', { name: 'Listen when I start cooking' }) as HTMLButtonElement;
  const stubMic = (getUserMedia: () => Promise<unknown>) => {
    vi.stubGlobal('webkitSpeechRecognition', class {});
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('asks for the microphone, lets go of it, and remembers', async () => {
    const stop = vi.fn();
    stubMic(async () => ({ getTracks: () => [{ stop }] }));
    render(<Settings />);
    expect(listen().getAttribute('aria-checked')).toBe('false');

    fireEvent.click(listen());

    await waitFor(() => expect(listen().getAttribute('aria-checked')).toBe('true'));
    expect(stop).toHaveBeenCalled();
    expect(localStorage.getItem('voice.handsFree')).toBe('true');
  });

  it('stays off when the microphone is refused', async () => {
    stubMic(async () => Promise.reject(new DOMException('no', 'NotAllowedError')));
    render(<Settings />);

    fireEvent.click(listen());

    expect((await screen.findByRole('alert')).textContent).toContain('microphone is blocked');
    expect(listen().getAttribute('aria-checked')).toBe('false');
  });

  it('says so where the browser has no voice control', () => {
    render(<Settings />);
    expect(listen().disabled).toBe(true);
  });
});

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
