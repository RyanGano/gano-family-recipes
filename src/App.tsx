import { CookMode } from './components/CookMode';
import { RecipeBox } from './components/RecipeBox';
import { RecipeCard } from './components/RecipeCard';
import { RingingAlert, TimerTray } from './components/TimerTray';
import { useRoute } from './lib/route';
import { TimersProvider } from './lib/timers';
import { WakeLockProvider } from './lib/wakeLock';
import { ShareStart } from './components/share/ShareStart';
import { ShareFlow } from './components/share/ShareFlow';
import { ShareCook } from './components/share/ShareCook';
import { MyRecipes } from './components/share/MyRecipes';

export function App() {
  const route = useRoute();

  return (
    <WakeLockProvider>
      <TimersProvider>
        {route.kind === 'box' && <RecipeBox />}
        {route.kind === 'recipe' && <RecipeCard slug={route.slug} />}
        {route.kind === 'cook' && <CookMode slug={route.slug} step={route.step} />}
        {route.kind === 'share-start' && <ShareStart />}
        {route.kind === 'share' && <ShareFlow id={route.id} />}
        {route.kind === 'share-cook' && <ShareCook id={route.id} step={route.step} />}
        {route.kind === 'mine' && <MyRecipes />}
        {route.kind !== 'cook' && route.kind !== 'share-cook' && route.kind !== 'admin-cook' && <TimerTray placement="floating" />}
        <RingingAlert />
      </TimersProvider>
    </WakeLockProvider>
  );
}
