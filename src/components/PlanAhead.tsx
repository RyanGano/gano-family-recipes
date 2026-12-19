import { useState } from 'react';
import type { Recipe } from '../api/types';
import { recipeStamps } from '../lib/format';
import { handPlaced } from '../lib/handPlaced';
import { BuyItems, useBuyItems } from './BuyList';
import { Sheet } from './Sheet';
import { Stamps } from './Stamps';

/** A card with a photo has no room for its stamps, so one "Plan ahead" stamp stands in for them. */
export const hasPlanAhead = (recipe: Recipe) => Boolean(recipe.photos?.length) && recipeStamps(recipe).length > 0;

/**
 * The "Plan ahead" stamp under a card's snapshot. Opens a bottom sheet with the
 * recipe's stamps and what to buy, so the card needs no separate buy link.
 */
export function PlanAhead({ recipe }: { recipe: Recipe }) {
  const [open, setOpen] = useState(false);
  const items = useBuyItems(recipe);

  return (
    <>
      <button
        className="stamp plan-ahead"
        style={handPlaced(`${recipe.slug}:plan-ahead`, { tilt: [1, 4], shift: 2 })}
        onClick={() => setOpen(true)}
        aria-label={`Plan ahead for ${recipe.title}`}
      >
        Plan ahead
      </button>
      {open && (
        <Sheet title="Plan ahead" label={`Plan ahead for ${recipe.title}`} onClose={() => setOpen(false)}>
          <Stamps stamps={recipeStamps(recipe)} seed={recipe.slug} />
          {items.length > 0 && (
            <>
              <h3 className="plan-ahead__buy">What you might need to buy</h3>
              <BuyItems title={recipe.title} items={items} />
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
