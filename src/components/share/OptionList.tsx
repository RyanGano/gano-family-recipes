import type { ReactNode } from 'react';

export interface Option {
  key: string;
  label: ReactNode;
  /** A small line under the label, e.g. "Our best guess". */
  note?: string;
  on: boolean;
  onPick: () => void;
}

/**
 * Answers as a list of radio rows, each with a round mark that fills with a ✓ when it's the one
 * picked, so it's plain which answer is chosen even before anyone taps.
 */
export function OptionList({ label, options }: { label: string; options: Option[] }) {
  return (
    <div className="share-options" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={o.on} className={`share-option ${o.on ? 'is-on' : ''}`} onClick={o.onPick}>
          <span className="share-option__mark" aria-hidden>
            {o.on ? '✓' : ''}
          </span>
          <span className="share-option__label">
            {o.label}
            {o.note && <small className="share-option__note">{o.note}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}
