import type { ReactNode } from 'react';

/** A panel that slides up from the bottom of the screen. Tapping outside it closes it. */
export function Sheet({ title, label, onClose, children }: { title: string; label: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="sheet" onClick={onClose}>
      <div className="sheet__panel" role="dialog" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="sheet__head">
          <h2 className="hand-title">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
