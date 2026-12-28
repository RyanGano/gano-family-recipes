import { CookMode } from './components/CookMode';
import { RecipeBox } from './components/RecipeBox';
import { MealCard } from './components/MealCard';
import { RecipeCard } from './components/RecipeCard';
import { PrintCards } from './components/PrintCards';
import { RingingAlert, TimerTray } from './components/TimerTray';
import { useRoute } from './lib/route';
import { TimersProvider } from './lib/timers';
import { TimerNoticeSync } from './lib/timerNotices';
import { WakeLockProvider } from './lib/wakeLock';
import { ShareStart } from './components/share/ShareStart';
import { VersionStart } from './components/share/VersionStart';
import { AddChoice } from './components/share/meal/AddChoice';
import { DishRecipe } from './components/share/meal/DishRecipe';
import { MealFlow } from './components/share/meal/MealFlow';
import { MealStart } from './components/share/meal/MealStart';
import { ShareFlow } from './components/share/ShareFlow';
import { ShareCook } from './components/share/ShareCook';
import { MyRecipes } from './components/share/MyRecipes';
import { AdminInbox } from './components/share/admin/AdminInbox';
import { AdminReview } from './components/share/admin/AdminReview';
import { AdminMeal } from './components/share/admin/AdminMeal';
import { AdminCook } from './components/share/admin/AdminCook';
import { Settings } from './components/Settings';
import { MoveHere } from './components/share/move/MoveHere';
import { MoveShow } from './components/share/move/MoveShow';
import { UpdateNotice } from './components/UpdateNotice';
import { FavoriteNoticeBar } from './components/Favorites';
import { useEffect } from 'react';
import { getRecipe, listMeals } from './api';
import { SITE_NAME, pageTitle } from './lib/linkPreview';

export function App() {
  const route = useRoute();

  // A recipe or meal link opens on a page titled for it (see lib/linkPreview.ts); keep the tab's
  // title in step as the cook moves around the site.
  const slug = route.kind === 'recipe' || route.kind === 'cook' || route.kind === 'meal' ? route.slug : undefined;
  const isMeal = route.kind === 'meal';
  useEffect(() => {
    if (!slug) {
      document.title = SITE_NAME;
      return;
    }
    let live = true;
    const found = isMeal ? listMeals().then((meals) => meals.find((m) => m.slug === slug)) : getRecipe(slug);
    found.then((page) => {
      if (live) document.title = page ? pageTitle(page) : SITE_NAME;
    });
    return () => {
      live = false;
    };
  }, [slug, isMeal]);

  return (
    <WakeLockProvider>
      <TimersProvider>
        <TimerNoticeSync />
        {route.kind === 'box' && <RecipeBox />}
        {route.kind === 'recipe' && <RecipeCard slug={route.slug} />}
        {route.kind === 'meal' && <MealCard slug={route.slug} />}
        {route.kind === 'print' && <PrintCards recipes={route.recipes} />}
        {route.kind === 'cook' && <CookMode slug={route.slug} step={route.step} />}
        {route.kind === 'share-start' && <AddChoice />}
        {route.kind === 'share-recipe' && <ShareStart />}
        {route.kind === 'share-version' && <VersionStart base={route.base} />}
        {route.kind === 'share-meal-start' && <MealStart />}
        {route.kind === 'share-meal' && <MealFlow key={route.id} id={route.id} dish={route.dish} />}
        {route.kind === 'share-dish' && <DishRecipe key={route.dish} mealId={route.meal} dishId={route.dish} />}
        {route.kind === 'share' && <ShareFlow id={route.id} />}
        {route.kind === 'share-cook' && <ShareCook id={route.id} step={route.step} />}
        {route.kind === 'mine' && <MyRecipes />}
        {route.kind === 'settings' && <Settings />}
        {route.kind === 'move' && <MoveHere key={route.code} code={route.code} />}
        {route.kind === 'move-show' && <MoveShow />}
        {route.kind === 'admin' && <AdminInbox />}
        {route.kind === 'admin-meal' && <AdminMeal id={route.id} />}
        {route.kind === 'admin-item' && <AdminReview id={route.id} />}
        {route.kind === 'admin-cook' && <AdminCook id={route.id} step={route.step} />}
        {route.kind !== 'cook' && route.kind !== 'share-cook' && route.kind !== 'admin-cook' && route.kind !== 'print' && <TimerTray placement="floating" />}
        <RingingAlert />
        <UpdateNotice />
        <FavoriteNoticeBar />
      </TimersProvider>
    </WakeLockProvider>
  );
}
