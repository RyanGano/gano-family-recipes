import type { AlsoChange, Drafted } from '../../api/basedOn';
import type { Meal, Recipe } from '../../api/types';
import type { AdminMealSummary, SentMeal } from './meals';

/**
 * The client for "Share a recipe". The server is the shared Build My App API, which keeps the
 * submissions, photos and conversation; this site only shows them. Its address is set at build
 * time (VITE_SHARE_API_URL); without one, sharing is turned off.
 */
export const apiBase = (import.meta.env.VITE_SHARE_API_URL ?? '').replace(/\/$/, '');
export const sharingEnabled = apiBase.length > 0;

export type Stage =
  | 'new'
  | 'reading'
  | 'check-reading'
  | 'thinking'
  | 'questions'
  | 'review'
  | 'revising'
  | 'approval'
  | 'publishing'
  | 'live'
  | 'declined'
  | 'withdrawn';

export interface Question {
  id: string;
  text: string;
  choices: string[];
}

export interface Answer {
  questionId: string;
  question: string;
  answer: string;
}

export interface StepNote {
  step: string;
  note: string;
}

export interface FilledCheck {
  index: number;
  ok: boolean;
  note?: string | null;
}

export interface Message {
  id: number;
  author: 'user' | 'agent' | 'admin';
  kind: string;
  body: string;
  questions?: Question[] | null;
  answers?: Answer[] | null;
  notes?: StepNote[] | null;
  filled?: FilledCheck[] | null;
  url?: string | null;
  private: boolean;
  at: string;
}

export interface SubmissionPhoto {
  id: string;
  role: 'card' | 'dish';
  url: string;
}

export interface Submission {
  id: string;
  title: string;
  from?: string | null;
  story?: string | null;
  sourceText?: string | null;
  stage: Stage;
  ownerName: string;
  slug?: string | null;
  liveSlug?: string | null;
  isChange: boolean;
  createdAt: string;
  updatedAt: string;
  photos: SubmissionPhoto[];
  transcript?: { text: string; unclear: { text: string; guesses: string[] }[] } | null;
  openQuestions: Question[];
  /** `alsoChange` is on a change that also rewrites what a recipe based on this one words its own way. */
  draft?: (Drafted & { alsoChange?: AlsoChange }) | null;
  filled: { text: string; where: string }[];
  changed: string[];
  flags: string[];
  cardPhotosOnRecipe: boolean;
  dishPhotoOnRecipe: boolean;
  messages: Message[];
  /** The admin pre-approved this sender: what they send goes in the box without his review. To the sender, false on a draft with a food-safety flag. */
  ownerPreapproved?: boolean;
  /** Only the admin sees this. */
  ownerId?: string | null;
  /** The slug of the recipe in the box this is the sender's version of. */
  basedOn?: string | null;
  /** The meal it was sent in for. */
  meal?: { id: string; title: string } | null;
}

export interface SubmissionSummary {
  id: string;
  title: string;
  stage: Stage;
  needsYou: boolean;
  hasNews: boolean;
  liveSlug?: string | null;
  updatedAt: string;
}

/** Someone whose recipes, changes and photos go up without waiting for the admin. */
export interface PreapprovedSender {
  id: string;
  name: string;
  since: string;
}

/** A photo someone took of a recipe they made. It shows on the recipe once it's approved. */
export interface CookPhoto {
  id: string;
  /** The recipe's slug, or `meal/<slug>` for a meal. */
  recipe: string;
  url: string;
  by: string;
  status: 'waiting' | 'approved' | 'rejected';
  at: string;
  /** Why the API turned it away on arrival. Only on rejected photos, which have no image. */
  reason?: string | null;
  /** Who sent it. Only the admin sees this. */
  ownerId?: string | null;
}

export interface AdminSummary {
  id: string;
  title: string;
  stage: Stage;
  ownerName: string;
  flags: number;
  isChange: boolean;
  liveSlug?: string | null;
  updatedAt: string;
  /** Hidden from the inbox by the admin. Nothing is deleted; it can be put back, and any move brings it back. */
  hidden?: boolean;
}

/**
 * Whether the sender may ask the agent to look again: once per recipe, and only when the agent
 * (not the admin) turned it down. The API makes the same check.
 */
export function canReconsider(s: Submission): boolean {
  if (s.stage !== 'declined') return false;
  const declined = [...s.messages].reverse().find((m) => m.kind === 'declined');
  return declined?.author === 'agent' && !s.messages.some((m) => m.kind === 'reconsider' && m.author === 'user');
}

const DECISIONS = new Set(['sent-for-approval', 'approved', 'sent-back', 'recalled', 'change', 'reconsider']);

/**
 * Whether the admin may take back a recipe he sent back: it's with the agent or the sender, and
 * sending it back was the last decision on it. The API makes the same check.
 */
export function canRecall(s: Submission): boolean {
  if (!s.draft || !['thinking', 'questions', 'review', 'revising'].includes(s.stage)) return false;
  return [...s.messages].reverse().find((m) => DECISIONS.has(m.kind))?.kind === 'sent-back';
}

/** A refusal from the API, with its short reason and a title fit to show. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly reason: string,
    message: string,
  ) {
    super(message);
  }
}

const USER_KEY = 'share.user';

export interface ShareUser {
  id: string;
  name: string;
  token: string;
}

/** The browser's sharing identity: a name and a secret token, no account. */
export function currentUser(): ShareUser | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(USER_KEY) ?? 'null');
    if (raw && typeof raw === 'object' && 'token' in raw && 'name' in raw && 'id' in raw) {
      const { id, name, token } = raw as Record<string, unknown>;
      if (typeof id === 'string' && typeof name === 'string' && typeof token === 'string') return { id, name, token };
    }
  } catch {
    // fall through
  }
  return null;
}

/** Keeps the identity another device's code gave this one. */
export const saveUser = (user: ShareUser) => localStorage.setItem(USER_KEY, JSON.stringify(user));

/**
 * The API no longer knows this browser's token: another device signed it out. The identity is put
 * aside, not deleted, so sending something starts a new one and a mistake could still be undone.
 */
function putUserAside(token: string): void {
  if (currentUser()?.token !== token) return;
  localStorage.setItem(`${USER_KEY}.signedOut`, localStorage.getItem(USER_KEY)!);
  localStorage.removeItem(USER_KEY);
}

/** The user for this browser, made on first use with the name they gave, renamed if it changed. */
export async function ensureUser(name: string): Promise<ShareUser> {
  const existing = currentUser();
  if (existing) {
    if (existing.name !== name.trim()) {
      const renamed = await call<{ id: string; name: string }>('PUT', '/api/users/me', { name: name.trim() });
      const user = { ...existing, name: renamed.name };
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      return user;
    }
    return existing;
  }
  const created = await call<ShareUser>('POST', '/api/users', { name: name.trim() });
  localStorage.setItem(USER_KEY, JSON.stringify(created));
  return created;
}

/** Whether this browser's person is pre-approved, so nothing they send waits for the admin. */
export const isPreapproved = async () => !!(await call<{ recipesPreapproved?: boolean }>('GET', '/api/users/me')).recipesPreapproved;

type Auth = { user?: boolean; admin?: () => Promise<string> };

export async function call<T>(method: string, path: string, body?: unknown, auth: Auth = { user: true }): Promise<T> {
  const headers: Record<string, string> = {};
  let payload: BodyInit | undefined;
  if (body instanceof Blob) {
    headers['Content-Type'] = body.type || 'image/jpeg';
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const user = auth.user ? currentUser() : null;
  if (user) headers['X-User'] = user.token;
  if (auth.admin) headers.Authorization = `Bearer ${await auth.admin()}`;

  // A reply can break off after it starts (a phone between networks, the server restarting), so
  // reading the body counts as reaching the server too. Reads are safe to repeat, so they get two
  // more tries before giving up; anything that changes something is tried once.
  const tries = method === 'GET' ? 3 : 1;
  let response!: Response;
  let text = '';
  for (let attempt = 1; ; attempt++) {
    try {
      response = await fetch(`${apiBase}${path}`, { method, headers, body: payload });
      text = await response.text();
      break;
    } catch {
      if (attempt >= tries) throw new ApiError(0, 'offline', "We couldn't reach the server. Check your connection and try again.");
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
  if (!response.ok) {
    let reason = 'error';
    let title = 'Something went wrong. Try again in a minute.';
    try {
      const problem = JSON.parse(text) as { reason?: string; title?: string };
      reason = problem.reason ?? reason;
      title = problem.title ?? title;
    } catch {
      if (response.status === 429) title = 'Too many tries. Wait a few minutes.';
    }
    if (user && response.status === 401 && reason === 'no-user') {
      putUserAside(user.token);
      title = 'This device was signed out from another one. To get your recipes back, open Settings and choose “I have a code”.';
    }
    throw new ApiError(response.status, reason, title);
  }
  return (text ? JSON.parse(text) : undefined) as T;
}

/** A photo's full address; the API gives paths. */
export const photoAddress = (url: string) => (url.startsWith('/') ? `${apiBase}${url}` : url);

export const share = {
  mine: () => call<SubmissionSummary[]>('GET', '/api/recipes/mine'),
  get: (id: string) => call<Submission>('GET', `/api/recipes/submissions/${id}`),
  create: (body: { title: string; from?: string; story?: string; text?: string; hold?: boolean; meal?: string; dish?: string; basedOn?: string }) =>
    call<{ id: string }>('POST', '/api/recipes/submissions', body),
  addPhoto: (id: string, role: 'card' | 'dish', photo: Blob) =>
    call<SubmissionPhoto>('POST', `/api/recipes/submissions/${id}/photos?role=${role}`, photo),
  removePhoto: (id: string, photoId: string) => call<void>('DELETE', `/api/recipes/submissions/${id}/photos/${photoId}`),
  /** `note` is for the agent: what the photos or text don't say, like a swap the family makes. */
  send: (id: string, note?: string) => call<void>('POST', `/api/recipes/submissions/${id}/send`, note ? { note } : undefined),
  reading: (id: string, text: string) => call<void>('POST', `/api/recipes/submissions/${id}/reading`, { text }),
  answers: (id: string, answers: { questionId: string; answer: string }[]) =>
    call<void>('POST', `/api/recipes/submissions/${id}/answers`, { answers }),
  /** `note` goes to the admin with a send; on changes the whole-recipe note rides in `notes` (step ""). */
  review: (id: string, body: { send: boolean; notes: StepNote[]; filled: FilledCheck[]; note?: string }) =>
    call<void>('POST', `/api/recipes/submissions/${id}/review`, body),
  remove: (id: string) => call<void>('DELETE', `/api/recipes/submissions/${id}`),
  withdraw: (id: string) => call<void>('POST', `/api/recipes/submissions/${id}/withdraw`),
  change: (id: string, text: string) => call<void>('POST', `/api/recipes/submissions/${id}/change`, { text }),
  /** Asks the agent to look again at a recipe it turned down. Once per recipe; `note` says why. */
  reconsider: (id: string, note?: string) =>
    call<void>('POST', `/api/recipes/submissions/${id}/reconsider`, note ? { note } : undefined),
};

/** Photos of recipes and meals people made, for any in the box. A meal's slug is `meal/<slug>`. */
export const cookPhotos = {
  /** Every approved photo, by recipe slug. Open to everyone. */
  approved: () => call<Record<string, CookPhoto[]>>('GET', '/api/recipes/cook-photos', undefined, {}),
  mine: () => call<CookPhoto[]>('GET', '/api/recipes/cook-photos/mine'),
  add: (recipe: string, photo: Blob) => call<CookPhoto>('POST', `/api/recipes/cook-photos?recipe=${encodeURIComponent(recipe)}`, photo),
  remove: (id: string) => call<void>('DELETE', `/api/recipes/cook-photos/${id}`),
};

/** The draft as the site shows it: with the photos that will go on it, at full addresses. */
export function previewRecipe(s: Submission, opts: { cardPhotos?: boolean; dishPhoto?: boolean } = {}): Recipe | undefined {
  if (!s.draft) return undefined;
  const dish = opts.dishPhoto ?? s.dishPhotoOnRecipe;
  const cards = opts.cardPhotos ?? s.cardPhotosOnRecipe;
  const photos = [
    ...s.photos.filter((p) => p.role === 'dish' && dish).map((p) => ({ src: photoAddress(p.url), caption: 'The finished dish' })),
    ...s.photos.filter((p) => p.role === 'card' && cards).map((p, i) => ({ src: photoAddress(p.url), caption: `The recipe card, page ${i + 1}` })),
  ];
  return { ...s.draft, photos: photos.length ? photos : s.draft.photos };
}

/** The admin's calls. `token` comes from the Microsoft sign-in (adminAuth.ts). */
export const adminApi = (token: () => Promise<string>) => {
  const auth = { admin: token };
  return {
    list: () => call<AdminSummary[]>('GET', '/api/admin/recipes', undefined, auth),
    get: (id: string) => call<Submission>('GET', `/api/admin/recipes/${id}`, undefined, auth),
    edit: (id: string, body: { recipe?: Recipe; cardPhotos?: boolean; dishPhoto?: boolean }) =>
      call<void>('PUT', `/api/admin/recipes/${id}`, body, auth),
    approve: (id: string) => call<void>('POST', `/api/admin/recipes/${id}/approve`, undefined, auth),
    sendBack: (id: string, note: string) => call<void>('POST', `/api/admin/recipes/${id}/send-back`, { note }, auth),
    /** A recipe he sent back, returned to his review with the draft it has now. */
    recall: (id: string) => call<void>('POST', `/api/admin/recipes/${id}/recall`, undefined, auth),
    decline: (id: string, note: string) => call<void>('POST', `/api/admin/recipes/${id}/decline`, { note }, auth),
    /** A declined recipe back to the agent, checked again under today's rules. The note is optional and private. */
    reconsider: (id: string, note?: string) =>
      call<void>('POST', `/api/admin/recipes/${id}/reconsider`, note ? { note } : undefined, auth),
    /** Out of the inbox (and the sender's list, unless it's in the box). Finished recipes only; nothing else changes. */
    hide: (id: string) => call<void>('POST', `/api/admin/recipes/${id}/hide`, undefined, auth),
    unhide: (id: string) => call<void>('POST', `/api/admin/recipes/${id}/unhide`, undefined, auth),
    photos: () => call<CookPhoto[]>('GET', '/api/admin/cook-photos', undefined, auth),
    /** Photos turned away automatically (adult, text only, already sent), newest first. Reasons only, no images. */
    turnedAway: () => call<CookPhoto[]>('GET', '/api/admin/cook-photos?status=rejected', undefined, auth),
    approvePhoto: (id: string) => call<void>('POST', `/api/admin/cook-photos/${id}/approve`, undefined, auth),
    /** Photos showing on recipes now. */
    photosUp: () => call<CookPhoto[]>('GET', '/api/admin/cook-photos?status=approved', undefined, auth),
    /** Turns down a waiting photo, or takes one off its recipe. Its image is deleted. */
    declinePhoto: (id: string) => call<void>('POST', `/api/admin/cook-photos/${id}/decline`, undefined, auth),
    meals: {
      list: () => call<AdminMealSummary[]>('GET', '/api/admin/meals', undefined, auth),
      get: (id: string) => call<SentMeal>('GET', `/api/admin/meals/${id}`, undefined, auth),
      edit: (id: string, body: { meal?: Meal; photos?: boolean }) => call<void>('PUT', `/api/admin/meals/${id}`, body, auth),
      /** Approved. It goes in once every recipe in it is live. */
      approve: (id: string) => call<void>('POST', `/api/admin/meals/${id}/approve`, undefined, auth),
      sendBack: (id: string, note: string) => call<void>('POST', `/api/admin/meals/${id}/send-back`, { note }, auth),
      decline: (id: string, note: string) => call<void>('POST', `/api/admin/meals/${id}/decline`, { note }, auth),
      hide: (id: string) => call<void>('POST', `/api/admin/meals/${id}/hide`, undefined, auth),
      unhide: (id: string) => call<void>('POST', `/api/admin/meals/${id}/unhide`, undefined, auth),
    },
    preapproved: () => call<PreapprovedSender[]>('GET', '/api/admin/recipe-senders/preapproved', undefined, auth),
    /** Everyone who sent something in, the latest first. */
    senders: () => call<RecipeSender[]>('GET', '/api/admin/recipe-senders', undefined, auth),
    /** A code that puts this person's recipes on a new device, for when they don't have the old one. Good for a day. */
    deviceCode: (ownerId: string) => call<{ code: string; expiresAt: string }>('POST', `/api/admin/recipe-senders/${ownerId}/device-code`, undefined, auth),
    /** Covers what they send from now on; anything already waiting still waits. */
    setPreapproved: (ownerId: string, on: boolean) =>
      call<void>(on ? 'PUT' : 'DELETE', `/api/admin/recipe-senders/${ownerId}/preapproved`, undefined, auth),
    /** This browser's push subscription, for notices when something needs the admin. */
    subscribePush: (body: { endpoint: string; keys: { p256dh: string; auth: string } }) => call<void>('PUT', '/api/admin/push', body, auth),
    unsubscribePush: (endpoint: string) => call<void>('DELETE', '/api/admin/push', { endpoint }, auth),
  };
};
/** Someone who sent something in, with what they sent, since names repeat. */
export interface RecipeSender {
  id: string;
  name: string;
  titles: string[];
  photos: number;
  lastSent: string;
}

export type AdminApi = ReturnType<typeof adminApi>;
