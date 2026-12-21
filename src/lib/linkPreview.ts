import type { Meal, Photo, Recipe } from '../api/types';
import { timeLine, yieldLine } from './format';

/**
 * Link previews for one recipe or meal. Texts and chat apps never run the app's code: they read the
 * <meta> tags of whatever page the link serves. So the build writes a copy of index.html for
 * every recipe, at recipe/<slug>.html, with that recipe's title, description and photo.
 * Meals get the same at meal/<slug>.html. GitHub Pages serves /recipe/<slug> from it, and the app boots there as on any other page.
 */

export const SITE_URL = 'https://recipes.ryangano.com';

export const SITE_NAME = 'Gano Family Recipe Box';

/** The browser tab's title on a recipe's or meal's pages. */
export const pageTitle = ({ title }: { title: string }) => `${title} · ${SITE_NAME}`;

/** The line under the title in a preview: the recipe's story, or who it's from and what it makes. */
export function previewDescription(recipe: Recipe): string {
  if (recipe.story) return recipe.story;
  const from = recipe.from ? `From ${recipe.from}. ` : '';
  const time = timeLine(recipe);
  return `${from}Makes ${yieldLine(recipe.yield, 1)}${time ? `, ${time}` : ''}. With a step-by-step cook mode.`;
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Replaces the content of one tag in the page, and fails the build if the tag is gone. */
function setTag(html: string, pattern: RegExp, value: string): string {
  if (!pattern.test(html)) throw new Error(`link preview: index.html has no tag matching ${pattern}`);
  return html.replace(pattern, (_m, before: string, after: string) => `${before}${escape(value)}${after}`);
}

const meta = (attr: 'property' | 'name', key: string) =>
  new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(" />)`);

/** index.html with its title and link-preview tags set for one recipe. */
export const recipePreviewPage = (indexHtml: string, recipe: Recipe) =>
  previewPage(indexHtml, recipe, previewDescription(recipe), `recipe/${encodeURIComponent(recipe.slug)}`);

/** The same for one meal. */
export const mealPreviewPage = (indexHtml: string, meal: Meal) =>
  previewPage(
    indexHtml,
    meal,
    meal.story ?? `${meal.cuisine} meal: ${meal.dishes.map((d) => d.name).join(', ')}.`,
    `meal/${encodeURIComponent(meal.slug)}`,
  );

function previewPage(
  indexHtml: string,
  page: { title: string; photos?: Photo[] },
  description: string,
  path: string,
): string {
  const photo = page.photos?.[0];
  let html = indexHtml;
  html = setTag(html, /(<title>)[^<]*(<\/title>)/, pageTitle(page));
  html = setTag(html, meta('name', 'description'), description);
  html = setTag(html, meta('property', 'og:title'), page.title);
  html = setTag(html, meta('property', 'og:description'), description);
  html = setTag(html, meta('property', 'og:url'), `${SITE_URL}/${path}`);
  if (photo) {
    const image = `${SITE_URL}/${photo.src.replace(/^\//, '')}`;
    html = setTag(html, meta('property', 'og:image'), image);
    html = setTag(html, meta('name', 'twitter:image'), image);
    html = setTag(html, meta('property', 'og:image:alt'), photo.caption);
    // The site image's 1200×630 size doesn't fit a recipe photo; apps measure it themselves.
    html = html.replace(/\s*<meta property="og:image:(width|height)" content="\d+" \/>/g, '');
  }
  return html;
}
