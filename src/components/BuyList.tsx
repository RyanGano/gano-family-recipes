import { useState } from 'react';
import type { Recipe } from '../api/types';
import { applyPicks, usePicks } from '../lib/choices';
import { buyList } from '../lib/format';
import { useScale } from '../lib/prefs';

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
