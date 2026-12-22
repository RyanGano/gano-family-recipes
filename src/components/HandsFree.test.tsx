// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimersProvider } from '../lib/timers';
import { CookMode } from './CookMode';

/** A stand-in for the phone's speech recognition. */
class FakeRecognition {
  static all: FakeRecognition[] = [];
  /** Phones refuse a start that didn't come from a tap. */
  static refuse = false;
  static get live() {
    return FakeRecognition.all.filter((r) => r.running);
  }
  running = false;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onresult: ((e: unknown) => void) | null = null;
  constructor() {
    FakeRecognition.all.push(this);
  }
  start() {
    if (FakeRecognition.refuse) return this.onerror?.({ error: 'not-allowed' });
    this.running = true;
    this.onstart?.();
  }
  abort() {
    this.running = false;
  }
  hear(transcript: string, isFinal = true) {
    act(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript }], { isFinal })] }));
  }
}

const cook = (step: number) => (
  <TimersProvider>
    <CookMode slug="waffles" step={step} />
  </TimersProvider>
);
const open = async (step = 1) => {
  const view = render(cook(step));
  await screen.findByRole('button', { name: 'Voice control' });
  await act(async () => {});
  return view;
};
const mic = () => screen.getByRole('button', { name: 'Voice control' });
const show = (state: DocumentVisibilityState) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
};

beforeEach(() => {
  FakeRecognition.all = [];
  FakeRecognition.refuse = false;
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
  Element.prototype.scrollTo = () => {};
  window.history.replaceState(null, '', '/recipe/waffles/cook/1');
  localStorage.setItem('voice.handsFree', 'true');
});
afterEach(() => {
  cleanup();
  show('visible');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('listening by itself in cook mode', () => {
  it('stays off unless the cook chose it', async () => {
    localStorage.clear();
    await open();
    expect(FakeRecognition.all).toHaveLength(0);
  });

  it('starts with cook mode, and stops on leaving it', async () => {
    const { unmount } = await open();
    expect(FakeRecognition.live).toHaveLength(1);
    unmount();
    expect(FakeRecognition.live).toHaveLength(0);
  });

  it('stays off after the cook taps the mic off, until they tap it on', async () => {
    const { rerender } = await open();
    fireEvent.click(mic());
    expect(FakeRecognition.live).toHaveLength(0);

    rerender(cook(2));
    show('hidden');
    show('visible');
    expect(FakeRecognition.live).toHaveLength(0);

    fireEvent.click(mic());
    expect(FakeRecognition.live).toHaveLength(1);
  });

  it('stops when the page is hidden or the recipe is done', async () => {
    const { rerender } = await open();
    show('hidden');
    expect(FakeRecognition.live).toHaveLength(0);
    show('visible');
    expect(FakeRecognition.live).toHaveLength(1);

    rerender(cook(999));
    expect(FakeRecognition.live).toHaveLength(0);
  });

  it('waits for a tap when the phone wants one, without a help panel', async () => {
    FakeRecognition.refuse = true;
    await open();
    expect(await screen.findByText('Tap anywhere to start listening')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();

    FakeRecognition.refuse = false;
    fireEvent.click(document.body);
    expect(FakeRecognition.live).toHaveLength(1);
    expect(screen.queryByText('Tap anywhere to start listening')).toBeNull();
  });

  it('asks for only one tap, then leaves the cook alone', async () => {
    FakeRecognition.refuse = true;
    await open();
    await screen.findByText('Tap anywhere to start listening');
    fireEvent.click(document.body);
    await screen.findByText(/Voice control couldn’t start/);
    const tries = FakeRecognition.all.length;
    fireEvent.click(document.body);
    expect(FakeRecognition.all).toHaveLength(tries);
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(mic());
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('moves on for "next step" but not for kitchen talk', async () => {
    await open();
    const [rec] = FakeRecognition.live;
    rec.hear('I will be right back');
    expect(window.location.pathname).toBe('/recipe/waffles/cook/1');
    rec.hear('okay next step please');
    expect(window.location.pathname).toBe('/recipe/waffles/cook/2');
  });

  it('gives a half-heard "next" a moment to become "next week"', async () => {
    await open();
    vi.useFakeTimers();
    const [rec] = FakeRecognition.live;
    rec.hear('next', false);
    rec.hear('next week we should', false);
    act(() => void vi.advanceTimersByTime(2000));
    expect(window.location.pathname).toBe('/recipe/waffles/cook/1');

    rec.hear('next', false);
    act(() => void vi.advanceTimersByTime(2000));
    expect(window.location.pathname).toBe('/recipe/waffles/cook/2');
  });
});
