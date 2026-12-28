import type { Recipe } from '../api/types';
import { href } from '../lib/route';
import { useRecipeList } from '../lib/useRecipes';

/**
 * The links between a recipe and its variations: "Based on Buttery Rolls" on the variation's
 * card, "Also made as Garlic Parmesan Butter Rolls" on the first recipe's.
 */
export function BasedOn({ recipe }: { recipe: Recipe }) {
  const list = useRecipeList();
  if (list.kind !== 'ready') return null;
  const first = recipe.basedOn ? list.value.find((r) => r.slug === recipe.basedOn) : undefined;
  const variations = list.value.filter((r) => r.basedOn === recipe.slug);
  return (
    <>
      {first && (
        <p className="from-line">
          Based on <a href={href({ kind: 'recipe', slug: first.slug })}>{first.title}</a>
          {first.from && <> from {first.from}</>}. <span className="own-line">This color</span> marks what’s different.
        </p>
      )}
      {variations.length > 0 && (
        <p className="from-line">
          Also made as{' '}
          {variations.map((v, i) => (
            <span key={v.slug}>
              {i > 0 && ', '}
              <a href={href({ kind: 'recipe', slug: v.slug })}>{v.title}</a>
            </span>
          ))}
        </p>
      )}
    </>
  );
}
