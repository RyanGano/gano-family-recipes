import { call } from './api';

/**
 * Push notices for the person who sent a recipe in: the API tells them when it needs them, when
 * it's sent back or declined, and when it's in the box. It keeps the subscriptions under the
 * same X-User identity the share pages use.
 */
export type PushState = 'unsupported' | 'needs-install' | 'blocked' | 'off' | 'on';

export interface PushSubscriptionBody {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export const pushApi = {
  key: () => call<{ publicKey: string }>('GET', '/api/push/key', undefined, {}),
  subscribe: (body: PushSubscriptionBody) => call<void>('PUT', '/api/push/subscription', body),
  unsubscribe: (endpoint: string) => call<void>('DELETE', '/api/push/subscription', { endpoint }),
};

/**
 * The endpoint the sender turned notices off for. The browser stays subscribed, since the admin
 * may get notices on the same subscription, so having one doesn't mean the sender gets notices.
 */
const SENDER_OFF_KEY = 'share.senderPushOff';

export function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isInstalled(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true);
}

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Whether the sender gets notices on this browser now, could, or can't. Never asks for permission. */
export async function pushState(): Promise<PushState> {
  const state = await browserPushState();
  if (state !== 'on') return state;
  const off = localStorage.getItem(SENDER_OFF_KEY);
  return off && off === (await currentEndpoint()) ? 'off' : 'on';
}

/** Whether this browser has a working subscription, could have one, or can't. Never asks for permission. */
async function browserPushState(): Promise<PushState> {
  if (!supported()) return isIos() && !isInstalled() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'off';
  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return 'off';
  // A subscription made under an older server key is dead: Apple refuses every push to it.
  // Read as off, so the button shows again and a tap replaces it.
  if (!subscription.options?.applicationServerKey) return 'on';
  const key = await pushApi
    .key()
    .then((k) => keyBytes(k.publicKey))
    .catch(() => null);
  return key && !madeWith(subscription, key) ? 'off' : 'on';
}

/** Whether the subscription was made with this server key. A browser that doesn't say gets the benefit of the doubt. */
function madeWith(subscription: PushSubscription, key: Uint8Array): boolean {
  const used = subscription.options?.applicationServerKey;
  if (!used) return true;
  const bytes = new Uint8Array(used);
  return bytes.length === key.length && bytes.every((b, i) => b === key[i]);
}

function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Asks permission (call it from a tap), subscribes this browser and saves it under the sender. */
export async function turnOnPush(): Promise<PushState> {
  const state = await subscribeBrowser(pushApi.subscribe);
  if (state === 'on') localStorage.removeItem(SENDER_OFF_KEY);
  return state;
}

/** Stops the sender's notices here. The browser stays subscribed, for the admin's notices. */
export async function turnOffPush(): Promise<PushState> {
  const endpoint = await currentEndpoint();
  if (endpoint) {
    await pushApi.unsubscribe(endpoint);
    localStorage.setItem(SENDER_OFF_KEY, endpoint);
  }
  return 'off';
}

/** Asks permission (call it from a tap), subscribes this browser and hands it to `save`. */
async function subscribeBrowser(save: (body: PushSubscriptionBody) => Promise<void>): Promise<PushState> {
  const { publicKey } = await pushApi.key();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off';

  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const key = keyBytes(publicKey);
  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !madeWith(subscription, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return 'off';
  await save({ endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } });
  return 'on';
}

/**
 * Whether this browser can get reminders the cook sets for themselves (a daily starter feeding).
 * They ride on the browser's subscription, not the sender's notices, so the sender's off switch
 * doesn't touch them. Never asks for permission.
 */
export const devicePushState = (): Promise<PushState> => browserPushState();

/** Asks permission (call it from a tap) and hands back this browser's subscription, for reminders. */
export async function deviceSubscription(): Promise<PushSubscriptionBody | Exclude<PushState, 'on'>> {
  let body: PushSubscriptionBody | undefined;
  const state = await subscribeBrowser(async (b) => {
    body = b;
  });
  if (state !== 'on') return state;
  return body ?? 'off';
}

/** This browser's subscription when it already has one, without asking for anything. */
export async function existingSubscription(): Promise<PushSubscriptionBody | undefined> {
  if (!supported() || Notification.permission !== 'granted') return undefined;
  const registration = await navigator.serviceWorker.getRegistration('/');
  const json = (await registration?.pushManager.getSubscription())?.toJSON();
  if (!json?.endpoint || !json.keys?.p256dh || !json.keys.auth) return undefined;
  return { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } };
}

/**
 * The admin's notices: new recipes and photos to look at. The browser's one subscription is saved
 * under the admin as well as (maybe) a sender, so which it is saved under is kept here: having a
 * subscription doesn't mean the admin gets notices on it.
 */
const ADMIN_KEY = 'share.adminPush';

export interface AdminPush {
  subscribePush: (body: PushSubscriptionBody) => Promise<void>;
  unsubscribePush: (endpoint: string) => Promise<void>;
}

export async function currentEndpoint(): Promise<string | undefined> {
  const registration = await navigator.serviceWorker.getRegistration('/');
  return (await registration?.pushManager.getSubscription())?.endpoint;
}

/** Whether this browser gets the admin's notices. Never asks for permission. */
export const adminPushState = (): Promise<PushState> => optInState(ADMIN_KEY);
export const turnOnAdminPush = (api: AdminPush): Promise<PushState> => optIn(ADMIN_KEY, api.subscribePush);
/** Stops the admin's notices here. The browser stays subscribed, for any recipe it sent in. */
export const turnOffAdminPush = (api: AdminPush): Promise<PushState> => optOut(ADMIN_KEY, api.unsubscribePush);

/** Notices about new recipes in the box, for anyone: no name needed, so no X-User is sent. */
const NEWS_KEY = 'recipeNews.push';

/** Whether this browser hears about new recipes. Never asks for permission. */
export const newsPushState = (): Promise<PushState> => optInState(NEWS_KEY);
/** Asks permission (call it from a tap) and signs this browser up for new recipes. */
export const turnOnNewsPush = (): Promise<PushState> => optIn(NEWS_KEY, (body) => call<void>('PUT', '/api/recipe-news/subscription', body, {}));
/** Stops them here. The browser stays subscribed, for its other notices. */
export const turnOffNewsPush = (): Promise<PushState> => optOut(NEWS_KEY, (endpoint) => call<void>('DELETE', '/api/recipe-news/subscription', { endpoint }, {}));

/** On when `key` holds the endpoint this browser has now: it was signed up, and still can be reached. */
async function optInState(key: string): Promise<PushState> {
  const state = await browserPushState();
  if (state !== 'on') return state;
  const saved = localStorage.getItem(key);
  return saved && saved === (await currentEndpoint()) ? 'on' : 'off';
}

async function optIn(key: string, save: (body: PushSubscriptionBody) => Promise<void>): Promise<PushState> {
  let endpoint = '';
  const state = await subscribeBrowser(async (body) => {
    endpoint = body.endpoint;
    await save(body);
  });
  if (state === 'on') localStorage.setItem(key, endpoint);
  return state;
}

async function optOut(key: string, remove: (endpoint: string) => Promise<void>): Promise<PushState> {
  const endpoint = localStorage.getItem(key) ?? (await currentEndpoint());
  if (endpoint) await remove(endpoint);
  localStorage.removeItem(key);
  return 'off';
}
