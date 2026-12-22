import { useEffect, useRef, useState } from 'react';
import { showCookPhoto } from '../lib/cookPhotos';
import { cookPhotos, currentUser, ensureUser, isPreapproved, photoAddress, sharingEnabled, type CookPhoto } from '../lib/share/api';
import { shrinkPhoto } from '../lib/share/photos';
import { useAction } from '../lib/share/useShare';
import { ADMIN_NAME } from './share/names';

/**
 * "Made this? Share a photo": anyone can send a photo of a recipe or meal they made (`slug` is a
 * meal's mealPhotoKey). It goes to the admin
 * first and shows on the recipe once approved, or goes straight up from someone pre-approved. Lists the sender's own photos of this recipe that
 * are still waiting, so they know it went through.
 */
export function CookPhotoShare({ slug, title, invite, what = 'recipe' }: { slug: string; title: string; invite?: string; what?: 'recipe' | 'meal' }) {
  const [name, setName] = useState(() => currentUser()?.name ?? '');
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState<CookPhoto[]>([]);
  const [sent, setSent] = useState<CookPhoto['status'] | null>(null);
  const [preapproved, setPreapproved] = useState(false);
  const [tried, setTried] = useState(false);
  const action = useAction();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!sharingEnabled || !currentUser()) return;
    let live = true;
    cookPhotos
      .mine()
      .then((all) => live && setMine(all.filter((p) => p.recipe === slug)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!open || !currentUser()) return;
    let live = true;
    isPreapproved()
      .then((yes) => live && setPreapproved(yes))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [open]);

  if (!sharingEnabled) return null;

  const waiting = mine.filter((p) => p.status === 'waiting');
  const nameOk = name.trim().length >= 2;

  const pick = (which: 'camera' | 'library') => {
    setTried(true);
    if (!nameOk) {
      document.getElementById(`cook-photo-name-${slug}`)?.focus();
      return;
    }
    (which === 'camera' ? camera : library).current?.click();
  };

  const upload = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setSent(null);
    void action.run(async () => {
      await ensureUser(name);
      const photo = await cookPhotos.add(slug, await shrinkPhoto(file));
      setMine((list) => [photo, ...list]);
      if (photo.status === 'approved') showCookPhoto(photo);
      setOpen(true);
      setSent(photo.status);
    });
  };

  const remove = (id: string) =>
    void action.run(async () => {
      await cookPhotos.remove(id);
      setMine((list) => list.filter((p) => p.id !== id));
      setSent(null);
    });

  return (
    <section className="cook-photo-share">
      {!open && !waiting.length ? (
        <button className="btn btn--sage" onClick={() => setOpen(true)}>
          📷 {invite ?? 'Made this? Share a photo'}
        </button>
      ) : (
        <div className="cook-photo-share__panel">
          <p className="share-kicker">Your photo of {title}</p>
          {waiting.length > 0 && (
            <ul className="share-photos">
              {waiting.map((p) => (
                <li key={p.id} className="share-polaroid">
                  <img src={photoAddress(p.url)} alt={`Your photo of ${title}`} />
                  <span>Waiting for {ADMIN_NAME}</span>
                  <button className="share-polaroid__remove" onClick={() => remove(p.id)} aria-label="Take back this photo" disabled={action.busy}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          {sent === 'approved' ? (
            <p className="cook-photo-share__thanks">Thanks! It's on the {what} now.</p>
          ) : sent ? (
            <p className="cook-photo-share__thanks">
              Thanks! {ADMIN_NAME} will take a look. Once it's approved, it shows on the {what}.
            </p>
          ) : (
            <p className="share-muted">
              {preapproved ? `It shows on the ${what} as soon as you send it.` : `It goes to ${ADMIN_NAME} first, and shows on the ${what} once it's approved.`}
            </p>
          )}
          {!currentUser() && (
            <label className="field">
              <span>
                Your name <small>· shown as “Made by”</small>
              </span>
              <input
                id={`cook-photo-name-${slug}`}
                className="field__input"
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
                autoComplete="given-name"
                aria-invalid={tried && !nameOk}
              />
              {tried && !nameOk && <small className="share-error">Add your name first.</small>}
            </label>
          )}
          <div className="share-photo-actions share-photo-actions--two">
            <button className="btn btn--sage" onClick={() => pick('camera')} disabled={action.busy}>
              📷 {waiting.length ? 'Take another' : 'Take a photo'}
            </button>
            <button className="btn" onClick={() => pick('library')} disabled={action.busy}>
              🖼 Choose one
            </button>
          </div>
          {action.busy && <p className="share-muted">Sending…</p>}
          {action.error && <p className="share-error">{action.error}</p>}
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (upload(e.target.files), (e.target.value = ''))} />
          <input ref={library} type="file" accept="image/*" hidden onChange={(e) => (upload(e.target.files), (e.target.value = ''))} />
        </div>
      )}
    </section>
  );
}
