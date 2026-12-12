import { describe, expect, it } from 'vitest';
import { allRecipes } from '../api/recipes';
import { recipePreviewPage } from './linkPreview';
import indexHtml from '../../index.html?raw';

const recipe = (slug: string) => allRecipes.find((r) => r.slug === slug)!;
const content = (html: string, key: string) =>
  html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];

describe('recipe link previews', () => {
  it('names the recipe and uses its first photo', () => {
    const html = recipePreviewPage(indexHtml, recipe('sugar-cookies'));
    expect(html).toContain('<title>Sugar Cookies · Gano Family Recipe Box</title>');
    expect(content(html, 'og:title')).toBe('Sugar Cookies');
    expect(content(html, 'og:url')).toBe('https://recipes.ryangano.com/recipe/sugar-cookies');
    expect(content(html, 'og:image')).toBe('https://recipes.ryangano.com/photos/sugar-cookies-frosted.jpg');
    expect(content(html, 'twitter:image')).toBe('https://recipes.ryangano.com/photos/sugar-cookies-frosted.jpg');
    expect(content(html, 'og:image:width')).toBeUndefined();
  });

  it('uses the story as the description, and keeps the site image when there is no photo', () => {
    const html = recipePreviewPage(indexHtml, recipe('chocolate-fudge'));
    expect(content(html, 'og:description')).toBe(
      'One card, two treats: cook it to a ball for fudge, or take it off sooner for chocolate syrup. The syrup is great on ice cream.',
    );
    expect(content(html, 'og:image')).toBe('https://recipes.ryangano.com/og-image.png');
    expect(content(html, 'og:image:width')).toBe('1200');
  });

  it('says who it is from and what it makes when there is no story', () => {
    const html = recipePreviewPage(indexHtml, recipe('chocolate-chip-scones'));
    expect(content(html, 'description')).toBe(
      'From Lisa Gano. Makes 12 scones, 35 min. With a step-by-step cook mode.',
    );
  });

  it('keeps the app itself on the page', () => {
    const html = recipePreviewPage(indexHtml, recipe('sugar-cookies'));
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('src="/src/main.tsx"');
  });
});
