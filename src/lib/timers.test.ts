import { describe, expect, it } from 'vitest';
import { tick, type ActiveTimer } from './timers';

const MIN = 60_000;

/** A 6–10 minute timer started at time 0, like the fudge boil. */
function boil(checkEveryMs?: number): ActiveTimer {
  return {
    id: 'fudge:3:Boil',
    label: 'Boil',
    recipeSlug: 'chocolate-fudge',
    step: 3,
    totalMs: 10 * MIN,
    checkAtRemainingMs: 4 * MIN,
    checkEveryMs,
    checks: 0,
    phase: { kind: 'running', endsAt: 10 * MIN },
  };
}

/** Ticks the timer every second from 0 to `untilMs` and returns the minutes at which it chimed. */
function chimesUntil(timer: ActiveTimer, untilMs: number): { chimedAt: number[]; last: ActiveTimer } {
  const chimedAt: number[] = [];
  let t = timer;
  for (let now = 0; now <= untilMs; now += 1000) {
    const moved = tick(t, now);
    if (moved.chime) chimedAt.push(now / MIN);
    t = moved.timer;
  }
  return { chimedAt, last: t };
}

describe('range timer chimes', () => {
  it('chimes once at the low end of a plain range', () => {
    expect(chimesUntil(boil(), 10 * MIN).chimedAt).toEqual([6]);
  });

  it('chimes at the low end and every minute after until it rings', () => {
    const { chimedAt, last } = chimesUntil(boil(MIN), 10 * MIN);
    expect(chimedAt).toEqual([6, 7, 8, 9]);
    expect(last.phase.kind).toBe('ringing');
  });

  it('chimes once, not in a burst, for checks missed while the page was closed', () => {
    const first = tick(boil(MIN), 8.5 * MIN);
    expect(first.chime).toBe(true);
    expect(tick(first.timer, 8.9 * MIN).chime).toBe(false);
    expect(tick(first.timer, 9 * MIN).chime).toBe(true);
  });

  it('does not chime while paused', () => {
    const paused: ActiveTimer = { ...boil(MIN), phase: { kind: 'paused', remainingMs: 2 * MIN } };
    expect(tick(paused, 8 * MIN)).toEqual({ timer: paused, chime: false });
  });
});
