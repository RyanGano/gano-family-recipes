import type { Route } from './route';

/**
 * Where a recipe view lives. A recipe in the box is found by its slug; a draft
 * sent in through "Share a recipe" (or under review at /admin) isn't in the box,
 * so the views take the recipe object plus a host that says where its links go
 * and which key its saved progress lives under.
 */
export interface RecipeHost {
  /** Key for saved progress (scale, checked boxes, last step, picks) and timers. */
  key: string;
  /** A draft gets a DRAFT ribbon and keeps its progress apart from the live recipe. */
  draft: boolean;
  /** The recipe card. */
  card: Route;
  /** A cook-mode screen. */
  cook: (step: number) => Route;
  /** The "back" link at the top of the card. */
  back: { label: string; to: Route };
}

export function liveHost(slug: string): RecipeHost {
  return {
    key: slug,
    draft: false,
    card: { kind: 'recipe', slug },
    cook: (step) => ({ kind: 'cook', slug, step }),
    back: { label: '← Recipe box', to: { kind: 'box' } },
  };
}

/** A photo's URL: site photos are relative to the site root, uploaded ones are full URLs. */
export function photoUrl(src: string): string {
  return /^(https?:|blob:|data:|\/)/.test(src) ? src : `${import.meta.env.BASE_URL}${src}`;
}
