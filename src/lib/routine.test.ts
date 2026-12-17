import { describe, expect, it } from 'vitest';
import { allRecipes } from '../api/recipes';
import { sourdoughStarter } from '../api/recipes/sourdough-starter';
import { validateRecipe } from './validate';
import { calendarFile } from './reminders';
import { dayNumber, doneToday, goodStreak, parseRoutineLog, reminderTimes, timeOfDay, type RoutineLog } from './routine';
import { timerReminders, topicFor } from './timerNotices';
import type { ActiveTimer } from './timers';
import { forSpeech } from './speech';

const routine = sourdoughStarter.routine!;
const at = (day: number, h = 9, m = 0) => new Date(2026, 11, day, h, m);

describe('the starter day count', () => {
  const log: RoutineLog = { started: at(1, 20).toISOString(), done: [] };

  it('counts the day it was started as day 1, by the calendar, not by 24-hour stretches', () => {
    expect(dayNumber(log, at(1, 23))).toBe(1);
    expect(dayNumber(log, at(2, 7))).toBe(2);
    expect(dayNumber(log, at(8, 7))).toBe(8);
  });

  it("counts day 1 as done, and a later day once it's logged", () => {
    expect(doneToday(log, at(1, 22))).toBe(true);
    expect(doneToday(log, at(2, 8))).toBe(false);
    expect(doneToday({ ...log, done: [{ at: at(2, 8).toISOString(), progress: 'some' }] }, at(2, 21))).toBe(true);
  });

  it('counts the latest feedings in a row that doubled', () => {
    const done = ['some', 'doubled', 'none', 'doubled', 'doubled', 'doubled'].map((progress, i) => ({ at: at(i + 2).toISOString(), progress }));
    expect(goodStreak({ ...log, done }, 'doubled')).toBe(3);
    expect(goodStreak({ ...log, done: done.slice(0, 3) }, 'doubled')).toBe(0);
  });

  it('keeps a stored log and drops one that is broken', () => {
    expect(parseRoutineLog({ started: 'not a date', done: [] })).toBeUndefined();
    expect(parseRoutineLog({ started: '2026-12-01T20:00:00.000Z', done: [{ at: 'x' }], remind: { time: '8:00', everyDays: 1, via: 'push' } })).toEqual({
      started: '2026-12-01T20:00:00.000Z',
      done: [],
    });
  });

  it('suggests the time it was started, to the quarter hour', () => {
    expect(timeOfDay(at(1, 7, 55))).toBe('08:00');
    expect(timeOfDay(at(1, 7, 52))).toBe('07:45');
    expect(timeOfDay(at(1, 19, 7))).toBe('19:00');
  });
});

describe('daily reminders', () => {
  const log: RoutineLog = { started: at(1, 20).toISOString(), done: [], remind: { time: '08:00', everyDays: 1, via: 'push' } };

  it('starts tomorrow when today is done, numbering each day', () => {
    const times = reminderTimes(log, routine, at(1, 21));
    expect(times).toHaveLength(14);
    expect(times[0]).toEqual({ title: 'Day 2: time to feed your starter', body: 'Keep 25 g, then stir in 25 g water and 25 g flour.', at: at(2, 8) });
    expect(times[13].at).toEqual(at(15, 8));
    expect(times[13].title).toBe('Day 15: time to feed your starter');
  });

  it("starts later today when today's feeding isn't done and the time hasn't come", () => {
    expect(reminderTimes(log, routine, at(3, 6))[0].at).toEqual(at(3, 8));
  });

  it('skips today once the feeding is logged early', () => {
    const fed = { ...log, done: [{ at: at(3, 6, 30).toISOString(), progress: 'some' }] };
    expect(reminderTimes(fed, routine, at(3, 6, 31))[0].at).toEqual(at(4, 8));
  });

  it('drops the day number and goes weekly once the starter lives in the fridge', () => {
    const ready = { ...log, ready: at(10).toISOString(), remind: { time: '08:00', everyDays: 7, via: 'push' as const } };
    const times = reminderTimes(ready, routine, at(10, 12));
    expect(times).toHaveLength(8);
    expect(times.map((t) => t.at.getDate()).slice(0, 3)).toEqual([17, 24, 31]);
    expect(times[0].title).toBe('Time to feed your starter');
  });
});

describe('the calendar file', () => {
  it('repeats one event at the local time, with an alert', () => {
    const text = calendarFile(
      { title: 'Time to feed your starter', body: 'Keep 25 g; feed it.', url: 'https://recipes.ryangano.com/recipe/sourdough-starter/cook/0', first: at(2, 8), everyDays: 1, count: 21, uid: 'u1' },
      new Date(Date.UTC(2026, 11, 1, 12, 0, 0)),
    );
    expect(text.split('\r\n')).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Gano Family Recipe Box//Reminders//EN',
      'BEGIN:VEVENT',
      'UID:u1@recipes.ryangano.com',
      'DTSTAMP:20261201T120000Z',
      'DTSTART:20261202T080000',
      'DURATION:PT15M',
      'RRULE:FREQ=DAILY;INTERVAL=1;COUNT=21',
      'SUMMARY:Time to feed your starter',
      'DESCRIPTION:Keep 25 g\\; feed it.\\nhttps://recipes.ryangano.com/recipe/sourdough-starter/cook/0',
      'URL:https://recipes.ryangano.com/recipe/sourdough-starter/cook/0',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Time to feed your starter',
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]);
  });
});

describe('notices for long timers', () => {
  const endsAt = Date.now() + 6 * 60 * 60 * 1000;
  const bulk: ActiveTimer = {
    id: 'first-sourdough-loaf:7:Bulk rise',
    label: 'Bulk rise',
    doneWhen: 'domed and jiggly',
    recipeSlug: 'first-sourdough-loaf',
    step: 7,
    totalMs: 6 * 60 * 60 * 1000,
    checkAtRemainingMs: 4 * 60 * 60 * 1000,
    checkEveryMs: 30 * 60 * 1000,
    checks: 0,
    phase: { kind: 'running', endsAt },
  };

  it('sends one notice when it is time to check and one when time is up', () => {
    expect(timerReminders(bulk)).toEqual([
      { title: 'Time to check: Bulk rise', body: 'Done when: domed and jiggly', at: new Date(endsAt - 4 * 60 * 60 * 1000) },
      { title: "Bulk rise: time's up", body: 'Done when: domed and jiggly', at: new Date(endsAt) },
    ]);
  });

  it('sends nothing for a paused timer', () => {
    expect(timerReminders({ ...bulk, phase: { kind: 'paused', remainingMs: 1000 } })).toEqual([]);
  });

  it('names each step its own topic', () => {
    expect(topicFor(bulk)).toBe('timer-first-sourdough-loaf-7');
  });
});

describe('recipes that run over days', () => {
  it('reports a routine whose choice or next recipe is missing', () => {
    const broken = { ...sourdoughStarter, routine: { ...routine, repeat: 'nope', then: 'no-such-recipe' } };
    expect(validateRecipe(broken, allRecipes.filter((r) => r !== sourdoughStarter))).toEqual([
      'The routine\'s option "nope" isn\'t an option of "day".',
      'The routine leads to "no-such-recipe", which isn\'t in the box.',
    ]);
  });

  it('reads grams aloud as grams', () => {
    expect(forSpeech('Add 25 g room-temperature water')).toBe('Add 25 grams room-temperature water');
  });
});
