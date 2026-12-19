import type { Recipe } from '../api/types';
import { recipeStamps, timeLine, yieldLine } from '../lib/format';
import { handPlaced } from '../lib/handPlaced';
import { photoUrl } from '../lib/recipeHost';
import { BuyLink } from './BuyList';
import { hasPlanAhead, PlanAhead } from './PlanAhead';
import { Stamps } from './Stamps';
import { CardHeart } from './Favorites';

/** One index card in the recipe box. `to` is where tapping it goes; the admin's preview passes none, and gets no heart. */
export function BoxCard({ recipe: r, to }: { recipe: Recipe; to?: string }) {
  const planAhead = hasPlanAhead(r);
  const stamps = planAhead ? [] : recipeStamps(r);
  const time = timeLine(r);
  const buys = !planAhead && r.ingredients.some((i) => i.buy);
  const hero = r.photos?.[0];
  const className = `index-card ${to ? 'index-card--link' : ''} ${stamps.length ? 'has-stamps' : ''} ${buys ? 'has-buy' : ''} ${hero ? 'has-photo' : ''} ${planAhead ? 'has-plan' : ''} ${to ? 'has-heart' : ''}`;
  const inside = (
    <>
      {hero && <img className="card-thumb" style={handPlaced(r.slug, { tilt: [1, 5], shift: 5 })} src={photoUrl(hero.src)} alt="" />}
      <Stamps stamps={stamps} seed={r.slug} />
      <span className="index-card__category">{r.category}</span>
      <span className="index-card__title">{r.title}</span>
      <span className="index-card__meta">
        Makes {yieldLine(r.yield, 1)}
        {time ? ` · ${time}` : ''}
        {r.from ? ` · from ${r.from}` : ''}
      </span>
    </>
  );
  return (
    <li className="card-stack__item">
      {to ? (
        <a className={className} href={to}>
          {inside}
        </a>
      ) : (
        <div className={className}>{inside}</div>
      )}
      {planAhead ? <PlanAhead recipe={r} /> : <BuyLink recipe={r} className="buy-link--on-card" />}
      {to && <CardHeart slug={r.slug} title={r.title} />}
    </li>
  );
}
