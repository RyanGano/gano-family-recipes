import type { Choice, When } from './types';

/**
 * High-altitude baking. Add `altitudeChoice` to a recipe's `choices`, then tag the
 * sea-level and high-altitude versions of any ingredient or step with `SEA_LEVEL` /
 * `HIGH_ALTITUDE` (e.g. `flour` and `flour-high`, `bake` and `bake-high`). A step can
 * list both versions of an ingredient in `uses`; only the picked one shows.
 */
export const altitudeChoice: Choice = {
  id: 'altitude',
  label: 'Altitude',
  options: [
    { id: 'sea-level', label: 'Below 3,500 ft' },
    { id: 'high', label: 'High altitude (3,500 ft and up)', emoji: '⛰️' },
  ],
};

export const SEA_LEVEL: When = { choice: 'altitude', option: 'sea-level' };
export const HIGH_ALTITUDE: When = { choice: 'altitude', option: 'high' };
