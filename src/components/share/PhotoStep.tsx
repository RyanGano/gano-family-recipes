import { useRef, useState } from 'react';
import { photoAddress, share, type Submission } from '../../lib/share/api';
import { shrinkPhoto } from '../../lib/share/photos';
import { useAction } from '../../lib/share/useShare';
import { useStored, writeStored } from '../../lib/storage';
import { VERSION_WIZARD, WizardSteps } from './ShareStart';

const MAX_PHOTOS = 8;
/** Matches the API's limit on a note. */
const NOTE_MAX = 1000;
const noteKey = (id: string) => `share.note.${id}`;
const parseNote = (raw: unknown) => (typeof raw === 'string' ? raw : undefined);

/**
 * Steps 2 and 3 of adding a recipe: photos of the card, front and back and any more pages, then
 * an optional photo of the finished dish, on a screen of its own so it isn't missed. A typed
 * recipe has its text already and only gets the dish screen.
 *
 * A note for us rides along with the send: what the photos or text can't say, like "we use
 * sweet potatoes instead". It sits under the card photos, or on the dish screen for a typed
 * recipe, and is kept on the phone until it's sent.
 */
export function PhotoStep({ submission: s, reload }: { submission: Submission; reload: () => Promise<void> }) {
  const cards = s.photos.filter((p) => p.role === 'card');
  const dish = s.photos.find((p) => p.role === 'dish');
  const typed = !!s.sourceText;
  const [part, setPart] = useState<'card' | 'dish'>(() => (typed || (dish && cards.length) ? 'dish' : 'card'));
  const onDish = typed || part === 'dish';
  const [uploading, setUploading] = useState(0);
  const action = useAction();
  const cardInput = useRef<HTMLInputElement>(null);
  const dishInput = useRef<HTMLInputElement>(null);
  const cardCamera = useRef<HTMLInputElement>(null);
  const dishCamera = useRef<HTMLInputElement>(null);
  const full = s.photos.length >= MAX_PHOTOS;
  const [note, setNote] = useStored(noteKey(s.id), parseNote, '');

  const upload = (role: 'card' | 'dish', files: FileList | null) => {
    const list = [...(files ?? [])].slice(0, MAX_PHOTOS - s.photos.length);
    if (!list.length) return;
    setUploading(list.length);
    void action
      .run(async () => {
        for (const file of list) {
          await share.addPhoto(s.id, role, await shrinkPhoto(file));
          setUploading((n) => n - 1);
        }
      })
      .finally(() => {
        setUploading(0);
        void reload();
      });
  };

  const remove = (photoId: string) =>
    void action.run(async () => {
      await share.removePhoto(s.id, photoId);
      await reload();
    });

  const send = () =>
    void action.run(async () => {
      await share.send(s.id, note.trim() || undefined);
      writeStored(noteKey(s.id), '');
      await reload();
    });

  return (
    <>
      <WizardSteps at={onDish ? 2 : 1} labels={s.basedOn ? VERSION_WIZARD : undefined} />
      <article className="index-card share-card">
        {!onDish && (
          <>
            <p className="share-kicker">The recipe card</p>
            {cards.length > 0 && (
              <ul className="share-photos">
                {cards.map((p, i) => (
                  <li key={p.id} className="share-polaroid">
                    <img src={photoAddress(p.url)} alt={`Page ${i + 1} of the card`} />
                    <span>Page {i + 1}</span>
                    <button className="share-polaroid__remove" onClick={() => remove(p.id)} aria-label={`Remove page ${i + 1}`} disabled={action.busy}>
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!full && (
              <div className="share-photo-actions">
                <button className={`btn btn--big ${cards.length ? '' : 'btn--primary'}`} onClick={() => cardCamera.current?.click()} disabled={action.busy}>
                  📷 {cards.length ? 'Take a photo of the next page' : 'Take a photo of the card'}
                </button>
                <button className="btn" onClick={() => cardInput.current?.click()} disabled={action.busy}>
                  🖼 Choose from your photos
                </button>
              </div>
            )}
            <p className="share-muted">Tip: lay the card flat near a window. Messy is fine: margin notes and crossed-out amounts help us.</p>
            <NoteBox note={note} setNote={setNote} />
          </>
        )}

        {onDish && (
          <>
            <p className="share-kicker">A photo of the finished dish · optional</p>
            <p className="share-muted">It goes on the recipe card in the box, so everyone can see how it should turn out. No photo yet? Skip it: you can add one from the recipe once it's in the box.</p>
            {dish && (
              <ul className="share-photos">
                <li className="share-polaroid">
                  <img src={photoAddress(dish.url)} alt="The finished dish" />
                  <span>The dish</span>
                  <button className="share-polaroid__remove" onClick={() => remove(dish.id)} aria-label="Remove the dish photo" disabled={action.busy}>
                    ✕
                  </button>
                </li>
              </ul>
            )}

            {!dish && !full && (
              <div className="share-photo-actions share-photo-actions--two">
                <button className="btn btn--sage" onClick={() => dishCamera.current?.click()} disabled={action.busy}>
                  📷 Take a photo
                </button>
                <button className="btn" onClick={() => dishInput.current?.click()} disabled={action.busy}>
                  🖼 Choose one
                </button>
              </div>
            )}
            {typed && <NoteBox note={note} setNote={setNote} />}
          </>
        )}

        {/* capture opens the camera straight away; the others open the phone's photo library. */}
        <input ref={cardCamera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (upload('card', e.target.files), (e.target.value = ''))} />
        <input ref={dishCamera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (upload('dish', e.target.files), (e.target.value = ''))} />
        <input ref={cardInput} type="file" accept="image/*" multiple hidden onChange={(e) => (upload('card', e.target.files), (e.target.value = ''))} />
        <input ref={dishInput} type="file" accept="image/*" hidden onChange={(e) => (upload('dish', e.target.files), (e.target.value = ''))} />

        {uploading > 0 && <p className="share-muted">Sending {uploading === 1 ? 'a photo' : `${uploading} photos`}…</p>}
        {action.error && <p className="share-error">{action.error}</p>}
      </article>
      {onDish ? (
        <nav className={`share-bottom ${typed ? '' : 'share-bottom--two'}`}>
          {!typed && (
            <button className="btn" onClick={() => setPart('card')} disabled={action.busy}>
              ‹ Back
            </button>
          )}
          <button className="btn btn--primary btn--big" disabled={(!typed && !cards.length) || action.busy || uploading > 0} onClick={send}>
            {dish ? 'Send it in ›' : 'Skip and send it in ›'}
          </button>
        </nav>
      ) : (
        <nav className="share-bottom">
          <button className="btn btn--primary btn--big" disabled={!cards.length || action.busy || uploading > 0} onClick={() => (setPart('dish'), window.scrollTo(0, 0))}>
            Next: the finished dish ›
          </button>
        </nav>
      )}
    </>
  );
}

/** Anything the sender wants us to know that isn't on the card, for whoever writes it up. */
function NoteBox({ note, setNote }: { note: string; setNote: (note: string) => void }) {
  return (
    <label className="field">
      <span>
        Anything to add? <small>· optional</small>
      </span>
      <textarea
        className="field__input"
        rows={3}
        value={note}
        maxLength={NOTE_MAX}
        onChange={(e) => setNote(e.target.value)}
        placeholder="We got this from Pinterest, but we use sweet potatoes instead of regular ones."
      />
    </label>
  );
}
