import type { Recipe } from '../api/types';
import { href } from '../lib/route';
import { useRecipeList } from '../lib/useRecipes';

/** "Goes with" links to recipes served alongside this one (`Recipe.goesWith`). */
export function GoesWith({ recipe }: { recipe: Recipe }) {
  const list = useRecipeList();
  if (!recipe.goesWith?.length || list.kind !== 'ready') return null;
  const links = recipe.goesWith.flatMap((g) => {
    const other = list.value.find((r) => r.slug === g.slug);
    return other ? [{ ...g, title: other.title }] : [];
  });
  if (!links.length) return null;
  return (
    <ul className="goes-with">
      {links.map((g) => (
        <li key={g.slug}>
          <a className="goes-with__link" href={href({ kind: 'recipe', slug: g.slug })}>
            <span aria-hidden>🍽</span> {g.title}
          </a>
          <span className="goes-with__note">{g.note}</span>
        </li>
      ))}
    </ul>
  );
}
