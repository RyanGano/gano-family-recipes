import { useEffect, useState } from 'react';

/**
 * Path routes (no `#`). GitHub Pages serves 404.html — a copy of index.html — for any
 * deep link, so the app boots and reads the path itself.
 *   /                          recipe box
 *   /recipe/<slug>             recipe card
 *   /recipe/<slug>/cook/<n>    cook mode, step n (0 = "gather" screen)
 *   /meal/<slug>               a meal: several recipes served together
 *   /print/<slug>[~<n>]/...    printable recipe cards for one or more recipes, n copies each
 *   /share                     "Add to the box": one recipe or a whole meal?
 *   /share/recipe              start a recipe
 *   /share/version[/<slug>]    start your own version of a recipe in the box
 *   /share/meal                start a meal
 *   /share/meal/<id>[/<dish>]  a meal sent in: whatever step it is at, with that dish open
 *   /share/meal/<id>/<dish>/recipe  a new recipe for one of its dishes
 *   /share/<id>                a recipe sent in: whatever step it is at
 *   /share/<id>/cook/<n>       its draft in cook mode
 *   /settings                  this device's settings: notices about new recipes
 *   /move                      "Bring your recipes here": type the code another device shows
 *   /move/show                 show that code, on the device that has the recipes
 *   /move/<code>               the same code, scanned: whose recipes they are, and add them
 *   /mine                      "My recipes": recipes and meals sent in
 *   /admin                     the admin's recipe inbox
 *   /admin/meal/<id>           the admin's review of one meal
 *   /admin/<id>                the admin's review of one recipe
 *   /admin/<id>/cook/<n>       its draft in cook mode
 */
export type Route =
  | { kind: 'box' }
  | { kind: 'recipe'; slug: string }
  | { kind: 'cook'; slug: string; step: number }
  | { kind: 'meal'; slug: string }
  | { kind: 'print'; recipes: PrintItem[] }
  | { kind: 'share-start' }
  | { kind: 'share-recipe' }
  | { kind: 'share-version'; base?: string }
  | { kind: 'share-meal-start' }
  | { kind: 'share-meal'; id: string; dish?: string }
  | { kind: 'share-dish'; meal: string; dish: string }
  | { kind: 'share'; id: string }
  | { kind: 'share-cook'; id: string; step: number }
  | { kind: 'mine' }
  | { kind: 'settings' }
  | { kind: 'move'; code?: string }
  | { kind: 'move-show' }
  | { kind: 'admin' }
  | { kind: 'admin-item'; id: string }
  | { kind: 'admin-meal'; id: string }
  | { kind: 'admin-cook'; id: string; step: number };

/** A recipe on the print page and how many copies of its card to print. */
export interface PrintItem {
  slug: string;
  copies: number;
}

export const MAX_COPIES = 30;

/** "sugar-cookies~3" → 3 copies of sugar cookies; a bare slug is one copy. A recipe listed twice keeps its first entry. */
function printItems(parts: string[]): PrintItem[] {
  const items: PrintItem[] = [];
  for (const part of parts) {
    const [, slug, n] = /^(.+?)(?:~(\d+))?$/.exec(part)!;
    const copies = Math.min(MAX_COPIES, Math.max(1, Number.parseInt(n ?? '1', 10) || 1));
    if (!items.some((i) => i.slug === slug)) items.push({ slug, copies });
  }
  return items;
}

const stepOf = (part: string | undefined) => {
  const step = Number.parseInt(part ?? '0', 10);
  return Number.isFinite(step) && step >= 0 ? step : 0;
};

export function parseRoute(path: string): Route {
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  if (parts[0] === 'recipe' && parts[1]) {
    if (parts[2] === 'cook') {
      const step = Number.parseInt(parts[3] ?? '0', 10);
      return { kind: 'cook', slug: parts[1], step: Number.isFinite(step) && step >= 0 ? step : 0 };
    }
    return { kind: 'recipe', slug: parts[1] };
  }
  if (parts[0] === 'meal' && parts[1]) return { kind: 'meal', slug: parts[1] };
  if (parts[0] === 'print' && parts[1]) return { kind: 'print', recipes: printItems(parts.slice(1)) };
  if (parts[0] === 'share') {
    if (!parts[1]) return { kind: 'share-start' };
    // Ids are 10 characters, so these words are never one.
    if (parts[1] === 'recipe') return { kind: 'share-recipe' };
    if (parts[1] === 'version') return parts[2] ? { kind: 'share-version', base: parts[2] } : { kind: 'share-version' };
    if (parts[1] === 'meal') {
      if (!parts[2]) return { kind: 'share-meal-start' };
      if (parts[3] && parts[4] === 'recipe') return { kind: 'share-dish', meal: parts[2], dish: parts[3] };
      return parts[3] ? { kind: 'share-meal', id: parts[2], dish: parts[3] } : { kind: 'share-meal', id: parts[2] };
    }
    if (parts[2] === 'cook') return { kind: 'share-cook', id: parts[1], step: stepOf(parts[3]) };
    return { kind: 'share', id: parts[1] };
  }
  if (parts[0] === 'mine') return { kind: 'mine' };
  if (parts[0] === 'settings') return { kind: 'settings' };
  if (parts[0] === 'move') {
    // Codes are 8 characters, so "show" is never one.
    if (parts[1] === 'show') return { kind: 'move-show' };
    return parts[1] ? { kind: 'move', code: parts[1] } : { kind: 'move' };
  }
  if (parts[0] === 'admin') {
    if (!parts[1]) return { kind: 'admin' };
    if (parts[1] === 'meal' && parts[2]) return { kind: 'admin-meal', id: parts[2] };
    if (parts[2] === 'cook') return { kind: 'admin-cook', id: parts[1], step: stepOf(parts[3]) };
    return { kind: 'admin-item', id: parts[1] };
  }
  return { kind: 'box' };
}

export function href(route: Route): string {
  switch (route.kind) {
    case 'box':
      return '/';
    case 'recipe':
      return `/recipe/${encodeURIComponent(route.slug)}`;
    case 'cook':
      return `/recipe/${encodeURIComponent(route.slug)}/cook/${route.step}`;
    case 'meal':
      return `/meal/${encodeURIComponent(route.slug)}`;
    case 'print':
      return `/print/${route.recipes.map((r) => encodeURIComponent(r.slug) + (r.copies > 1 ? `~${r.copies}` : '')).join('/')}`;
    case 'share-start':
      return '/share';
    case 'share-recipe':
      return '/share/recipe';
    case 'share-version':
      return route.base ? `/share/version/${encodeURIComponent(route.base)}` : '/share/version';
    case 'share-meal-start':
      return '/share/meal';
    case 'share-meal':
      return `/share/meal/${encodeURIComponent(route.id)}${route.dish ? `/${encodeURIComponent(route.dish)}` : ''}`;
    case 'share-dish':
      return `/share/meal/${encodeURIComponent(route.meal)}/${encodeURIComponent(route.dish)}/recipe`;
    case 'share':
      return `/share/${encodeURIComponent(route.id)}`;
    case 'share-cook':
      return `/share/${encodeURIComponent(route.id)}/cook/${route.step}`;
    case 'mine':
      return '/mine';
    case 'settings':
      return '/settings';
    case 'move':
      return route.code ? `/move/${encodeURIComponent(route.code)}` : '/move';
    case 'move-show':
      return '/move/show';
    case 'admin':
      return '/admin';
    case 'admin-meal':
      return `/admin/meal/${encodeURIComponent(route.id)}`;
    case 'admin-item':
      return `/admin/${encodeURIComponent(route.id)}`;
    case 'admin-cook':
      return `/admin/${encodeURIComponent(route.id)}/cook/${route.step}`;
    default: {
      const _exhaustive: never = route;
      return _exhaustive;
    }
  }
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function navigate(path: string, replace: boolean): void {
  if (path === window.location.pathname) return;
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  notify();
}

/** Navigate to a path on this site, e.g. one saved with a timer. */
export function goPath(path: string, { replace = false }: { replace?: boolean } = {}): void {
  navigate(path, replace);
}

/** Navigate. `replace` swaps the history entry so step changes don't flood "back". */
export function go(route: Route, { replace = false }: { replace?: boolean } = {}): void {
  navigate(href(route), replace);
}

// Plain same-origin <a href="/…"> clicks become in-app navigations instead of page loads.
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || a.target || a.hasAttribute('download')) return;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return;
  e.preventDefault();
  navigate(url.pathname, false);
});

window.addEventListener('popstate', notify);

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.pathname));
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);
  return route;
}
