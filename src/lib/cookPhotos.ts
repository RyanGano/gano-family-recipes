import { useEffect, useState } from 'react';
import type { Photo } from '../api/types';
import { cookPhotos, photoAddress, sharingEnabled, type CookPhoto } from './share/api';

/**
 * Photos the family took of recipes they made, approved at /admin. They live on the sharing API,
 * not in the repo, so they show up as soon as they're approved. Fetched once per visit, in the
 * background: a recipe never waits on the API, and shows its own photos if the API is down.
 */
type Approved = Record<string, CookPhoto[]>;

let approved: Approved = {};
let request: Promise<void> | undefined;
const listeners = new Set<() => void>();

function load(): void {
  if (request || !sharingEnabled) return;
  request = cookPhotos
    .approved()
    .then((value) => {
      approved = value && typeof value === 'object' ? value : {};
      listeners.forEach((l) => l());
    })
    .catch(() => {
      // No family photos this visit; the recipes still show their own.
    });
}

/** Shows a photo that went straight up (its sender is pre-approved) without fetching them all again. */
export function showCookPhoto(photo: CookPhoto): void {
  approved = { ...approved, [photo.recipe]: [...(approved[photo.recipe] ?? []), photo] };
  listeners.forEach((l) => l());
}

/** Every approved family photo, by recipe slug or mealPhotoKey. Empty until the API answers. */
export function useApprovedCookPhotos(): Approved {
  const [value, setValue] = useState(approved);
  useEffect(() => {
    const update = () => setValue(approved);
    listeners.add(update);
    load();
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);
  return value;
}

export const cookPhotoCaption = (p: Pick<CookPhoto, 'by'>) => `Made by ${p.by}`;

/** The key a meal's family photos are under: a meal and a recipe may share a slug. */
export const mealPhotoKey = (slug: string) => `meal/${slug}`;

/** The recipe or meal with its family photos after its own. */
export function withCookPhotos<T extends { slug: string; photos?: Photo[] }>(page: T, all: Approved, key = page.slug): T {
  const extra = all[key];
  if (!extra?.length) return page;
  const photos: Photo[] = extra.map((p) => ({ src: photoAddress(p.url), caption: cookPhotoCaption(p) }));
  return { ...page, photos: [...(page.photos ?? []), ...photos] };
}
