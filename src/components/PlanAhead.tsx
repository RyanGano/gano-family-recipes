import { useState } from 'react';
import type { Recipe } from '../api/types';
import { recipeStamps } from '../lib/format';
import { handPlaced } from '../lib/handPlaced';
import { BuyItems, useBuyItems } from './BuyList';
import { Sheet } from './Sheet';
import { Stamps } from './Stamps';

/** Whether a recipe has anything to plan for: stamps, or things to buy. */
export const hasPlanAhead = (recipe: Recipe) => recipeStamps(recipe).length > 0 || recipe.ingredients.some((i) => i.buy);

/**
 * The "Plan ahead" stamp in a card's top corner, under the snapshot when there is one.
 * Opens a bottom sheet with the recipe's stamps and what to buy.
 */
export function PlanAhead({ recipe }: { recipe: Recipe }) {
  const [open, setOpen] = useState(false);
  const items = useBuyItems(recipe);
  const stamps = recipeStamps(recipe);
  // The cook's picks can leave nothing to buy.
  if (!stamps.length && !items.length) return null;

  return (
    <>
      <button
        className={`stamp plan-ahead ${recipe.photos?.length ? 'plan-ahead--under-photo' : ''}`}
        style={handPlaced(`${recipe.slug}:plan-ahead`, { tilt: [1, 4], shift: 2 })}
        onClick={() => setOpen(true)}
        aria-label={`Plan ahead for ${recipe.title}`}
      >
        Plan ahead
      </button>
      {open && (
        <Sheet title="Plan ahead" label={`Plan ahead for ${recipe.title}`} onClose={() => setOpen(false)}>
          <Stamps stamps={stamps} seed={recipe.slug} />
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
