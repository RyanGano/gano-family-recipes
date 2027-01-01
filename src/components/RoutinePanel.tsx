import { useEffect, useState } from 'react';
import type { Recipe, Routine } from '../api/types';
import type { Picks } from '../lib/choices';
import { calendarFile, clearReminders, downloadCalendar, reminderState, setReminders } from '../lib/reminders';
import {
  dayNumber,
  doneToday,
  forDay,
  formatTimeOfDay,
  goodStreak,
  READY_STREAK,
  reminderTimes,
  timeOfDay,
  useRoutineLog,
  type RoutineLog,
} from '../lib/routine';
import { linkTo } from '../lib/shareLink';
import type { PushState } from '../lib/share/push';
import { href } from '../lib/route';
import { useRecipe } from '../lib/useRecipes';

/**
 * The day count for a recipe that runs over days (`Recipe.routine`), like a sourdough starter.
 *   compact: "Day 5 · today's feeding is next" for the card and the gather screen
 *   full:    on cook mode's finish screen: log the day, set reminders, ask "is it ready?"
 */
export function RoutinePanel({
  recipe,
  picks,
  setPicks,
  compact,
  onDone,
  progress,
}: {
  recipe: Recipe;
  picks: Picks;
  setPicks: (p: Picks) => void;
  compact?: boolean;
  /** Called once today's task is logged, so cook mode can clear its check marks for tomorrow. */
  onDone?: () => void;
  /** Today's progress, when a step's check already asked. */
  progress?: string;
}) {
  const routine = recipe.routine!;
  const [changing, setChanging] = useState(false);
  const [log, setLog] = useRoutineLog(recipe.slug);
  const now = new Date();
  const pick = (option: string) => setPicks({ ...picks, [routine.choice]: option });
  const topic = recipe.slug;
  const path = `/recipe/${recipe.slug}/cook/0`;

  // Keep push reminders rolling: each visit tops them back up to two weeks ahead.
  useEffect(() => {
    if (!log?.remind || log.remind.via !== 'push') return;
    const until = log.remind.until ? Date.parse(log.remind.until) : 0;
    if (until - Date.now() > 10 * 86_400_000) return;
    void refresh(log);
  }, []);

  /** Saves the log and puts the push reminders in step with it. */
  async function refresh(next: RoutineLog | null, ask = false): Promise<PushState | undefined> {
    if (!next?.remind || next.remind.via !== 'push') {
      setLog(next);
      return undefined;
    }
    const times = reminderTimes(next, routine, new Date());
    const state = await setReminders(topic, path, times, ask).catch(() => 'unsupported' as const);
    const until = times.at(-1)?.at.toISOString();
    if (state === 'on') setLog({ ...next, remind: { ...next.remind, ...(until ? { until } : {}) } });
    else if (ask) setLog({ ...next, remind: undefined });
    else setLog(next); // A top-up that failed (offline): the reminders already set still come.
    return state;
  }

  if (!log) {
    if (compact) return null;
    return (
      <section className="routine">
        <p className="cook-section">Day 1</p>
        <h1 className="cook-title">Is it mixed?</h1>
        <p className="cook-text">Tap below once it's in the jar. We'll count the days from today and show the {routine.task} steps tomorrow.</p>
        <button
          className="btn btn--primary btn--big"
          onClick={() => {
            setLog({ started: new Date().toISOString(), done: [] });
            pick(routine.repeat);
            onDone?.();
          }}
        >
          ✓ Day 1 is done
        </button>
      </section>
    );
  }

  const day = dayNumber(log, now);
  const today = doneToday(log, now);
  const streak = goodStreak(log, routine.progress.good);

  if (compact) {
    return (
      <div className="routine routine--compact">
        <strong>{log.ready ? 'Your starter is ready' : `Day ${day}`}</strong>
        <span>
          {log.ready
            ? `Keep up the ${routine.task}s${log.remind ? `, ${log.remind.everyDays === 1 ? 'daily' : 'weekly'} at ${formatTimeOfDay(log.remind.time)}` : ''}.`
            : today
              ? `Today's ${routine.task} is done.${log.remind ? ` Next reminder at ${formatTimeOfDay(log.remind.time)}.` : ''}`
              : `Today's ${routine.task} is next.`}
        </span>
        {!log.ready && !today && <Expect routine={routine} day={day} />}
      </div>
    );
  }

  const told = changing ? undefined : routine.progress.options.find((o) => o.id === progress);
  const markDone = (progress: string) => {
    const next = { ...log, done: [...log.done, { at: new Date().toISOString(), progress }] };
    void refresh(next);
    onDone?.();
  };

  return (
    <section className="routine">
      <p className="cook-section">{log.ready ? 'Ready' : `Day ${day}`}</p>
      <h1 className="cook-title">{today ? `Day ${day} is done` : `Log today's ${routine.task}`}</h1>

      {!today && told && (
        <div className="routine__log">
          <p className="cook-text">
            Since the last {routine.task}, you said it rose: <strong>{told.label.toLowerCase()}</strong>.
          </p>
          <button className="btn btn--primary btn--big" onClick={() => markDone(told.id)}>
            ✓ Day {day} is done
          </button>
          <button className="btn btn--ghost" onClick={() => setChanging(true)}>
            Change how much it rose
          </button>
        </div>
      )}
      {!today && !told && (
        <div className="routine__log">
          <p className="cook-text">{routine.progress.question}</p>
          <div className="choice__options" role="group" aria-label={routine.progress.question}>
            {routine.progress.options.map((o) => (
              <button key={o.id} className="choice__option" onClick={() => markDone(o.id)}>
                {o.emoji && <span aria-hidden>{o.emoji}</span>} {o.label}
              </button>
            ))}
          </div>
          <p className="cook-hint">Tap one once you've fed it. That marks today done.</p>
        </div>
      )}

      {today && !log.ready && <Expect routine={routine} day={day + 1} tomorrow />}

      <History log={log} routine={routine} />

      {!log.ready && day >= routine.readyFrom && (
        <ReadyCheck
          routine={routine}
          streak={streak}
          late={day > routine.usualDays}
          onReady={() => void refresh({ ...log, ready: new Date().toISOString(), ...(log.remind ? { remind: { ...log.remind, everyDays: 1 } } : {}) })}
        />
      )}
      {log.ready && routine.then && (
        <div className="routine__ready">
          <p className="cook-text">🎉 It's ready to bake with. Feed it, wait until it doubles (4–8 hours), then start the loaf.</p>
          <ThenLink slug={routine.then} />
        </div>
      )}

      <Reminders
        log={log}
        routine={routine}
        recipe={recipe}
        path={path}
        save={(next, ask) => refresh(next, ask)}
        stop={async () => {
          await clearReminders(topic).catch(() => undefined);
          const { remind: _gone, ...rest } = log;
          setLog(rest);
        }}
      />

      <details className="routine__over">
        <summary>Mold, or starting again?</summary>
        <p className="cook-text">Fuzzy mold, or pink or orange streaks, mean throwing out the whole starter. Scrape it into the trash, never the sink. Wipe the jar out with a paper towel, then wash it and start over from day 1.</p>
        <button
          className="btn btn--ghost"
          onClick={() => {
            if (!window.confirm('Start over from day 1? This clears your day count and log.')) return;
            void clearReminders(topic).catch(() => undefined);
            setLog(null);
            pick(routine.first);
          }}
        >
          Start over from day 1
        </button>
      </details>
    </section>
  );
}

/** What's normal on this day, so a quiet or smelly jar doesn't look like a failure. */
function Expect({ routine, day, tomorrow }: { routine: Routine; day: number; tomorrow?: boolean }) {
  const e = forDay(routine.expect, day);
  if (!e) return null;
  return (
    <p className="routine__expect">
      <strong>
        {tomorrow ? 'What to expect tomorrow' : 'What to expect today'}: {e.title}.
      </strong>{' '}
      {e.text}
    </p>
  );
}

function History({ log, routine }: { log: RoutineLog; routine: Routine }) {
  const recent = log.done.slice(-7);
  if (!recent.length) return null;
  const label = (id?: string) => routine.progress.options.find((o) => o.id === id);
  return (
    <ol className="routine__history" aria-label="Recent days">
      {recent.map((d) => {
        const o = label(d.progress);
        return (
          <li key={d.at}>
            <span>Day {dayNumber(log, new Date(d.at))}</span>
            <span>
              {o?.emoji && <span aria-hidden>{o.emoji} </span>}
              {o?.label ?? 'fed'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ReadyCheck({ routine, streak, late, onReady }: { routine: Routine; streak: number; late: boolean; onReady: () => void }) {
  const looksReady = streak >= READY_STREAK;
  return (
    <div className="routine__check">
      <h2 className="cook-sub">Is it ready?</h2>
      <ul className="plain-list">
        {routine.readySigns.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <p className="cook-text">
        {looksReady
          ? `It's doubled after the last ${streak} feedings. If it smells good too, it's ready.`
          : late
            ? "Not there yet? That's common. Keep feeding it every day; some starters take three weeks or more."
            : `Keep feeding it. Once it doubles after ${READY_STREAK} feedings in a row, it's ready.`}
      </p>
      <button className={`btn ${looksReady ? 'btn--primary' : 'btn--ghost'}`} onClick={onReady}>
        It's ready
      </button>
    </div>
  );
}

function Reminders({
  log,
  routine,
  recipe,
  path,
  save,
  stop,
}: {
  log: RoutineLog;
  routine: Routine;
  recipe: Recipe;
  path: string;
  save: (next: RoutineLog, ask: boolean) => Promise<PushState | undefined>;
  stop: () => Promise<void>;
}) {
  const [push, setPush] = useState<PushState | null>(null);
  const [time, setTime] = useState(log.remind?.time ?? timeOfDay(new Date(log.started)));
  const [everyDays, setEveryDays] = useState(log.remind?.everyDays ?? 1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let live = true;
    void reminderState().then((s) => live && setPush(s));
    return () => {
      live = false;
    };
  }, []);

  const turnOn = async () => {
    setBusy(true);
    setMessage('');
    const state = await save({ ...log, remind: { time, everyDays, via: 'push' } }, true);
    setBusy(false);
    if (state && state !== 'on') {
      setPush(state);
      setMessage(state === 'blocked' ? 'Notices are blocked for this site in your browser settings.' : "We couldn't turn on reminders. Try the calendar instead.");
    }
  };

  const addToCalendar = () => {
    const [h, m] = time.split(':').map(Number);
    const now = new Date();
    let first = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m);
    if (first <= now || doneToday(log, now)) first = new Date(first.getFullYear(), first.getMonth(), first.getDate() + everyDays, h, m);
    const title = log.ready ? 'Feed your sourdough starter' : routine.reminder.title.replace('Day {day}: ', '').replace(/^./, (c) => c.toUpperCase());
    downloadCalendar(
      recipe.slug,
      calendarFile({
        title,
        body: routine.reminder.body,
        url: linkTo(path),
        first,
        everyDays,
        count: everyDays === 1 ? 21 : 12,
        uid: `${recipe.slug}-${Date.now()}`,
      }),
    );
    void save({ ...log, remind: { time, everyDays, via: 'calendar' } }, false);
  };

  const on = log.remind?.via === 'push';
  const cadence = (
    <div className="routine__when">
      <label>
        Remind me at{' '}
        <input type="time" value={time} onChange={(e) => setTime(e.target.value || time)} step={900} />
      </label>
      {log.ready && (
        <div className="choice__options" role="radiogroup" aria-label="How often">
          {[
            { days: 1, label: 'Every day (on the counter)' },
            { days: 7, label: 'Once a week (in the fridge)' },
          ].map((o) => (
            <button key={o.days} role="radio" aria-checked={everyDays === o.days} className={`choice__option ${everyDays === o.days ? 'is-active' : ''}`} onClick={() => setEveryDays(o.days)}>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="routine__remind">
      <h2 className="cook-sub">Reminders</h2>
      {on ? (
        <>
          <p className="cook-text">
            🔔 We'll send a notice to this phone {log.remind!.everyDays === 1 ? 'every day' : 'once a week'} at {formatTimeOfDay(log.remind!.time)}.
          </p>
          {cadence}
          {(time !== log.remind!.time || everyDays !== log.remind!.everyDays) && (
            <button className="btn" disabled={busy} onClick={() => void turnOn()}>
              Save the new time
            </button>
          )}
          <button className="btn btn--ghost" onClick={() => void stop()}>
            Turn off reminders
          </button>
        </>
      ) : (
        <>
          {cadence}
          {push === 'needs-install' && (
            <p className="cook-hint">On iPhone, notices need this site on your Home Screen: tap Share, then “Add to Home Screen”, and open it from there. Or add the reminder to your calendar.</p>
          )}
          {push === 'blocked' && <p className="cook-hint">Notices are turned off for this site in your browser settings, so the calendar is the way to get a reminder here.</p>}
          {push !== null && push !== 'unsupported' && push !== 'needs-install' && push !== 'blocked' && (
            <button className="btn btn--primary" disabled={busy} onClick={() => void turnOn()}>
              🔔 Send a notice to this phone
            </button>
          )}
          <button className="btn btn--ghost" onClick={addToCalendar}>
            📅 Add to my calendar
          </button>
          {log.remind?.via === 'calendar' && <p className="cook-hint">Added to your calendar for {log.remind.everyDays === 1 ? 'the next 3 weeks' : 'the next 3 months'}.</p>}
          {message && <p className="cook-hint">{message}</p>}
        </>
      )}
    </div>
  );
}

/** "Bake your first loaf: My First Sourdough Loaf ›" */
function ThenLink({ slug }: { slug: string }) {
  const next = useRecipe(slug);
  return (
    <a className="btn btn--primary btn--big" href={href({ kind: 'recipe', slug })}>
      Next: {next.kind === 'ready' ? next.value.title : 'the loaf'} ›
    </a>
  );
}
