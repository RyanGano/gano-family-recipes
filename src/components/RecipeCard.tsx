import { useEffect, useMemo, useState } from 'react';
import { photoUrl } from '../lib/recipeHost';
import type { Recipe } from '../api/types';
import { formatMinutes, formatTimerLength, nightBeforeNotice, scaleIngredient } from '../lib/format';
import { toggle, useChecked, useLastStep, useScale } from '../lib/prefs';
import { href } from '../lib/route';
import { cookSteps, screenOf } from '../lib/cookSteps';
import { useCookSteps, useRecipe, useRecipeList } from '../lib/useRecipes';
import { Amount } from './Amount';
import { hasPlanAhead, PlanAhead } from './PlanAhead';
import { RecipeLink } from './RecipeLink';
import { ownLines } from '../api/basedOn';
import { BasedOn } from './BasedOn';
import { sharingEnabled } from '../lib/share/api';
import { GoesWith } from './GoesWith';
import { PartOfMeals } from './MealCard';
import { SubstituteButton } from './SubstituteButton';
import { ScalePicker } from './ScalePicker';
import { ShareButton } from './ShareButton';
import { linkTo } from '../lib/shareLink';
import { handPlaced } from '../lib/handPlaced';
import { PhotoViewer } from './PhotoViewer';
import { ChoicePicker } from './ChoicePicker';
import { applyPicks, noteText, usePicks } from '../lib/choices';
import { liveHost, type RecipeHost } from '../lib/recipeHost';
import { useApprovedCookPhotos, withCookPhotos } from '../lib/cookPhotos';
import { CookPhotoShare } from './CookPhotoShare';
import { QrDialog } from './QrCode';
import { FavoritePill } from './Favorites';
import { RoutinePanel } from './RoutinePanel';
import { StepWarning } from './StepWarning';

/** The classic recipe card: ingredients and directions on lined paper. */
export function RecipeCard({ slug }: { slug: string }) {
  const recipe = useRecipe(slug);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (recipe.kind === 'loading') return <div className="card-page" />;
  if (recipe.kind === 'missing') {
    return (
      <div className="card-page">
        <article className="index-card index-card--full">
          <h1 className="hand-title">Card not found</h1>
          <p>
            That recipe isn't in the box. <a href={href({ kind: 'box' })}>Back to the recipe box</a>
          </p>
        </article>
      </div>
    );
  }
  return <RecipeCardView recipe={recipe.value} host={liveHost(slug)} />;
}

/** The recipe card for a recipe that isn't in the box: a draft sent in through "Share a recipe". */
export function DraftRecipeCard({ recipe, host }: { recipe: Recipe; host: RecipeHost }) {
  return <RecipeCardView recipe={recipe} host={host} />;
}

function RecipeCardView({ recipe: base, host }: { recipe: Recipe; host: RecipeHost }) {
  const [picks, setPicks] = usePicks(host.key);
  const familyPhotos = useApprovedCookPhotos();
  const recipe = useMemo(() => {
    const picked = applyPicks(base, picks);
    return host.draft ? picked : withCookPhotos(picked, familyPhotos);
  }, [base, picks, host.draft, familyPhotos]);
  // On a recipe based on another, the lines that differ from it are marked.
  const list = useRecipeList();
  const first = recipe.basedOn && list.kind === 'ready' ? list.value.find((r) => r.slug === recipe.basedOn) : undefined;
  const own = useMemo(() => (first ? ownLines(first, recipe) : undefined), [first, recipe]);
  const [scale, setScale] = useScale(host.key);
  const [checked, setChecked] = useChecked(host.key);
  const [lastStep] = useLastStep(host.key);
  const stepCount = recipe.steps.length;
  // Cook mode numbers its screens with linked recipes folded in, so card steps map through it.
  const screens = useCookSteps(recipe) ?? cookSteps(recipe, []);
  const resumeAt = lastStep > 0 ? screens[lastStep - 1] : undefined;
  const aheadNotice = nightBeforeNotice(recipe);
  const hero = recipe.photos?.[0];
  const planAhead = hasPlanAhead(recipe);
  const photoCount = recipe.photos?.length ?? 0;
  const [viewing, setViewing] = useState(false);
  const [showingQr, setShowingQr] = useState(false);
  const recipeUrl = linkTo(href({ kind: 'recipe', slug: recipe.slug }));

  return (
    <div className="card-page">
      <nav className="topbar">
        <a className="pill" href={href(host.back.to)}>
          {host.back.label}
        </a>
        <div className="topbar__end">
          {!host.draft && <FavoritePill slug={recipe.slug} title={recipe.title} />}
          {!host.draft && (
            <ShareButton
              link={() => ({
                title: recipe.title,
                text: `${recipe.title} from the Gano Family Recipe Box`,
                url: recipeUrl,
              })}
            />
          )}
        </div>
      </nav>

      <article className={`index-card index-card--full ${hero ? 'has-photo' : ''} ${host.draft ? 'is-draft' : ''}`}>
        {host.draft && (
          <div className="draft-ribbon">Draft · not in the recipe box yet</div>
        )}
        <header className={`card-head ${planAhead ? 'has-plan' : ''}`}>
          {hero && (
            <button
              className="card-thumb card-thumb--button"
              style={handPlaced(recipe.slug, { tilt: [1, 5], shift: 5 })}
              onClick={() => setViewing(true)}
              aria-label={`See ${photoCount === 1 ? 'the photo' : `all ${photoCount} photos`} of ${recipe.title}`}
            >
              <img src={photoUrl(hero.src)} alt="" />
              {photoCount > 1 && <span className="card-thumb__count">{photoCount}</span>}
            </button>
          )}
          {planAhead && <PlanAhead recipe={recipe} />}
          <span className="index-card__category">{recipe.category}</span>
          <h1 className="hand-title">{recipe.title}</h1>
          {recipe.from && <p className="from-line">From the kitchen of <span className="hand">{recipe.from}</span></p>}
          {recipe.sharedBy && <p className="from-line">Shared by <span className="hand">{recipe.sharedBy}</span></p>}
          {recipe.source && <p className="from-line">Adapted from <span className="hand">{recipe.source}</span></p>}
          <BasedOn recipe={recipe} />
          {recipe.story && <p className="story">{recipe.story}</p>}
          {!host.draft && <PartOfMeals slug={recipe.slug} />}
          <div className="badges">
            {recipe.prepMinutes ? <span className="badge">Prep {recipe.prepMinutes} min</span> : null}
            {recipe.cookMinutes ? <span className="badge">Cook {recipe.cookMinutes} min</span> : null}
            {recipe.waitTime ? (
              <span className="badge">
                {recipe.waitTime.label[0].toUpperCase() + recipe.waitTime.label.slice(1)} {formatMinutes(recipe.waitTime.minutes)}
              </span>
            ) : null}
            <span className="badge">{stepCount} steps</span>
          </div>
        </header>

        {aheadNotice && (
          <p className="ahead-notice">
            <span aria-hidden>🌙</span> {aheadNotice}
          </p>
        )}

        {recipe.routine && !host.draft && <RoutinePanel recipe={recipe} picks={picks} setPicks={setPicks} compact />}

        <div className="cook-cta">
          <a className="btn btn--primary btn--big" href={href(host.cook(0))}>
            Start cooking · step by step
          </a>
          {resumeAt && (
            <a className="btn btn--ghost" href={href(host.cook(lastStep))}>
              Pick up at step {resumeAt.num}
            </a>
          )}
        </div>

        {!host.draft && (
          <div className="card-tools">
            <a className="btn btn--ghost" href={href({ kind: 'print', recipes: [{ slug: recipe.slug, copies: 1 }] })}>
              🖨 Print a recipe card
            </a>
            <button type="button" className="btn btn--ghost" onClick={() => setShowingQr(true)}>
              ▦ Show QR code
            </button>
            {sharingEnabled && !recipe.basedOn && (
              <a className="btn btn--ghost" href={href({ kind: 'share-version', base: recipe.slug })}>
                ✎ Make your own version
              </a>
            )}
          </div>
        )}

        <ScalePicker recipe={recipe} scale={scale} onChange={setScale} />
        <ChoicePicker recipe={recipe} picks={picks} onChange={setPicks} />

        <section>
          <h2 className="card-section">Ingredients</h2>
          {recipe.sections.map((section) => {
            const items = recipe.ingredients.filter((i) => i.section === section);
            if (!items.length) return null;
            return (
              <div key={section}>
                {recipe.sections.length > 1 && <h3 className="card-subsection">{section}</h3>}
                <ul className="ingredients">
                  {items.map((ing) => {
                    const id = `ing:${ing.id}`;
                    const done = checked.includes(id);
                    return (
                      <li key={ing.id} className={own?.ingredients.has(ing.id) ? 'own-line' : undefined}>
                        <button className={`check-row ${done ? 'is-done' : ''}`} onClick={() => setChecked(toggle(checked, id))} aria-pressed={done}>
                          <span className="box" aria-hidden>{done ? '✓' : ''}</span>
                          <span>
                            <Amount line={scaleIngredient(ing, { scale })} />
                          </span>
                        </button>
                        <RecipeLink ingredient={ing} scale={scale} />
                        <SubstituteButton ingredient={ing} use={{ scale }} />
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {checked.length > 0 && (
            <button className="link-btn" onClick={() => setChecked([])}>
              Clear checkmarks
            </button>
          )}
        </section>

        {recipe.equipment?.length ? (
          <section>
            <h2 className="card-section">You'll need</h2>
            <ul className="plain-list">
              {recipe.equipment.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          <h2 className="card-section">Directions</h2>
          {recipe.sections.map((section) => {
            const steps = recipe.steps.filter((s) => s.section === section);
            if (!steps.length) return null;
            return (
              <div key={section}>
                {recipe.sections.length > 1 && <h3 className="card-subsection">{section}</h3>}
                <ol className="directions">
                  {steps.map((s) => {
                    const stepNumber = recipe.steps.indexOf(s) + 1;
                    return (
                      <li key={s.id} value={stepNumber} className={own?.steps.has(s.id) ? 'own-line' : undefined}>
                        <a className="direction" href={href(host.cook(screenOf(screens, s)))}>
                          {s.nightBefore && <span className="badge badge--night">🌙 Night before</span>}
                          {s.text}
                          {s.warning && <StepWarning text={s.warning} />}
                          {s.picture && <img className="step-picture" src={photoUrl(s.picture.src)} alt={s.picture.alt} />}
                          {s.timers?.map((t) => (
                            <span key={t.label} className="badge badge--timer">⏱ {formatTimerLength(t)}</span>
                          ))}
                        </a>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </section>

        {recipe.goesWith?.length ? (
          <section>
            <h2 className="card-section">Goes with</h2>
            <GoesWith recipe={recipe} />
          </section>
        ) : null}

        {recipe.notes?.length ? (
          <section>
            <h2 className="card-section">Notes</h2>
            <ul className="plain-list">
              {recipe.notes.map(noteText).map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {!host.draft && <CookPhotoShare slug={recipe.slug} title={recipe.title} />}

        {viewing && recipe.photos && <PhotoViewer title={recipe.title} photos={recipe.photos} onClose={() => setViewing(false)} />}
      </article>
      {showingQr && <QrDialog title={recipe.title} url={recipeUrl} onClose={() => setShowingQr(false)} />}
    </div>
  );
}
