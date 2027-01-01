// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sourdoughStarter } from '../api/recipes/sourdough-starter';
import { applyPicks } from '../lib/choices';
import { TimersProvider } from '../lib/timers';
import { validateRecipe } from '../lib/validate';
import { CookMode } from './CookMode';

const feedSteps = applyPicks(sourdoughStarter, { day: 'feed' }).steps;
const stepNo = (id: string) => feedSteps.findIndex((s) => s.id === id) + 1;
const SLUG = 'sourdough-starter';

/** Opens a feeding step with the starter on the given day. */
async function open(step: number, day: number, more: object = {}) {
  const started = new Date();
  started.setDate(started.getDate() - (day - 1));
  localStorage.setItem(`routine.${SLUG}`, JSON.stringify({ started: started.toISOString(), done: [], ...more }));
  localStorage.setItem(`picks.${SLUG}`, JSON.stringify({ day: 'feed' }));
  return show(step);
}
async function show(step: number) {
  cleanup();
  window.history.replaceState(null, '', `/recipe/${SLUG}/cook/${step}`);
  render(
    <TimersProvider>
      <CookMode slug={SLUG} step={step} />
    </TimersProvider>,
  );
  await screen.findByRole('button', { name: 'Show all steps' });
  await act(async () => {});
}
const tap = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const at = () => window.location.pathname.split('/').at(-1);

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollTo = () => {};
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('gives the same smell different advice as the days go by', async () => {
  await open(stepNo('sniff'), 3);
  tap(/old cheese/);
  expect(screen.getByRole('status').textContent).toContain('completely normal');

  localStorage.clear();
  await open(stepNo('sniff'), 16);
  tap(/old cheese/);
  expect(screen.getByRole('status').textContent).toContain('Time to start over');
});

it("doesn't count a ready starter's age against it", async () => {
  await open(stepNo('sniff'), 90, { ready: new Date().toISOString() });
  tap(/old cheese/);
  expect(screen.getByRole('status').textContent).toContain('Off balance');
});

it('folds the other answers away, and brings them back to change the answer', async () => {
  await open(stepNo('look'), 5);
  tap(/Liquid on top/);
  expect(screen.queryByRole('button', { name: /Dry skin/ })).toBeNull();
  tap(/Change my answer/);
  expect(screen.getByRole('status').textContent).toBe('');
  tap(/Dry skin/);
  expect(screen.getByRole('status').textContent).toContain('It dried out');
});

it("doesn't carry yesterday's answer into today", async () => {
  await open(stepNo('look'), 5);
  tap(/Liquid on top/);
  await open(stepNo('look'), 6);
  expect(screen.getByRole('status').textContent).toBe('');
});

it('stops the feeding for mold and starts over from day 1', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await open(stepNo('look'), 5);
  tap(/Fuzzy spots/);
  tap(/^Next/);
  expect(at()).toBe(String(stepNo('look')));
  tap(/Start over from day 1/);
  expect(at()).toBe('0');
  await show(0);
  expect(screen.getByRole('radio', { name: /Day 1: start it/ }).getAttribute('aria-checked')).toBe('true');
  expect(localStorage.getItem(`routine.${SLUG}`)).toBe('null');
});

it("logs the rise from the step, without asking again", async () => {
  await open(stepNo('rise'), 5);
  tap(/rose some/);
  await show(feedSteps.length + 1);
  expect(screen.queryByText(/how much did it rise/)).toBeNull();
  tap(/Day 5 is done/);
  expect(JSON.parse(localStorage.getItem(`routine.${SLUG}`)!).done).toMatchObject([{ progress: 'some' }]);
  expect(screen.getByText(/What to expect tomorrow/)).toBeTruthy();
});

it('still asks at the end when the cook could not tell', async () => {
  await open(stepNo('rise'), 5);
  tap(/can’t tell/);
  await show(feedSteps.length + 1);
  expect(screen.getByText(/how much did it rise/)).toBeTruthy();
});

it('says what is normal today before the feeding', async () => {
  await open(0, 5);
  expect(screen.getByText(/What to expect today: Probably quiet/)).toBeTruthy();
});

it('reports a check that logs progress but leaves out an answer', () => {
  const broken = {
    ...sourdoughStarter,
    steps: sourdoughStarter.steps.map((s) => (s.check?.logsProgress ? { ...s, check: { ...s.check, options: s.check.options.slice(1) } } : s)),
  };
  expect(validateRecipe(broken, []).filter((p) => p.includes('progress'))).toEqual(['Step "rise" logs progress but doesn\'t offer "none".']);
});
