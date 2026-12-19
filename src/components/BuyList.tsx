import { useState } from 'react';
import type { Recipe } from '../api/types';
import { applyPicks, usePicks } from '../lib/choices';
import { buyList } from '../lib/format';
import { useScale } from '../lib/prefs';
import { Sheet } from './Sheet';

/** What to buy for a recipe, at the cook's scale. */
export function useBuyItems(recipe: Recipe): string[] {
  const [scale] = useScale(recipe.slug);
  const [picks] = usePicks(recipe.slug);
  // Only what the cook picked: the high-altitude yeast, not both amounts.
  return buyList(applyPicks(recipe, picks), scale);
}

/** The things to buy, one per line, with a button to copy them. */
export function BuyItems({ title, items }: { title: string; items: string[] }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${title}\n${items.map((i) => `- ${i}`).join('\n')}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the list is still on screen to read.
    }
  };

  return (
    <>
      <ul className="buy-list">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <div className="sheet__foot">
        <button className="btn btn--ghost" onClick={copy}>
          {copied ? 'Copied' : 'Copy list'}
        </button>
      </div>
    </>
  );
}

/**
 * "What you might need to buy": a link that opens a bottom sheet listing the
 * ingredients marked `buy`. Renders nothing when the recipe has none.
 */
export function BuyLink({ recipe, className = '' }: { recipe: Recipe; className?: string }) {
  const [open, setOpen] = useState(false);
  const items = useBuyItems(recipe);
  if (!items.length) return null;

  return (
    <>
      <button className={`buy-link ${className}`} onClick={() => setOpen(true)}>
        <span aria-hidden>🛒</span> What you might need to buy
      </button>
      {open && (
        <Sheet title="Not always on hand" label={`What you might need to buy for ${recipe.title}`} onClose={() => setOpen(false)}>
          <BuyItems title={recipe.title} items={items} />
        </Sheet>
      )}
    </>
  );
}
