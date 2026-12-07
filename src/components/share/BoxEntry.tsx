import { href } from '../../lib/route';
import { sharingEnabled } from '../../lib/share/api';
import { useMine } from '../../lib/share/useShare';
import { MineList } from './MyRecipes';

/** At the top of the recipe box: "Add your family's recipe", and the recipes this phone has going. */
export function BoxEntry() {
  const mine = useMine();
  if (!sharingEnabled) return null;
  const going = mine.kind === 'ready' ? mine.value.filter((r) => r.stage !== 'withdrawn' && r.stage !== 'declined' && r.stage !== 'live').slice(0, 3) : [];
  return (
    <>
      <li className="card-stack__item">
        <a className="index-card index-card--link share-add-card" href={href({ kind: 'share-start' })}>
          <span className="share-add-card__title">＋ Add your family's recipe</span>
          <span className="share-add-card__sub">Snap the card or type it in. We'll turn it into a step-by-step recipe.</span>
        </a>
      </li>
      {going.length > 0 && (
        <li className="card-stack__item">
          <div className="index-card share-mine-card">
            <a className="index-card__category" href={href({ kind: 'mine' })}>
              My recipes ›
            </a>
            <MineList list={going} />
          </div>
        </li>
      )}
    </>
  );
}
