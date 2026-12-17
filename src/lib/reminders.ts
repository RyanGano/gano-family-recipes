import { call, sharingEnabled } from './share/api';
import { deviceSubscription, devicePushState, existingSubscription, type PushState, type PushSubscriptionBody } from './share/push';

/**
 * Push reminders a cook sets on their own phone: "Day 6: time to feed your starter", or "Time to
 * check: Bulk rise" while a long timer runs. The API keeps them on this browser's subscription and
 * sends each when it comes due, so they arrive with the page closed and the phone locked.
 */
export interface Reminder {
  title: string;
  body: string;
  at: Date;
}

/** Whether reminders can be offered here at all: an API to keep them, and a browser that takes pushes. */
export async function reminderState(): Promise<PushState> {
  if (!sharingEnabled) return 'unsupported';
  return devicePushState().catch(() => 'unsupported' as const);
}

/**
 * Replaces this browser's reminders for `topic` (a recipe's slug, or a timer). Call it from a tap
 * the first time: it may ask for permission. Returns the push state when reminders can't be set.
 */
export async function setReminders(topic: string, path: string, reminders: Reminder[], ask = true): Promise<PushState> {
  const subscription: PushSubscriptionBody | Exclude<PushState, 'on'> | undefined = ask ? await deviceSubscription() : await existingSubscription();
  if (!subscription) return 'off';
  if (typeof subscription === 'string') return subscription;
  await call<void>(
    'PUT',
    '/api/reminders',
    { subscription, topic, path, reminders: reminders.map((r) => ({ title: r.title, body: r.body, at: r.at.toISOString() })) },
    {},
  );
  return 'on';
}

/** Stops this browser's reminders for `topic`. */
export async function clearReminders(topic: string): Promise<void> {
  const subscription = await existingSubscription();
  if (!subscription) return;
  await call<void>('DELETE', '/api/reminders', { endpoint: subscription.endpoint, topic }, {});
}

const two = (n: number) => String(n).padStart(2, '0');
const localStamp = (d: Date) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`;
const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const icsText = (text: string) => text.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');

/**
 * A calendar file with one event that repeats, for phones that can't take pushes (an iPhone that
 * hasn't added the site to its Home Screen). Times are the phone's own local time.
 */
export function calendarFile(event: { title: string; body: string; url: string; first: Date; everyDays: number; count: number; uid: string }, now = new Date()): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gano Family Recipe Box//Reminders//EN',
    'BEGIN:VEVENT',
    `UID:${event.uid}@recipes.ryangano.com`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${localStamp(event.first)}`,
    'DURATION:PT15M',
    `RRULE:FREQ=DAILY;INTERVAL=${event.everyDays};COUNT=${event.count}`,
    `SUMMARY:${icsText(event.title)}`,
    `DESCRIPTION:${icsText(`${event.body}\n${event.url}`)}`,
    `URL:${event.url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(event.title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

/** Hands the calendar file to the phone, which offers to add it to the calendar. */
export function downloadCalendar(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.ics`;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
