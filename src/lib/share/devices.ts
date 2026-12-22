import { addFavorites } from '../favorites';
import { parseRoutineLog, type RoutineLog } from '../routine';
import { parseStringArray, readStored, writeStored } from '../storage';
import { call, currentUser, saveUser } from './api';
import { currentEndpoint, existingSubscription, pushApi, pushState } from './push';

/**
 * Using the recipe box from another device as the same person. The device with the recipes makes a
 * code; the other one uses it once and gets its own key. What only lives on a phone (favorites and
 * starter logs) is copied along with the code.
 */
export interface DeviceCode {
  /** Asks whether the code was used. It can't be used to claim anything. */
  id: string;
  code: string;
  expiresAt: string;
}

interface Sent {
  recipes: number;
  meals: number;
}

/** What only this phone knows, carried by the code. */
export interface DeviceData {
  favorites: string[];
  /** Recipe slug → its log. */
  routines: Record<string, RoutineLog>;
}

export interface CodePreview {
  /** Whose recipes come with the code; absent when it only brings favorites and logs. */
  name?: string | null;
  theirs?: Sent | null;
  /** What this device already sent in on its own, which would be combined with them. */
  here?: Sent | null;
  data: DeviceData;
}

const ROUTINE = 'routine.';
/** Enough to carry on from: the day comes from the start, and a streak from the last few. */
const LOG_KEPT = 60;
const FAVORITES_KEPT = 300;

export function readDeviceData(): DeviceData {
  const routines: DeviceData['routines'] = {};
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(ROUTINE)) continue;
    const log = readStored<RoutineLog | null>(key, parseRoutineLog, null);
    // The daily reminder is a push to this phone, or in its calendar, so it stays here.
    if (log) routines[key.slice(ROUTINE.length)] = { started: log.started, done: log.done.slice(-LOG_KEPT), ...(log.ready ? { ready: log.ready } : {}) };
  }
  return { favorites: readStored('favorites', parseStringArray, []).slice(0, FAVORITES_KEPT), routines };
}

function parseDeviceData(raw: unknown): DeviceData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const logs = r.routines && typeof r.routines === 'object' ? Object.entries(r.routines) : [];
  return {
    favorites: parseStringArray(r.favorites) ?? [],
    routines: Object.fromEntries(logs.flatMap(([slug, log]) => (parseRoutineLog(log) ? [[slug, parseRoutineLog(log)!]] : []))),
  };
}

const lastTended = (log: RoutineLog) => Date.parse(log.done.at(-1)?.at ?? log.started);

function addDeviceData({ favorites, routines }: DeviceData): void {
  if (favorites.length) addFavorites(favorites);
  for (const [slug, log] of Object.entries(routines)) {
    const here = readStored<RoutineLog | null>(ROUTINE + slug, parseRoutineLog, null);
    if (!here || lastTended(log) > lastTended(here)) writeStored(ROUTINE + slug, { ...log, ...(here?.remind ? { remind: here.remind } : {}) });
  }
}

export const hasSomethingToMove = (data = readDeviceData()) => !!currentUser() || data.favorites.length > 0 || Object.keys(data.routines).length > 0;

/** "k7mp4xqd" → "K7MP-4XQD", easier to read off one phone and type on another. */
export function showCode(code: string): string {
  const tidy = code.replace(/[^a-z0-9]/gi, '').toUpperCase();
  return tidy.length > 4 ? `${tidy.slice(0, 4)}-${tidy.slice(4)}` : tidy;
}

/** This browser's push address, if it has one: browsers without pushes have no service worker to ask. */
const pushAddress = async () => ('serviceWorker' in navigator ? await currentEndpoint().catch(() => undefined) : undefined);

export const devices = {
  newCode: () => call<DeviceCode>('POST', '/api/devices/codes', { data: readDeviceData() }),
  isUsed: async (id: string) => (await call<{ used: boolean }>('GET', `/api/devices/codes/${id}`)).used,
  peek: async (code: string): Promise<CodePreview> => {
    const found = await call<Omit<CodePreview, 'data'> & { data?: unknown }>('POST', '/api/devices/peek', { code });
    return { ...found, data: parseDeviceData(found.data) };
  },
  /** Uses the code: this device becomes theirs too, keeping its own key if it had one. */
  claim: async (code: string): Promise<void> => {
    const claimed = await call<{ id?: string | null; name?: string | null; token?: string | null; data?: unknown }>('POST', '/api/devices/claim', { code });
    const token = claimed.token ?? currentUser()?.token;
    if (claimed.id && claimed.name && token) {
      saveUser({ id: claimed.id, name: claimed.name, token });
      await joinNotices();
    }
    addDeviceData(parseDeviceData(claimed.data));
  },
  count: async () => (currentUser() ? (await call<{ devices?: number }>('GET', '/api/users/me')).devices ?? 1 : 0),
  signOutOthers: async () => call<void>('DELETE', '/api/devices/others', { endpoint: await pushAddress() }),
  /** Takes everything of theirs off this device, for giving it away. The page must reload after. */
  signOutThis: async () => {
    await call<void>('DELETE', '/api/devices/this', { endpoint: await pushAddress() });
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration('/').catch(() => undefined);
      await (await registration?.pushManager?.getSubscription())?.unsubscribe().catch(() => undefined);
    }
    localStorage.clear();
  },
};

/** A browser that already gets notices gets this person's too. Never asks for permission. */
async function joinNotices(): Promise<void> {
  try {
    if ((await pushState()) !== 'on') return;
    const subscription = await existingSubscription();
    if (subscription) await pushApi.subscribe(subscription);
  } catch {
    // My recipes still offers to turn notices on.
  }
}
