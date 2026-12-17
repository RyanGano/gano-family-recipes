import type { Recipe } from '../types';
import { breakfastPuffs } from './breakfast-puffs';
import { caramelPopcorn } from './caramel-popcorn';
import { chocolateChipCookies } from './chocolate-chip-cookies';
import { chocolateChipScones } from './chocolate-chip-scones';
import { chocolateCrinkleCookies } from './chocolate-crinkle-cookies';
import { chocolateFrosting } from './chocolate-frosting';
import { chocolateFudge } from './chocolate-fudge';
import { cinnamonRolls } from './cinnamon-rolls';
import { cranberryWhiteChocolateBars } from './cranberry-white-chocolate-bars';
import { creamCheeseFrosting } from './cream-cheese-frosting';
import { creamCheeseMints } from './cream-cheese-mints';
import { gingersnapCookies } from './gingersnap-cookies';
import { gooeyCaramelPopcorn } from './gooey-caramel-popcorn';
import { hamAndBaconCheesyPotatoes } from './ham-and-bacon-cheesy-potatoes';
import { homemadeBread } from './homemade-bread';
import { homemadePastaNoodles } from './homemade-pasta-noodles';
import { noBakeCookies } from './no-bake-cookies';
import { ooeyGooeyButterCake } from './ooey-gooey-butter-cake';
import { orangeTwists } from './orange-twists';
import { peppermintBars } from './peppermint-bars';
import { redPastaSauce } from './red-pasta-sauce';
import { sugarCookies } from './sugar-cookies';
import { tripleLayerBrownies } from './triple-layer-brownies';
import { whiteButtercreamFrosting } from './white-buttercream-frosting';

/** Every recipe in the box. Add new recipes here. */
export const allRecipes: Recipe[] = [breakfastPuffs, orangeTwists, cinnamonRolls, homemadeBread, creamCheeseFrosting, chocolateFrosting, creamCheeseMints, ooeyGooeyButterCake, chocolateChipScones, whiteButtercreamFrosting, sugarCookies, redPastaSauce, homemadePastaNoodles, tripleLayerBrownies, chocolateChipCookies, gooeyCaramelPopcorn, chocolateCrinkleCookies, chocolateFudge, gingersnapCookies, noBakeCookies, peppermintBars, caramelPopcorn, cranberryWhiteChocolateBars, hamAndBaconCheesyPotatoes];
