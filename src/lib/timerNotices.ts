import { useEffect, useSyncExternalStore } from 'react';
import { clearReminders, setReminders, type Reminder } from './reminders';
import type { PushState } from './share/push';
import { readStored, writeStored } from './storage';
import type { ActiveTimer } from './timers';
import { useTimers } from './timers';

/**
 * A notice to the phone when a long timer (a bulk rise, an overnight proof) chimes and rings, so
 * the cook can lock the phone or close the page. Timers ring only while the page is open; the
 * notice comes from the API. Kept in step with the timer: cancel or pause it and the notice goes.
 */
export const NOTICE_FROM_MS = 60 * 60 * 1000;

interface Armed {
  timerId: string;
  topic: string;
  endsAt: number;
}

const KEY = 'timerNotices.v1';
const parse = (raw: unknown): Armed[] | undefined =>
  Array.isArray(raw)
    ? raw.filter((a): a is Armed => a && typeof a.timerId === 'string' && typeof a.topic === 'string' && typeof a.endsAt === 'number')
    : undefined;

let armed: Armed[] = readStored(KEY, parse, []);
const listeners = new Set<() => void>();
function save(next: Armed[]) {
  armed = next;
  writeStored(KEY, next);
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Whether a notice is set for this timer. */
export function useTimerNotice(timerId: string | undefined): boolean {
  return useSyncExternalStore(subscribe, () => !!timerId && armed.some((a) => a.timerId === timerId));
}

/** "first-sourdough-loaf:5:Bulk rise" → "timer-first-sourdough-loaf-5", a topic the API accepts. */
export function topicFor(timer: ActiveTimer): string {
  return `timer-${timer.recipeSlug}-${timer.step}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 60);
}

/** The notices for a running timer: one when it's time to check (for a range), one when it's done. */
export function timerReminders(timer: ActiveTimer): Reminder[] {
  if (timer.phase.kind !== 'running') return [];
  const endsAt = timer.phase.endsAt;
  const look = timer.doneWhen ? `Done when: ${timer.doneWhen}` : '';
  const list: Reminder[] = [];
  if (timer.checkAtRemainingMs) {
    list.push({ title: `Time to check: ${timer.label}`, body: look, at: new Date(endsAt - timer.checkAtRemainingMs) });
  }
  list.push({ title: `${timer.label}: time's up`, body: look, at: new Date(endsAt) });
  return list.filter((r) => r.at.getTime() > Date.now());
}

const pathFor = (timer: ActiveTimer) => `/recipe/${timer.recipeSlug}/cook/${timer.step}`;

/** Sets the notice for a timer. Call it from a tap: it may ask for permission. */
export async function armTimerNotice(timer: ActiveTimer): Promise<PushState> {
  if (timer.phase.kind !== 'running') return 'off';
  const state = await setReminders(topicFor(timer), pathFor(timer), timerReminders(timer));
  if (state === 'on') save([...armed.filter((a) => a.timerId !== timer.id), { timerId: timer.id, topic: topicFor(timer), endsAt: timer.phase.endsAt }]);
  return state;
}

/** Keeps the notices in step with the timers: gone or paused clears it, more time moves it. */
export async function syncTimerNotices(timers: ActiveTimer[]): Promise<void> {
  for (const a of armed) {
    const timer = timers.find((t) => t.id === a.timerId);
    if (timer?.phase.kind === 'ringing') {
      save(armed.filter((x) => x !== a));
    } else if (!timer || timer.phase.kind === 'paused') {
      save(armed.filter((x) => x !== a));
      await clearReminders(a.topic).catch(() => undefined);
    } else if (timer.phase.endsAt !== a.endsAt) {
      save(armed.map((x) => (x === a ? { ...x, endsAt: (timer.phase as { endsAt: number }).endsAt } : x)));
      await setReminders(a.topic, pathFor(timer), timerReminders(timer), false).catch(() => undefined);
    }
  }
}

/** Mounted once, beside the timers, so the notices follow the timers on every page. */
export function TimerNoticeSync(): null {
  const { timers } = useTimers();
  const key = timers.map((t) => `${t.id}:${t.phase.kind}:${t.phase.kind === 'running' ? t.phase.endsAt : ''}`).join('|');
  useEffect(() => {
    if (armed.length) void syncTimerNotices(timers);
  }, [key]);
  return null;
}
