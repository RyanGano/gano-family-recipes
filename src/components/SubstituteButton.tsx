import { useEffect, useState } from 'react';
import type { Ingredient } from '../api/types';
import { findSubstitution, substituteFor } from '../lib/substitutions';

type Use = { scale: number; fraction?: number; quantity?: number; maxQuantity?: number };

/**
 * "⇄ Substitute" under an ingredient that has an entry in the substitution chart.
 * Tapping it opens a popup with the swap measured for this amount.
 */
export function SubstituteButton({ ingredient, use }: { ingredient: Ingredient; use: Use }) {
  const [open, setOpen] = useState(false);
  if (!findSubstitution(ingredient)) return null;
  return (
    <>
      <button type="button" className="sub-btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span aria-hidden>⇄</span> Substitute
      </button>
      {open && <SubstitutePopup ingredient={ingredient} use={use} onClose={() => setOpen(false)} />}
    </>
  );
}

function SubstitutePopup({ ingredient, use, onClose }: { ingredient: Ingredient; use: Use; onClose: () => void }) {
  const view = substituteFor(ingredient, use)!;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="sub-sheet"
      onClick={onClose}
      // Keep cook mode's swipe-to-change-step from seeing touches on the popup.
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <div className="sub-sheet__card" role="dialog" aria-modal="true" aria-label={view.heading} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon-btn sub-sheet__close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <p className="sub-sheet__kicker">Out of {ingredient.name}?</p>
        <h2 className="sub-sheet__title">{view.heading}, use:</h2>
        {view.note && <p className="sub-sheet__note">{view.note}</p>}
        {view.options.map((o, i) => (
          <div key={i}>
            {i > 0 && <p className="sub-sheet__or">or</p>}
            <ul className="sub-sheet__option">
              {o.lines.map((l, j) => (
                <li key={j}>
                  {j > 0 && <span className="sub-sheet__plus">+ </span>}
                  {l.amount && <strong className="amt">{l.amount}</strong>} {l.name}
                </li>
              ))}
            </ul>
            {o.note && <p className="sub-sheet__note">{o.note}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
