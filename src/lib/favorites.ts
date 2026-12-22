import { useSyncExternalStore } from 'react';
import { parseStringArray, readStored, writeStored } from './storage';

/**
 * The recipes this phone has hearted, by slug, in the order they were saved. Kept in localStorage
 * like the other preferences: no sign-in, so favorites stay on the device that saved them.
 *
 * One shared copy, not useStored, because the box's Favorites tab, every card's heart and the
 * recipe card's pill must all change together when any one of them is tapped.
 */
const KEY = 'favorites';

let current: string[] = readStored(KEY, parseStringArray, []);
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function save(next: string[]): void {
  current = next;
  writeStored(KEY, next);
  notify();
}

// Another tab of the site saved or removed one: follow it.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  current = readStored(KEY, parseStringArray, []);
  notify();
});

export function useFavorites(): string[] {
  return useSyncExternalStore(subscribe, () => current);
}

/** Adds the recipes hearted on another device after this one's own. */
export function addFavorites(slugs: string[]): void {
  save([...new Set([...current, ...slugs])]);
}

/** Save a recipe, or take it out, and say so with a notice that can undo a removal. */
export function toggleFavorite({ slug, title }: { slug: string; title: string }): void {
  const at = current.indexOf(slug);
  if (at === -1) {
    save([...current, slug]);
    showNotice({ kind: 'saved', text: 'Saved to Favorites' });
    return;
  }
  save(current.filter((s) => s !== slug));
  showNotice({
    kind: 'removed',
    text: `Removed ${title} from Favorites`,
    undo: () => {
      if (current.includes(slug)) return;
      const next = [...current];
      next.splice(Math.min(at, next.length), 0, slug);
      save(next);
    },
  });
}

/**
 * The box's open divider tab. Kept here rather than in the box so it survives a trip to a recipe
 * and back (a cook working from Favorites comes back to Favorites), and so "See all" can open it.
 * A reload starts again at All.
 */
export const ALL_TAB = 'All';
export const FAVORITES_TAB = 'Favorites';
export const MEALS_TAB = 'Meals';
let boxTab = ALL_TAB;
const tabListeners = new Set<() => void>();

export function setBoxTab(tab: string): void {
  boxTab = tab;
  tabListeners.forEach((l) => l());
}

export function useBoxTab(): string {
  return useSyncExternalStore(
    (l) => {
      tabListeners.add(l);
      return () => {
        tabListeners.delete(l);
      };
    },
    () => boxTab,
  );
}

/** The short-lived message at the foot of the screen after a heart is tapped. */
export type FavoriteNotice =
  | { kind: 'saved'; text: string }
  | { kind: 'removed'; text: string; undo: () => void };

const NOTICE_MS = 5000;
let notice: FavoriteNotice | null = null;
let noticeTimer: number | undefined;
const noticeListeners = new Set<() => void>();

function setNotice(next: FavoriteNotice | null): void {
  notice = next;
  window.clearTimeout(noticeTimer);
  if (next) noticeTimer = window.setTimeout(() => setNotice(null), NOTICE_MS);
  noticeListeners.forEach((l) => l());
}

const showNotice = (next: FavoriteNotice) => setNotice(next);
export const dismissNotice = () => setNotice(null);

export function useFavoriteNotice(): FavoriteNotice | null {
  return useSyncExternalStore(
    (l) => {
      noticeListeners.add(l);
      return () => {
        noticeListeners.delete(l);
      };
    },
    () => notice,
  );
}

/** For tests: start from an empty, quiet store. */
export function resetFavoritesForTest(): void {
  window.localStorage.removeItem(KEY);
  current = [];
  setBoxTab(ALL_TAB);
  setNotice(null);
  notify();
}
