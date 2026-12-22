import type { Meal } from '../types';

export const potstickersAndEggFlowerSoup: Meal = {
  slug: 'potstickers-and-egg-flower-soup',
  title: 'Potstickers & Egg Flower Soup',
  cuisine: 'Chinese',
  from: 'Ryan & Lisa Gano',
  dishes: [
    {
      id: 'potstickers',
      name: 'Potstickers',
      recipe: 'potstickers',
      storeBought: { buy: '1 bag of frozen potstickers (20 to 24 ounces).', note: 'Cook them by the directions on the bag.' },
      note: 'Plan on about 6 each. A homemade batch makes about 45, so there are extras to freeze.',
    },
    {
      id: 'soup',
      name: 'Egg flower soup',
      recipe: 'egg-flower-soup',
      storeBought: { buy: '1 packet of egg flower soup mix, plus the eggs it calls for.' },
    },
  ],
  notes: [
    'Fold the potstickers first. Start the broth, fry the potstickers while it heats, and add the egg to the soup last.',
    'With potstickers from the freezer, start the broth and the potstickers together.',
  ],
  photos: [{ src: 'photos/potstickers-and-egg-flower-soup-meal.jpg', caption: 'Potstickers in soy sauce, with a bowl of egg flower soup' }],
};
