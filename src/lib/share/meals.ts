import { useCallback, useEffect, useRef, useState } from 'react';
import type { Meal, Recipe } from '../../api/types';
import { ADMIN_NAME } from '../../components/share/names';
import type { Route } from '../route';
import { ApiError, call, currentUser, photoAddress, type Message, type Question, type Stage, type SubmissionPhoto } from './api';
import type { Remote } from './useShare';

/**
 * Meals people send in: a saved checklist of dishes, each made, bought or either. A dish made from
 * a new recipe points at that recipe's own submission, which goes through its own steps.
 */
export type MealStage = 'building' | 'thinking' | 'questions' | 'review' | 'revising' | 'approval' | 'publishing' | 'live' | 'declined' | 'withdrawn';
export type DishWay = 'make' | 'buy' | 'either';

export interface SentDish {
  id: string;
  name: string;
  way?: DishWay | null;
  /** The slug of a recipe already in the box. */
  recipe?: string | null;
  /** What to pick up. */
  buy?: string | null;
  /** A recipe they sent in for it. */
  submission?: { id: string; title: string; stage: Stage; slug?: string | null; liveSlug?: string | null; needsYou: boolean } | null;
  ready: boolean;
}

export interface SentMeal {
  id: string;
  title: string;
  from?: string | null;
  story?: string | null;
  cuisine?: string | null;
  /** What they start first, in their words. */
  order?: string | null;
  stage: MealStage;
  ownerName: string;
  slug?: string | null;
  liveSlug?: string | null;
  isChange: boolean;
  createdAt: string;
  updatedAt: string;
  photos: SubmissionPhoto[];
  photosOnMeal: boolean;
  dishes: SentDish[];
  openQuestions: Question[];
  draft?: Meal | null;
  messages: Message[];
  ownerPreapproved?: boolean;
  ownerId?: string | null;
}

export interface MealSummary {
  id: string;
  title: string;
  stage: MealStage;
  needsYou: boolean;
  hasNews: boolean;
  ready: number;
  dishes: number;
  /** The recipes sent in for it, by id. */
  submissions: string[];
  liveSlug?: string | null;
  updatedAt: string;
}

export interface AdminMealSummary extends Omit<MealSummary, 'needsYou' | 'hasNews'> {
  ownerName: string;
  isChange: boolean;
  hidden: boolean;
}

/** A dish as it's saved. One without an id yet is new. */
export interface DishEdit {
  id?: string;
  name: string;
  way?: DishWay | null;
  recipe?: string | null;
  submission?: string | null;
  buy?: string | null;
}

export interface MealEdit {
  title: string;
  from?: string | null;
  story?: string | null;
  cuisine?: string | null;
  order?: string | null;
  dishes: DishEdit[];
}

/** The API's limits. */
export const MAX_DISHES = 12;
export const MAX_MEAL_PHOTOS = 3;

const at = (id: string) => `/api/recipes/meals/${id}`;

export const mealShare = {
  mine: () => call<MealSummary[]>('GET', '/api/recipes/meals'),
  get: (id: string) => call<SentMeal>('GET', at(id)),
  create: (meal: MealEdit) => call<{ id: string }>('POST', '/api/recipes/meals', meal),
  save: (id: string, meal: MealEdit) => call<void>('PUT', at(id), meal),
  addPhoto: (id: string, photo: Blob) => call<SubmissionPhoto>('POST', `${at(id)}/photos`, photo),
  removePhoto: (id: string, photoId: string) => call<void>('DELETE', `${at(id)}/photos/${photoId}`),
  /** Every dish is ready: on to the agent. */
  finish: (id: string) => call<void>('POST', `${at(id)}/finish`),
  answers: (id: string, answers: { questionId: string; answer: string }[]) => call<void>('POST', `${at(id)}/answers`, { answers }),
  review: (id: string, body: { send: boolean; note?: string }) => call<void>('POST', `${at(id)}/review`, body),
  /** Back to the checklist. On a live meal this starts a change. */
  reopen: (id: string) => call<void>('POST', `${at(id)}/reopen`),
  withdraw: (id: string) => call<void>('POST', `${at(id)}/withdraw`),
  remove: (id: string) => call<void>('DELETE', at(id)),
};

export const editOf = (dish: SentDish): DishEdit => ({ id: dish.id, name: dish.name, way: dish.way, recipe: dish.recipe, submission: dish.submission?.id, buy: dish.buy });

/** The meal as it's saved, with some of it changed. */
export const mealEdit = (m: SentMeal, change: Partial<MealEdit> = {}): MealEdit => ({
  title: m.title,
  from: m.from,
  story: m.story,
  cuisine: m.cuisine,
  order: m.order,
  dishes: m.dishes.map(editOf),
  ...change,
});

/** The draft as the meal page shows it: with the photos that will go on it. */
export function previewMeal(m: SentMeal, photosOn = m.photosOnMeal): Meal | undefined {
  if (!m.draft) return undefined;
  const photos = photosOn ? m.photos.map((p) => ({ src: photoAddress(p.url), caption: 'The whole meal' })) : [];
  return { ...m.draft, photos: photos.length ? photos : undefined };
}

export interface DishStatus {
  badge: string;
  tone: 'need' | 'wait' | 'live';
  /** What the dish is, under its name. */
  line: string;
  /** The words on the button that does its next thing. Only when it needs its owner. */
  cta?: string;
  /** Its recipe has something waiting for them, so it comes before dishes not started. */
  urgent?: boolean;
  /** Where tapping it goes; none opens the dish itself. */
  to?: Route;
}

/** What a recipe sent in is waiting for its owner to do, if anything. */
export const RECIPE_ASKS: Partial<Record<Stage, { badge: string; cta: string }>> = {
  new: { badge: 'Not sent yet', cta: 'Send in the recipe' },
  'check-reading': { badge: 'Check it', cta: 'Check our reading' },
  questions: { badge: 'Questions', cta: 'Answer our questions' },
  review: { badge: 'Check it', cta: 'Check the steps' },
};

/** Where a dish is, and the one thing to do next about it. `titleOf` names a recipe in the box. */
export function dishStatus(dish: SentDish, titleOf: (slug: string) => string | undefined): DishStatus {
  if (!dish.way) return { badge: 'Sort it out', tone: 'need', line: 'Make it or buy it?', cta: 'Make it or buy it?' };
  const makes = dish.way !== 'buy';
  const buys = dish.way !== 'make';
  const s = makes ? dish.submission : null;
  const to: Route | undefined = s ? { kind: 'share', id: s.id } : undefined;
  const line = [
    makes && (dish.recipe ? `Homemade: ${titleOf(dish.recipe) ?? dish.recipe}` : 'Homemade'),
    buys && (dish.buy ? `🛒 ${dish.buy}` : 'Store-bought'),
  ]
    .filter(Boolean)
    .join(', or ');

  if (s && !s.liveSlug && (s.stage === 'declined' || s.stage === 'withdrawn')) {
    return {
      badge: 'Pick another way',
      tone: 'need',
      line: s.stage === 'declined' ? "The recipe wasn't added" : 'You stopped its recipe',
      cta: 'Pick another way',
      urgent: true,
    };
  }
  // Its recipe's next step comes before anything missing from the dish, so tapping it carries on.
  const asks = s && RECIPE_ASKS[s.stage];
  if (asks) return { ...asks, tone: 'need', line, urgent: s.stage !== 'new', to };
  if (makes && !dish.recipe && !s) return { badge: 'Needs a recipe', tone: 'need', line, cta: 'Add its recipe' };
  if (buys && !dish.buy) return { badge: 'What to buy?', tone: 'need', line, cta: 'Say what to buy' };
  if (dish.ready) {
    const badge = !s ? 'Ready ✓' : s.liveSlug ? 'In the box ✓' : s.stage === 'publishing' ? 'Going live ✓' : `With ${ADMIN_NAME} ✓`;
    return { badge, tone: 'live', line };
  }
  return { badge: "We're on it", tone: 'wait', line, to };
}

/** The next dish that needs its owner: one with something waiting first, then in the order listed. */
export function nextDish(dishes: SentDish[], titleOf: (slug: string) => string | undefined, except?: string): { dish: SentDish; status: DishStatus } | undefined {
  const waiting = dishes.map((dish) => ({ dish, status: dishStatus(dish, titleOf) })).filter((x) => x.status.cta && x.dish.id !== except);
  return waiting.find((x) => x.status.urgent) ?? waiting[0];
}

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** The box recipe a dish is most likely to be, from its name. */
export function matchingRecipe(name: string, recipes: Recipe[]): Recipe | undefined {
  const dish = words(name);
  if (dish.length < 4) return undefined;
  return (
    recipes.find((r) => words(r.title) === dish) ??
    recipes.find((r) => {
      const title = words(r.title);
      return ` ${title} `.includes(` ${dish} `) || ` ${dish} `.includes(` ${title} `);
    })
  );
}

const WITH_US = new Set<string>(['reading', 'thinking', 'revising', 'approval', 'publishing']);

/** One meal, kept fresh while anything in it is with the agent, the admin or the publish step. */
export function useSentMeal(id: string | undefined): [Remote<SentMeal>, () => Promise<void>] {
  const [state, setState] = useState<Remote<SentMeal>>({ kind: 'loading' });
  const live = useRef(true);
  const load = useCallback(async () => {
    if (!id) return;
    try {
      const value = await mealShare.get(id);
      if (live.current) setState({ kind: 'ready', value });
    } catch (e) {
      if (live.current) setState((s) => (s.kind === 'ready' ? s : { kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'error', String(e)) }));
    }
  }, [id]);
  useEffect(() => {
    live.current = true;
    void load();
    return () => {
      live.current = false;
    };
  }, [load]);

  const waiting = state.kind === 'ready' && (WITH_US.has(state.value.stage) || state.value.dishes.some((d) => d.submission && WITH_US.has(d.submission.stage)));
  useEffect(() => {
    if (!waiting) return;
    const tick = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const timer = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [waiting, load]);
  return [state, load];
}

/** The meals this browser has started. Empty without a sharing identity, and until they load. */
export function useMyMeals(): MealSummary[] {
  const [list, setList] = useState<MealSummary[]>([]);
  useEffect(() => {
    if (!currentUser()) return;
    let live = true;
    mealShare
      .mine()
      .then((value) => live && setList(value ?? []))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return list;
}

export const mealGoing = (m: { stage: MealStage }) => !['live', 'declined', 'withdrawn'].includes(m.stage);
