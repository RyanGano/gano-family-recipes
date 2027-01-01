import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import type { Advice, Recipe, Step } from '../api/types';
import type { CookStep } from '../lib/cookSteps';
import { findIngredient, formatTimerLength, nightBeforeNotice, scaleIngredient, scaleUse, timerChimes } from '../lib/format';
import { toggle, useChecked, useCookLevel, useLastStep, useScale, useTextSize, type CookLevel } from '../lib/prefs';
import { go, href } from '../lib/route';
import { playBlip } from '../lib/sound';
import { adviceSpeech, ingredientsSpeech, screenSpeech } from '../lib/speech';
import { CookPhotoShare } from './CookPhotoShare';
import { GoesWith } from './GoesWith';
import { parseBoolean, useStored } from '../lib/storage';
import { useTimers } from '../lib/timers';
import { useCookSteps, useRecipe } from '../lib/useRecipes';
import { liveHost, photoUrl, type RecipeHost } from '../lib/recipeHost';
import { speak, speechSupported, stopSpeaking, useVoiceCommands, type VoiceCommand } from '../lib/voice';
import { useHandsFree, useHandsFreeSetting } from '../lib/handsFree';
import { isVoiceProblem, VoiceHelp } from './VoiceHelp';
import { Amount } from './Amount';
import { GlossaryText } from './GlossaryText';
import { StepCheckPanel } from './StepCheckPanel';
import { StepWarning } from './StepWarning';
import { clearReminders } from '../lib/reminders';
import { adviceDay, adviceFor, clearRoutineLog, readRoutineLog } from '../lib/routine';
import { chosenOption, withAnswer } from '../lib/stepCheck';
import { SubstituteButton } from './SubstituteButton';
import { ScalePicker } from './ScalePicker';
import { ChoicePicker } from './ChoicePicker';
import { applyPicks, noteText, usePicks, type Picks } from '../lib/choices';
import { TimerTray } from './TimerTray';
import { RoutinePanel } from './RoutinePanel';
import { TimerNotice } from './TimerNotice';

/**
 * Full-screen, one-step-at-a-time cooking.
 *   screen 0          gather ingredients & equipment
 *   screens 1..N      the steps
 *   screen N+1        all done
 * Change steps with the big buttons, a swipe, arrow keys, or your voice.
 */
export function CookMode({ slug, step }: { slug: string; step: number }) {
  const loaded = useRecipe(slug);
  const host = useMemo(() => liveHost(slug), [slug]);
  if (loaded.kind === 'missing') {
    go({ kind: 'box' }, { replace: true });
    return null;
  }
  if (loaded.kind === 'loading') return <div className="cook" />;
  return <CookLoaded base={loaded.value} host={host} step={step} />;
}

/** Extra controls a draft shows over cook mode, given the step on screen (none on gather and done). */
type Extra = (step: Step | undefined) => ReactNode;

/** Cook mode for a recipe that isn't in the box: a draft sent in through "Share a recipe". */
export function DraftCookMode({ recipe, host, step, extra }: { recipe: Recipe; host: RecipeHost; step: number; extra?: Extra }) {
  return <CookLoaded base={recipe} host={host} step={step} extra={extra} />;
}

function CookLoaded({ base, host, step, extra }: { base: Recipe; host: RecipeHost; step: number; extra?: Extra }) {
  const [picks, setPicks] = usePicks(host.key);
  const [level, setLevel] = useCookLevel();
  // Kept here, above the steps, so tapping the mic off lasts until the cook leaves this recipe.
  const [micOff, setMicOff] = useState(false);
  const quick = level === 'experienced' && base.quickSteps?.length ? base.quickSteps : undefined;
  const recipe = useMemo(() => applyPicks(quick ? { ...base, steps: quick } : base, picks), [base, quick, picks]);
  const screens = useCookSteps(recipe, !!quick);
  if (!screens) return <div className="cook" />;
  const levels = base.quickSteps?.length
    ? {
        level,
        setLevel,
        counts: {
          guided: applyPicks(base, picks).steps.length,
          experienced: applyPicks({ ...base, steps: base.quickSteps }, picks).steps.length,
        },
      }
    : undefined;
  return <CookView recipe={recipe} host={host} screens={screens} requested={step} picks={picks} setPicks={setPicks} extra={extra} levels={levels} micOff={micOff} setMicOff={setMicOff} />;
}

function CookView({
  recipe,
  host,
  extra,
  screens,
  requested,
  picks,
  setPicks,
  levels,
  micOff,
  setMicOff,
}: { recipe: Recipe; host: RecipeHost; screens: CookStep[]; requested: number; picks: Picks; setPicks: (p: Picks) => void; extra?: Extra; levels?: Levels; micOff: boolean; setMicOff: (off: boolean) => void }) {
  const total = screens.length;
  const last = total + 1;
  const index = Math.min(Math.max(requested, 0), last);
  const screen: CookStep | undefined = index >= 1 && index <= total ? screens[index - 1] : undefined;
  const step = screen?.step;

  const [scale, setScale] = useScale(host.key);
  const [checked, setChecked] = useChecked(host.key);
  const [, setLastStep] = useLastStep(host.key);
  const [textSize, setTextSize] = useTextSize();
  const [readAloud, setReadAloud] = useStored('readAloud.enabled', parseBoolean, false);
  const [speaking, setSpeaking] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [toast, setToast] = useState('');
  const timers = useTimers();

  const goTo = useCallback(
    (n: number) => go(host.cook(Math.min(Math.max(n, 0), last)), { replace: true }),
    [host, last],
  );
  const back = useCallback(() => goTo(index - 1), [goTo, index]);

  // Remember where we are so the recipe card can offer "pick up at step N".
  useEffect(() => {
    setLastStep(index > total ? 0 : index);
  }, [index, total, setLastStep]);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? '' : t)), 2200);
  }, []);

  // A step's check ("what do you see?"): answers count for the day they were given.
  const day = recipe.routine && !host.draft ? adviceDay(readRoutineLog(recipe.slug), new Date()) : undefined;
  const answer = screen?.step.check && chosenOption(screen.step.check, checked, screen.key, day);
  const stopped = !!answer && adviceFor(answer, day).tone === 'stop';
  const next = useCallback(() => {
    if (stopped) flash('Don’t feed this one. Start over, or change your answer.');
    else goTo(index + 1);
  }, [stopped, flash, goTo, index]);
  const progressStep = recipe.steps.find((s) => s.check?.logsProgress);
  const progress = progressStep && chosenOption(progressStep.check!, checked, progressStep.id, day)?.id;

  const startRoutineOver = () => {
    const routine = recipe.routine;
    if (!routine || !window.confirm('Start over from day 1? This clears your day count and log.')) return;
    void clearReminders(recipe.slug).catch(() => undefined);
    clearRoutineLog(recipe.slug);
    setChecked([]);
    setPicks({ ...picks, [routine.choice]: routine.first });
    goTo(0);
  };

  const say = useCallback(
    (text: string) => speak(text, { onStart: () => setSpeaking(true), onEnd: () => setSpeaking(false) }),
    [],
  );

  // Read each new screen aloud when "read aloud" is on.
  useEffect(() => {
    if (readAloud) say(screenSpeech(recipe, screens, index, scale));
    return () => stopSpeaking();
  }, [index, readAloud]);

  const startStepTimer = useCallback(() => {
    const timer = step?.timers?.[0];
    if (!timer) {
      flash('No timer on this step');
      return;
    }
    const running = timers.timers.some((t) => t.recipeSlug === host.key && t.step === index && t.label === timer.label);
    if (running) {
      flash(`${timer.label} timer is already going`);
      return;
    }
    timers.start({ timer, recipeSlug: host.key, step: index, jumpTo: host.draft ? href(host.cook(index)) : undefined });
    flash(`Started ${formatTimerLength(timer)} timer`);
  }, [step, timers, host, index, flash]);

  const onVoice = useCallback(
    (cmd: VoiceCommand, heard: string) => {
      playBlip();
      switch (cmd) {
        case 'next':
          flash(`“${heard}” → next`);
          next();
          break;
        case 'back':
          flash(`“${heard}” → back`);
          back();
          break;
        case 'repeat':
          say(screenSpeech(recipe, screens, index, scale));
          break;
        case 'ingredients':
          say(ingredientsSpeech(recipe, screens, index, scale));
          break;
        case 'timer':
          startStepTimer();
          break;
        case 'stop':
          stopSpeaking();
          timers.dismissRinging();
          flash('Stopped');
          break;
        default: {
          const _exhaustive: never = cmd;
          return _exhaustive;
        }
      }
    },
    [next, back, say, recipe, index, scale, startStepTimer, timers, flash],
  );

  // Listening by itself is for cooking: not for looking over a draft, and not once it's all done.
  const [handsFreeSetting] = useHandsFreeSetting();
  const handsFree = handsFreeSetting && !host.draft && index <= total;
  const voice = useVoiceCommands({ paused: speaking, onlyCommands: handsFree, onCommand: onVoice });
  const { waiting: waitingForTap } = useHandsFree(voice, handsFree && !micOff, () => flash('Voice control couldn’t start. Tap 🎤 for help.'));
  const voiceOn = voice.status === 'listening' || voice.status === 'starting';
  const [voiceHelpDismissed, setVoiceHelpDismissed] = useState(true);
  const voiceProblem = isVoiceProblem(voice.status) && !voiceHelpDismissed ? voice.status : undefined;

  useEffect(() => {
    if (voice.status !== 'listening') return;
    flash('Listening. Say “next”, “back”, “repeat”, “start timer” or “stop”.');
    // Hands-free starts again by itself, so losing the mic later needs no help panel.
    if (handsFree) setVoiceHelpDismissed(true);
  }, [voice.status, handsFree, flash]);

  // Keyboard: → / space / enter = next, ← = back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        back();
      } else if (e.key === 'Escape') {
        go(host.card);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, back, host]);

  // Swipe left/right anywhere on the step.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) next();
      else back();
    }
  };

  // Scroll each new step to the top.
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bodyRef.current?.scrollTo(0, 0);
  }, [index]);

  const nextStep = index < total ? screens[index].step : undefined;
  const nextLabel = index === 0 ? 'Start step 1' : index === total ? 'Finish' : index > total ? 'Done' : 'Next';

  // Called straight from the tap: phones only allow the microphone prompt during a tap.
  const toggleVoice = () => {
    if (voiceOn) {
      setMicOff(true);
      voice.stop();
      return;
    }
    setVoiceHelpDismissed(false);
    // Hands-free starts it as this clears, still within the tap.
    if (handsFree && micOff) setMicOff(false);
    else voice.start();
  };
  const toggleReadAloud = () => {
    if (readAloud) stopSpeaking();
    else say(screenSpeech(recipe, screens, index, scale));
    setReadAloud(!readAloud);
  };

  return (
    <div className={`cook cook--size-${textSize} ${host.draft ? 'is-draft' : ''}`}>
      {host.draft && (
        <div className="draft-ribbon">Draft · not in the recipe box yet</div>
      )}
      <header className="cook-top">
        <a className="icon-btn icon-btn--light" href={href(host.card)} aria-label="Close cook mode">
          ✕
        </a>
        <button className="cook-top__title" onClick={() => setShowSteps(true)} aria-label="Show all steps">
          <span className="cook-top__name">{recipe.title}</span>
          <span className="cook-top__count">
            {index === 0 ? 'Get ready' : !screen ? 'Done!' : `Step ${screen.num} of ${recipe.steps.length}`} ▾
          </span>
        </button>
        <div className="cook-top__tools">
          {voice.status !== 'unsupported' && (
            <button
              className={`icon-btn icon-btn--light ${voiceOn ? 'is-on' : ''}`}
              onClick={toggleVoice}
              aria-pressed={voiceOn}
              aria-label="Voice control"
              title="Voice control"
            >
              🎤
            </button>
          )}
          {speechSupported() && (
            <button
              className={`icon-btn icon-btn--light ${readAloud ? 'is-on' : ''}`}
              onClick={toggleReadAloud}
              aria-pressed={readAloud}
              aria-label="Read steps aloud"
              title="Read steps aloud"
            >
              🔊
            </button>
          )}
          <button
            className="icon-btn icon-btn--light"
            onClick={() => setTextSize((textSize + 1) % 3)}
            aria-label="Change text size"
            title="Text size"
          >
            Aa
          </button>
        </div>
      </header>

      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(index, total)}>
        {screens.map((s, i) => (
          <button
            key={s.key}
            className={`progress__seg ${s.part ? 'progress__seg--part' : ''} ${i + 1 < index ? 'done' : ''} ${i + 1 === index ? 'current' : ''}`}
            onClick={() => goTo(i + 1)}
            aria-label={`Go to step ${s.num}: ${s.step.title}`}
          />
        ))}
      </div>

      {voice.status === 'listening' && (
        <div className="listening">
          <span className="listening__dot" /> {speaking ? 'Reading…' : voice.lastHeard ? `Heard “${voice.lastHeard}”` : 'Listening…'}
        </div>
      )}

      {waitingForTap && <div className="listening">Tap anywhere to start listening</div>}

      <div className="cook-body" ref={bodyRef} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="cook-card">
          {index === 0 && <GatherScreen levels={levels} recipe={recipe} screens={screens} scale={scale} setScale={setScale} picks={picks} setPicks={setPicks} checked={checked} setChecked={setChecked} />}
          {screen && (
            <StepScreen
              recipeSlug={host.key}
              screen={screen}
              index={index}
              scale={scale}
              checked={checked}
              setChecked={setChecked}
              onStartTimer={startStepTimer}
              day={day}
              onAnswer={(advice) => readAloud && say(adviceSpeech(advice))}
              onStartOver={recipe.routine && !host.draft ? startRoutineOver : undefined}
            />
          )}
          {index > total && (
            <FinishScreen
              recipe={recipe}
              draft={host.draft}
              picks={picks}
              setPicks={setPicks}
              progress={progress}
              onDayDone={() => setChecked([])}
              onRestart={() => {
                setChecked([]);
                goTo(0);
              }}
            />
          )}
        </div>
      </div>

      <TimerTray placement="docked" currentStep={index} />

      <nav className="cook-nav">
        <button className="btn cook-nav__back" onClick={back} disabled={index === 0} aria-label="Previous step">
          ‹ Back
        </button>
        {index <= total ? (
          <button className="btn btn--primary cook-nav__next" onClick={next}>
            <span>{nextLabel} ›</span>
            {nextStep && index > 0 && <small>{stopped ? 'Not with this one' : nextStep.title}</small>}
          </button>
        ) : (
          <a className="btn btn--primary cook-nav__next" href={href(host.card)}>
            <span>Back to the card</span>
          </a>
        )}
      </nav>

      {extra?.(step)}
      {toast && <div className="toast" role="status">{toast}</div>}

      {voiceProblem && (
        <VoiceHelp
          problem={voiceProblem}
          onRetry={() => {
            setVoiceHelpDismissed(false);
            voice.start();
          }}
          onClose={() => setVoiceHelpDismissed(true)}
        />
      )}

      {showSteps && (
        <div className="sheet" onClick={() => setShowSteps(false)}>
          <div className="sheet__panel" onClick={(e) => e.stopPropagation()}>
            <div className="sheet__head">
              <h2 className="hand-title">All steps</h2>
              <button className="icon-btn" onClick={() => setShowSteps(false)} aria-label="Close">
                ✕
              </button>
            </div>
            <ol className="step-list">
              <li>
                <button className={index === 0 ? 'is-current' : ''} onClick={() => { goTo(0); setShowSteps(false); }}>
                  <span className="step-list__num">·</span> Gather ingredients
                </button>
              </li>
              {screens.map((s, i) => (
                <li key={s.key} className={s.part ? 'step-list__part' : undefined}>
                  <button className={index === i + 1 ? 'is-current' : ''} onClick={() => { goTo(i + 1); setShowSteps(false); }}>
                    <span className="step-list__num">{s.num}</span>
                    <span>
                      {s.step.title}
                      <small>{s.part ? s.part.recipe.title : s.step.section}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}

/** The guided / experienced switch, offered when the recipe has `quickSteps`. */
interface Levels {
  level: CookLevel;
  setLevel: (l: CookLevel) => void;
  /** How many steps each version has, shown on its button. */
  counts: Record<CookLevel, number>;
}

const steps = (n: number) => `${n} step${n === 1 ? '' : 's'}`;

function LevelPicker({ levels }: { levels: Levels }) {
  const options: { id: CookLevel; label: string; detail: string }[] = [
    { id: 'guided', label: 'Walk me through it', detail: `${steps(levels.counts.guided)}, with tips` },
    { id: 'experienced', label: 'I know my way around', detail: `${steps(levels.counts.experienced)}, no tips` },
  ];
  return (
    <fieldset className="level-picker">
      <legend>How much help?</legend>
      {options.map((o) => (
        <button key={o.id} className={`level-picker__opt ${levels.level === o.id ? 'is-on' : ''}`} aria-pressed={levels.level === o.id} onClick={() => levels.setLevel(o.id)}>
          <strong>{o.label}</strong>
          <small>{o.detail}</small>
        </button>
      ))}
    </fieldset>
  );
}

interface CheckProps {
  checked: string[];
  setChecked: (next: string[]) => void;
}

function GatherScreen({
  levels,
  recipe,
  screens,
  scale,
  setScale,
  picks,
  setPicks,
  checked,
  setChecked,
}: { levels?: Levels; recipe: Recipe; screens: CookStep[]; scale: number; setScale: (s: number) => void; picks: Picks; setPicks: (p: Picks) => void } & CheckProps) {
  // A folded-in recipe's ingredients are listed under the ingredient it makes.
  const madeFrom = (ingredientId: string) => screens.find((s) => s.part?.ingredient.id === ingredientId);
  const rows = recipe.ingredients.flatMap((ing) => {
    const folded = madeFrom(ing.id);
    return [
      `ing:${ing.id}`,
      ...(folded?.part ? folded.part.recipe.ingredients.map((x) => `ing:${ing.id}/${x.id}`) : []),
    ];
  });
  const gathered = rows.filter((id) => checked.includes(id)).length;
  const aheadNotice = nightBeforeNotice(recipe);
  return (
    <>
      <p className="cook-section">Before you start</p>
      <h1 className="cook-title">Gather everything</h1>
      {aheadNotice && (
        <p className="ahead-notice">
          <span aria-hidden>🌙</span> {aheadNotice}
        </p>
      )}
      {recipe.routine && <RoutinePanel recipe={recipe} picks={picks} setPicks={setPicks} compact />}
      {levels && <LevelPicker levels={levels} />}
      <ScalePicker recipe={recipe} scale={scale} onChange={setScale} />
      <ChoicePicker recipe={recipe} picks={picks} onChange={setPicks} />
      <p className="cook-hint">
        You can tap each one as you set it out · {gathered} of {rows.length}
      </p>
      {recipe.sections.map((section) => {
        const items = recipe.ingredients.filter((i) => i.section === section);
        if (!items.length) return null;
        return (
          <div key={section}>
            {recipe.sections.length > 1 && <h2 className="cook-sub">{section}</h2>}
            <ul className="cook-ingredients">
              {items.map((ing) => {
                const id = `ing:${ing.id}`;
                const done = checked.includes(id);
                const folded = madeFrom(ing.id);
                return (
                  <li key={ing.id}>
                    <button className={`check-row check-row--big ${done ? 'is-done' : ''}`} onClick={() => setChecked(toggle(checked, id))} aria-pressed={done}>
                      <span className="box" aria-hidden>{done ? '✓' : ''}</span>
                      <span>
                        <Amount line={scaleIngredient(ing, { scale })} />
                      </span>
                    </button>
                    <SubstituteButton ingredient={ing} use={{ scale }} />
                    {folded?.part && (
                      <ul className="cook-ingredients cook-ingredients--made-from" aria-label={`For the ${ing.name}`}>
                        {folded.part.recipe.ingredients.map((x) => {
                          const subId = `ing:${ing.id}/${x.id}`;
                          const subDone = checked.includes(subId);
                          return (
                            <li key={x.id}>
                              <button className={`check-row ${subDone ? 'is-done' : ''}`} onClick={() => setChecked(toggle(checked, subId))} aria-pressed={subDone}>
                                <span className="box" aria-hidden>{subDone ? '✓' : ''}</span>
                                <span>
                                  <Amount line={scaleIngredient(x, { scale: scale * folded.factor })} />
                                </span>
                              </button>
                              <SubstituteButton ingredient={x} use={{ scale: scale * folded.factor }} />
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {recipe.equipment?.length ? (
        <>
          <h2 className="cook-sub">Equipment</h2>
          <ul className="plain-list cook-equipment">
            {recipe.equipment.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </>
      ) : null}
      <div className="cook-howto">
        <strong>How to move between steps</strong>
        <span>Tap Next / Back, swipe left or right, or turn on 🎤 and say “next”.</span>
      </div>
    </>
  );
}

function StepScreen({
  recipeSlug,
  screen,
  index,
  scale: chosenScale,
  checked,
  setChecked,
  onStartTimer,
  day,
  onAnswer,
  onStartOver,
}: {
  /** The recipe being cooked; timers belong to it even on folded-in steps. */
  recipeSlug: string;
  screen: CookStep;
  index: number;
  scale: number;
  onStartTimer: () => void;
  /** Day of the recipe's routine, for a check whose answers depend on it. */
  day: number | undefined;
  onAnswer: (advice: Advice) => void;
  onStartOver?: () => void;
} & CheckProps) {
  const { timers } = useTimers();
  const { step, owner: recipe, key, num, part } = screen;
  const scale = chosenScale * screen.factor;
  return (
    <>
      <p className="cook-section">
        {step.section}
        {part && <span className="badge badge--soft">{part.recipe.title} · {part.n} of {part.of}</span>}
        {step.whileWaiting && <span className="badge badge--soft">while you wait</span>}
        {step.nightBefore && (
          <span className="badge badge--night">🌙 night before{step.nightBefore === 'recommended' ? ' · optional' : ''}</span>
        )}
      </p>
      <h1 className="cook-title">
        <span className="cook-title__num">{num}</span>
        {step.title}
      </h1>

      {step.temperature && (
        <div className="temp">
          <span aria-hidden>🔥</span> {step.temperature.label ?? 'Oven'} {step.temperature.degrees}°{step.temperature.unit}
        </div>
      )}

      {step.uses?.length ? (
        <ul className="cook-ingredients">
          {step.uses.map((u) => {
            const id = `add:${key}:${u.ref}`;
            const done = checked.includes(id);
            return (
              <li key={u.ref}>
                <button className={`check-row check-row--big ${done ? 'is-done' : ''}`} onClick={() => setChecked(toggle(checked, id))} aria-pressed={done}>
                  <span className="box" aria-hidden>{done ? '✓' : ''}</span>
                  <span>
                    <Amount line={scaleUse(recipe, u, scale)} />
                  </span>
                </button>
                <SubstituteButton ingredient={findIngredient(recipe, u.ref)} use={{ scale, fraction: u.fraction, quantity: u.quantity, maxQuantity: u.maxQuantity }} />
              </li>
            );
          })}
        </ul>
      ) : null}

      {step.warning && <StepWarning text={step.warning} />}

      <p className="cook-text">
        <GlossaryText key={key} text={step.text} />
      </p>

      {step.picture && <img className="step-picture" src={photoUrl(step.picture.src)} alt={step.picture.alt} />}

      {step.checklist?.length ? (
        <ol className="cook-checklist">
          {step.checklist.map((c, i) => {
            const id = `chk:${key}:${i}`;
            const done = checked.includes(id);
            return (
              <li key={id}>
                <button className={`check-row check-row--big ${done ? 'is-done' : ''}`} onClick={() => setChecked(toggle(checked, id))} aria-pressed={done}>
                  <span className="box box--num" aria-hidden>{done ? '✓' : i + 1}</span>
                  <span>{c.use ? <Amount line={scaleUse(recipe, c.use, scale)} /> : c.text}</span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}

      {step.check && (
        <StepCheckPanel
          check={step.check}
          chosen={chosenOption(step.check, checked, key, day)}
          day={day}
          onChoose={(option) => {
            setChecked(withAnswer(checked, key, day, option?.id));
            if (option) onAnswer(adviceFor(option, day));
          }}
          onStartOver={onStartOver}
        />
      )}

      {step.timers?.map((t) => {
        const active = timers.find((a) => a.recipeSlug === recipeSlug && a.step === index && a.label === t.label);
        return (
          <div key={t.label} className="step-timer">
            {active ? (
              <p className="step-timer__running">
                ⏱ {t.label} timer is {active.phase.kind === 'paused' ? 'paused' : active.phase.kind === 'ringing' ? 'done' : 'running'} (see the bar below)
              </p>
            ) : (
              <button className="btn btn--timer btn--big" onClick={onStartTimer}>
                <span>⏱ Start {formatTimerLength(t)} timer</span>
                {t.maxSeconds ? <small>{timerChimes(t)}</small> : null}
              </button>
            )}
            {t.doneWhen && <p className="step-timer__done">Done when: {t.doneWhen}</p>}
            {active && <TimerNotice timer={active} />}
          </div>
        );
      })}

      {step.tip && (
        <aside className="tip">
          <span className="tip__label">Tip</span> <GlossaryText key={key} text={step.tip} />
        </aside>
      )}
    </>
  );
}

function FinishScreen({
  recipe,
  draft,
  onRestart,
  picks,
  setPicks,
  progress,
  onDayDone,
}: {
  recipe: Recipe;
  draft: boolean;
  onRestart: () => void;
  picks: Picks;
  setPicks: (p: Picks) => void;
  progress?: string;
  onDayDone: () => void;
}) {
  if (recipe.routine && !draft) {
    return (
      <div className="finish">
        <RoutinePanel recipe={recipe} picks={picks} setPicks={setPicks} onDone={onDayDone} progress={progress} />
        {recipe.notes?.length ? (
          <>
            <h2 className="cook-sub">Good to know</h2>
            <ul className="plain-list">
              {recipe.notes.map(noteText).map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    );
  }
  return (
    <div className="finish">
      <p className="cook-section">All done</p>
      <h1 className="cook-title">Enjoy your {recipe.title}!</h1>
      <p className="finish__heart" aria-hidden>
        ♥
      </p>
      {!draft && <CookPhotoShare slug={recipe.slug} title={recipe.title} invite="Share a photo of how it turned out" />}
      {recipe.goesWith?.length ? (
        <>
          <p className="cook-section">Goes with</p>
          <GoesWith recipe={recipe} />
        </>
      ) : null}
      {recipe.notes?.length ? (
        <ul className="plain-list">
          {recipe.notes.map(noteText).map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
      <button className="btn btn--ghost" onClick={onRestart}>
        Start over
      </button>
    </div>
  );
}
