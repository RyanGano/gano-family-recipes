import { useEffect } from 'react';
import { href } from '../../../lib/route';
import { sharingEnabled } from '../../../lib/share/api';
import { useMyMeals } from '../../../lib/share/meals';
import { useMine } from '../../../lib/share/useShare';
import { ShareTop, SharingOff } from '../ShareStart';

/** /share: one recipe, or a whole meal? */
export function AddChoice() {
  const mine = useMine();
  const meals = useMyMeals().filter((m) => m.stage === 'building');
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  if (!sharingEnabled) return <SharingOff />;
  const inMeals = new Set(meals.flatMap((m) => m.submissions));
  const recipes = mine.kind === 'ready' ? mine.value.filter((r) => r.stage === 'new' && !inMeals.has(r.id)) : [];
  return (
    <div className="share-page">
      <ShareTop title="Add to the box" back={{ kind: 'box' }} />
      {meals.length + recipes.length > 0 && (
        <article className="index-card share-card share-card--resume">
          <p className="share-kicker">Not finished yet</p>
          {meals.map((m) => (
            <a key={m.id} className="btn btn--sage" href={href({ kind: 'share-meal', id: m.id })}>
              Keep going with {m.title} ›
            </a>
          ))}
          {recipes.map((r) => (
            <a key={r.id} className="btn btn--sage" href={href({ kind: 'share', id: r.id })}>
              Keep going with {r.title} ›
            </a>
          ))}
        </article>
      )}
      <article className="index-card share-card">
        <h2 className="share-hand">What are you adding?</h2>
        <div className="share-choices">
          <a className="share-choice" href={href({ kind: 'share-recipe' })}>
            <span className="share-choice__icon" aria-hidden>
              📇
            </span>
            <b>One recipe</b>
            <small>From a card, a photo or typed in</small>
          </a>
          <a className="share-choice" href={href({ kind: 'share-meal-start' })}>
            <span className="share-choice__icon" aria-hidden>
              🍽️
            </span>
            <b>A whole meal</b>
            <small>Dishes you serve together, homemade or bought</small>
          </a>
        </div>
        <a className="version-row version-row--choice" href={href({ kind: 'share-version' })}>
          <span>
            <b>Like one in the box, with changes</b>
            <small>Pick a recipe and just say what's different</small>
          </span>
          <span aria-hidden>›</span>
        </a>
        <p className="share-muted">Not sure? Start with a recipe. You can put it in a meal later.</p>
      </article>
    </div>
  );
}
