import type { Advice, CheckOption, DayRange, Routine } from '../api/types';
import type { Reminder } from './reminders';
import { readStored, useStored, writeStored } from './storage';

/**
 * The cook's own record of a recipe that runs over days (`Recipe.routine`): when day 1 was, each
 * daily task and how it did, the reminder they asked for, and when they called it ready.
 * Kept on the phone only.
 */
export interface RoutineLog {
  /** When day 1 was done (ISO). */
  started: string;
  /** Each daily task after day 1, oldest first. `progress` is an option id of `Routine.progress`. */
  done: { at: string; progress?: string }[];
  /** The daily reminder: a local time of day ("08:00"), how often in days, and how it is sent. */
  remind?: { time: string; everyDays: number; via: 'push' | 'calendar'; until?: string };
  /** When the cook said it was ready (ISO). */
  ready?: string;
}

const isIso = (x: unknown): x is string => typeof x === 'string' && !Number.isNaN(Date.parse(x));

export function parseRoutineLog(raw: unknown): RoutineLog | null | undefined {
  if (raw === null) return null;
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  if (!isIso(r.started) || !Array.isArray(r.done)) return undefined;
  const done = r.done.flatMap((d) => {
    if (!d || typeof d !== 'object') return [];
    const x = d as Record<string, unknown>;
    return isIso(x.at) ? [{ at: x.at, ...(typeof x.progress === 'string' ? { progress: x.progress } : {}) }] : [];
  });
  const m = r.remind as Record<string, unknown> | undefined;
  const remind =
    m && typeof m.time === 'string' && /^\d\d:\d\d$/.test(m.time) && typeof m.everyDays === 'number' && (m.via === 'push' || m.via === 'calendar')
      ? { time: m.time, everyDays: m.everyDays, via: m.via as 'push' | 'calendar', ...(isIso(m.until) ? { until: m.until } : {}) }
      : undefined;
  return { started: r.started, done, ...(remind ? { remind } : {}), ...(isIso(r.ready) ? { ready: r.ready } : {}) };
}

export const useRoutineLog = (slug: string) => useStored<RoutineLog | null>(`routine.${slug}`, parseRoutineLog, null);

/** The log as stored right now, for a screen that only looks at it. */
export const readRoutineLog = (slug: string) => readStored<RoutineLog | null>(`routine.${slug}`, parseRoutineLog, null);
/** Forgets the log. Only where no `useRoutineLog` is on screen: it wouldn't notice. */
export const clearRoutineLog = (slug: string) => writeStored(`routine.${slug}`, null);

/** The entry for a day. */
export const forDay = <T extends DayRange>(entries: T[] | undefined, day: number): T | undefined =>
  entries?.find((e) => day >= e.from && (e.to === undefined || day <= e.to));

/** The day that advice goes by: none before day 1 is logged, or once it's ready and age stops mattering. */
export const adviceDay = (log: RoutineLog | null, now: Date): number | undefined => (log && !log.ready ? dayNumber(log, now) : undefined);

/** What an answer to a step's check means on this day. */
export const adviceFor = (option: CheckOption, day: number | undefined): Advice => (day === undefined ? undefined : forDay(option.byDay, day)) ?? option.advice;

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Which day it is, counting the day it was started as day 1, by the phone's calendar. */
export function dayNumber(log: Pick<RoutineLog, 'started'>, now: Date): number {
  return Math.round((midnight(now).getTime() - midnight(new Date(log.started)).getTime()) / 86_400_000) + 1;
}

const sameDay = (a: Date, b: Date) => midnight(a).getTime() === midnight(b).getTime();

/** Whether today's task is done: day 1 counts once it's started, later days once it's logged. */
export function doneToday(log: RoutineLog, now: Date): boolean {
  return sameDay(new Date(log.started), now) || log.done.some((d) => sameDay(new Date(d.at), now));
}

/** How many of the latest tasks in a row went well, newest first. */
export function goodStreak(log: RoutineLog, good: string): number {
  let n = 0;
  for (let i = log.done.length - 1; i >= 0 && log.done[i].progress === good; i--) n++;
  return n;
}

/** Feedings in a row that doubled before the starter is called ready. */
export const READY_STREAK = 3;

/** The time of day as "08:00", rounded to the quarter hour, for a reminder's first guess. */
export function timeOfDay(d: Date): string {
  const minutes = Math.round((d.getHours() * 60 + d.getMinutes()) / 15) * 15;
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** "08:00" → "8:00 AM" in the phone's own style. */
export function formatTimeOfDay(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** How many reminders to set ahead. The API keeps up to 60 days. */
export const REMINDERS_AHEAD = { daily: 14, weekly: 8 };

/**
 * The next reminders at the cook's time of day: from today when that time hasn't passed and today's
 * task isn't done, else from tomorrow (or the next due day), `everyDays` apart.
 */
export function reminderTimes(log: RoutineLog, routine: Routine, now: Date): Reminder[] {
  const remind = log.remind;
  if (!remind) return [];
  const [h, m] = remind.time.split(':').map(Number);
  const count = remind.everyDays === 1 ? REMINDERS_AHEAD.daily : REMINDERS_AHEAD.weekly;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
  let first = today;
  if (today <= now || doneToday(log, now)) first = new Date(today.getFullYear(), today.getMonth(), today.getDate() + remind.everyDays, h, m);
  return Array.from({ length: count }, (_, i) => {
    const at = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i * remind.everyDays, h, m);
    const day = dayNumber(log, at);
    return {
      title: log.ready ? routine.reminder.title.replace(/^Day \{day\}:\s*/i, '').replace(/^./, (c) => c.toUpperCase()) : routine.reminder.title.replace('{day}', String(day)),
      body: routine.reminder.body,
      at,
    };
  });
}
