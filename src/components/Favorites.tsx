import { dismissNotice, FAVORITES_TAB, setBoxTab, toggleFavorite, useFavoriteNotice, useFavorites } from '../lib/favorites';
import { go } from '../lib/route';

const HEART = 'M12 21s-7.5-4.6-10-9.2C.4 8.6 2.3 4.5 6.2 4.5c2.3 0 3.8 1.4 4.8 2.9 1-1.5 2.5-2.9 4.8-2.9 3.9 0 5.8 4.1 4.2 7.3C19.5 16.4 12 21 12 21z';

/** A heart, filled when the recipe is a favorite. Colors come from the stylesheet. */
export function Heart({ filled, size }: { filled: boolean; size: number }) {
  return (
    <svg className={`heart ${filled ? 'is-filled' : ''}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d={HEART} />
    </svg>
  );
}

/** The heart in the bottom corner of a card in the box, clear of its snapshot and stamps. */
export function CardHeart({ slug, title }: { slug: string; title: string }) {
  const on = useFavorites().includes(slug);
  return (
    <button
      type="button"
      className="card-heart"
      onClick={() => toggleFavorite({ slug, title })}
      aria-pressed={on}
      aria-label={on ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
    >
      <Heart filled={on} size={26} />
    </button>
  );
}

/** "Favorite" / "Favorited" in the recipe card's top bar. */
export function FavoritePill({ slug, title }: { slug: string; title: string }) {
  const on = useFavorites().includes(slug);
  return (
    <button
      type="button"
      className={`pill favorite-pill ${on ? 'is-on' : ''}`}
      onClick={() => toggleFavorite({ slug, title })}
      aria-pressed={on}
    >
      <Heart filled={on} size={18} />
      {/* On a phone the word is for screen readers only, so the top bar stays on one line. */}
      <span className="favorite-pill__word">{on ? 'Favorited' : 'Favorite'}</span>
    </button>
  );
}

/** "Saved to Favorites · See all" or "Removed … · Undo", for a few seconds after a heart is tapped. */
export function FavoriteNoticeBar() {
  const notice = useFavoriteNotice();
  if (!notice) return null;
  return (
    <div className="favorite-notice" role="status">
      <span className="favorite-notice__text">{notice.text}</span>
      {notice.kind === 'removed' ? (
        <button
          type="button"
          className="favorite-notice__act"
          onClick={() => {
            notice.undo();
            dismissNotice();
          }}
        >
          Undo
        </button>
      ) : (
        <button
          type="button"
          className="favorite-notice__act"
          onClick={() => {
            setBoxTab(FAVORITES_TAB);
            dismissNotice();
            go({ kind: 'box' });
          }}
        >
          See all
        </button>
      )}
    </div>
  );
}
