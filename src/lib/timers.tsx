import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Timer } from '../api/types';
import { playAlarm, playChime, unlockAudio } from './sound';
import { readStored, writeStored } from './storage';

/**
 * Kitchen timers that keep running while you move between steps (and survive
 * a page reload, because they store the wall-clock time they end at).
 */
export type TimerPhase =
  | { kind: 'running'; endsAt: number }
  | { kind: 'paused'; remainingMs: number }
  | { kind: 'ringing' };

export interface ActiveTimer {
  id: string;
  label: string;
  doneWhen?: string;
  recipeSlug: string;
  /** Path of the cook-mode screen the timer was started from, for drafts that aren't at /recipe/<slug>. */
  jumpTo?: string;
  /** Cook-mode step index this timer belongs to (for "jump to step"). */
  step: number;
  totalMs: number;
  /** For ranges: ms *remaining* when the "check now" chime should fire. */
  checkAtRemainingMs?: number;
  /** For ranges that chime more than once: ms between "check now" chimes. */
  checkEveryMs?: number;
  /** How many "check now" chimes have fired. */
  checks: number;
  phase: TimerPhase;
}

interface TimersApi {
  timers: ActiveTimer[];
  now: number;
  start: (args: { timer: Timer; recipeSlug: string; step: number; jumpTo?: string }) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
  addTime: (id: string, ms: number) => void;
  dismiss: (id: string) => void;
  /** Silence everything that is ringing. Used by voice command "stop". */
  dismissRinging: () => void;
}

const STORAGE_KEY = 'timers.v1';
// Captured once: the effect below swaps the title, so reading it later could capture the swapped one.

export function remainingMs(t: ActiveTimer, now: number): number {
  switch (t.phase.kind) {
    case 'running':
      return Math.max(0, t.phase.endsAt - now);
    case 'paused':
      return t.phase.remainingMs;
    case 'ringing':
      return 0;
    default: {
      const _exhaustive: never = t.phase;
      return _exhaustive;
    }
  }
}

function parsePhase(raw: unknown): TimerPhase | undefined {
  if (typeof raw !== 'object' || raw === null || !('kind' in raw)) return undefined;
  if (raw.kind === 'running' && 'endsAt' in raw && typeof raw.endsAt === 'number') {
    return { kind: 'running', endsAt: raw.endsAt };
  }
  if (raw.kind === 'paused' && 'remainingMs' in raw && typeof raw.remainingMs === 'number') {
    return { kind: 'paused', remainingMs: raw.remainingMs };
  }
  if (raw.kind === 'ringing') return { kind: 'ringing' };
  return undefined;
}

function parseTimer(raw: unknown): ActiveTimer | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r: Record<string, unknown> = { ...raw };
  const phase = parsePhase(r.phase);
  if (
    typeof r.id !== 'string' ||
    typeof r.label !== 'string' ||
    typeof r.recipeSlug !== 'string' ||
    typeof r.step !== 'number' ||
    typeof r.totalMs !== 'number' ||
    !phase
  ) {
    return undefined;
  }
  return {
    id: r.id,
    label: r.label,
    doneWhen: typeof r.doneWhen === 'string' ? r.doneWhen : undefined,
    recipeSlug: r.recipeSlug,
    jumpTo: typeof r.jumpTo === 'string' && r.jumpTo.startsWith('/') ? r.jumpTo : undefined,
    step: r.step,
    totalMs: r.totalMs,
    checkAtRemainingMs: typeof r.checkAtRemainingMs === 'number' ? r.checkAtRemainingMs : undefined,
    checkEveryMs: typeof r.checkEveryMs === 'number' && r.checkEveryMs > 0 ? r.checkEveryMs : undefined,
    checks: typeof r.checks === 'number' ? r.checks : r.checked === true ? 1 : 0,
    phase,
  };
}

function parseTimers(raw: unknown): ActiveTimer[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.map(parseTimer).filter((t): t is ActiveTimer => t !== undefined);
}

/**
 * Moves a timer on to `now`: a running timer that has reached zero starts ringing, and one
 * that has reached its next "check now" point counts the check and asks for a chime.
 * Chimes missed while the page was closed count as one chime, not a burst.
 */
export function tick(timer: ActiveTimer, now: number): { timer: ActiveTimer; chime: boolean } {
  if (timer.phase.kind !== 'running') return { timer, chime: false };
  const left = timer.phase.endsAt - now;
  if (left <= 0) return { timer: { ...timer, phase: { kind: 'ringing' } }, chime: false };
  const first = timer.checkAtRemainingMs;
  if (first === undefined || left > first) return { timer, chime: false };
  const due = timer.checkEveryMs ? Math.floor((first - left) / timer.checkEveryMs) + 1 : 1;
  if (due <= timer.checks) return { timer, chime: false };
  return { timer: { ...timer, checks: due }, chime: true };
}

const TimersContext = createContext<TimersApi | null>(null);

export function TimersProvider({ children }: { children: ReactNode }) {
  const [timers, setTimers] = useState<ActiveTimer[]>(() => readStored(STORAGE_KEY, parseTimers, []));
  const [now, setNow] = useState(() => Date.now());
  const timersRef = useRef(timers);
  timersRef.current = timers;

  useEffect(() => {
    writeStored(STORAGE_KEY, timers);
  }, [timers]);

  // Tick, fire chimes, and flip finished timers to "ringing".
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      let changed = false;
      let chime = false;
      const next = timersRef.current.map((timer) => {
        const moved = tick(timer, t);
        if (moved.timer !== timer) changed = true;
        if (moved.chime) chime = true;
        return moved.timer;
      });
      if (chime) playChime();
      if (changed) setTimers(next);
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  // Keep ringing every few seconds until someone dismisses it.
  const anyRinging = timers.some((t) => t.phase.kind === 'ringing');
  useEffect(() => {
    if (!anyRinging) return;
    playAlarm();
    const id = window.setInterval(playAlarm, 2500);
    const title = document.title;
    document.title = '⏰ Timer done!';
    return () => {
      window.clearInterval(id);
      document.title = title;
    };
  }, [anyRinging]);

  const update = useCallback((id: string, fn: (t: ActiveTimer) => ActiveTimer) => {
    setTimers((all) => all.map((t) => (t.id === id ? fn(t) : t)));
  }, []);

  const api = useMemo<TimersApi>(
    () => ({
      timers,
      now,
      start: ({ timer, recipeSlug, step, jumpTo }) => {
        unlockAudio();
        const totalMs = (timer.maxSeconds ?? timer.seconds) * 1000;
        const id = `${recipeSlug}:${step}:${timer.label}`;
        const fresh: ActiveTimer = {
          id,
          label: timer.label,
          doneWhen: timer.doneWhen,
          recipeSlug,
          jumpTo,
          step,
          totalMs,
          checkAtRemainingMs: timer.maxSeconds ? (timer.maxSeconds - timer.seconds) * 1000 : undefined,
          checkEveryMs: timer.maxSeconds && timer.checkEverySeconds ? timer.checkEverySeconds * 1000 : undefined,
          checks: 0,
          phase: { kind: 'running', endsAt: Date.now() + totalMs },
        };
        setTimers((all) => [...all.filter((t) => t.id !== id), fresh]);
      },
      pause: (id) =>
        update(id, (t) =>
          t.phase.kind === 'running' ? { ...t, phase: { kind: 'paused', remainingMs: remainingMs(t, Date.now()) } } : t,
        ),
      resume: (id) =>
        update(id, (t) => {
          unlockAudio();
          return t.phase.kind === 'paused'
            ? { ...t, phase: { kind: 'running', endsAt: Date.now() + t.phase.remainingMs } }
            : t;
        }),
      addTime: (id, ms) =>
        update(id, (t) => {
          const base = remainingMs(t, Date.now());
          const phase: TimerPhase =
            t.phase.kind === 'paused'
              ? { kind: 'paused', remainingMs: base + ms }
              : { kind: 'running', endsAt: Date.now() + base + ms };
          return { ...t, totalMs: Math.max(t.totalMs, base + ms), phase };
        }),
      dismiss: (id) => setTimers((all) => all.filter((t) => t.id !== id)),
      dismissRinging: () => setTimers((all) => all.filter((t) => t.phase.kind !== 'ringing')),
    }),
    [timers, now, update],
  );

  return <TimersContext.Provider value={api}>{children}</TimersContext.Provider>;
}

export function useTimers(): TimersApi {
  const api = useContext(TimersContext);
  if (!api) throw new Error('useTimers must be used inside <TimersProvider>');
  return api;
}
