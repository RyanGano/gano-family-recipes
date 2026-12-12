import { useEffect, useState } from 'react';

/** How often an open, visible page asks whether a newer site went up. */
const CHECK_EVERY_MS = 10 * 60 * 1000;

/**
 * The id of the build live on the site now, or undefined if it can't be told
 * (offline, or an old deploy with no version file).
 */
export async function liveBuild(fetcher: typeof fetch = fetch): Promise<string | undefined> {
  try {
    const res = await fetcher(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return undefined;
    const body: unknown = await res.json();
    const build = (body as { build?: unknown } | null)?.build;
    return typeof build === 'string' && build ? build : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The app code this page runs: its entry script, whose name is a hash of the code. 'dev' under
 * the dev server, which reloads itself. /version.json names the live one (see vite.config.ts).
 */
export function thisBuild(): string {
  const src = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.src;
  return src ? new URL(src).pathname : 'dev';
}

/**
 * True once newer app code than this page runs is live. Checks when the page comes back into
 * view and every few minutes while it is in view. A new or changed recipe isn't new code: the
 * page picks those up by itself (see src/api/index.ts).
 */
export function useUpdateReady(current: string = thisBuild(), fetcher?: typeof fetch): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (current === 'dev' || ready) return;
    let live = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const build = await liveBuild(fetcher);
      if (live && build && build !== current) setReady(true);
    };
    const onVisible = () => void check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const timer = window.setInterval(onVisible, CHECK_EVERY_MS);
    void check();
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.clearInterval(timer);
    };
  }, [current, fetcher, ready]);

  return ready;
}
