/**
 * Sending someone a link to the recipe box or one recipe, the way the other ryangano.com sites
 * share: the phone's share sheet on touch devices, the clipboard everywhere else.
 * (Not to be confused with `lib/share/`, which is "Add your recipe" — sending a recipe in.)
 */

/** How a share went. `dismissed` is the cook closing the share sheet without sending. */
export type ShareOutcome = 'shared' | 'dismissed' | 'copied' | 'failed';

/** What to send: a title for the share sheet, a line of text, and the address itself. */
export interface ShareLink {
  title: string;
  text: string;
  url: string;
}

/** The address of a page on this site, from its path: `/recipe/sugar-cookies` → full URL. */
export function linkTo(path: string): string {
  return new URL(path, window.location.origin).href;
}

/** Shares a link, preferring the native share sheet on touch devices; otherwise copies the URL. */
export async function shareLink(link: ShareLink): Promise<ShareOutcome> {
  if (typeof navigator !== 'undefined' && navigator.share && isTouch()) {
    try {
      await navigator.share(link);
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'dismissed';
    }
  }
  try {
    await navigator.clipboard.writeText(link.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

function isTouch(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}
