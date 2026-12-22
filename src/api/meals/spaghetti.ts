import type { Meal } from '../types';

/** Shared by Ryan through "Share a recipe". */
export const spaghetti: Meal = {
  slug: 'spaghetti',
  title: 'Spaghetti',
  cuisine: 'Italian',
  from: 'Ryan & Lisa Gano',
  sharedBy: 'Ryan',
  story: 'This was the first meal we ever tried to make fully from scratch. We love it!',
  dishes: [
    {
      id: 'spaghetti',
      name: 'Spaghetti',
      storeBought: {
        buy: '1 jar of your choice of spaghetti sauce (about 24 ounces) and 12 ounces of Barilla regular spaghetti noodles.',
        note: 'For the meat sauce, also pick up 1 pound of ground sausage. The recipe has a store-bought option for both the sauce and the noodles.',
      },
      note: 'One batch feeds 4.',
      recipe: 'spaghetti',
    },
    {
      id: 'breadsticks',
      name: 'Breadsticks',
      storeBought: { buy: 'Any store-bought breadsticks.' },
      note: 'A homemade batch makes 24, so 4 people will have leftovers.',
      recipe: 'breadsticks',
    },
    {
      id: 'caesar-salad',
      name: 'Caesar salad',
      storeBought: {
        buy: 'Any pre-packaged Caesar salad, enough for 4.',
        note: 'Mix it just before serving.',
      },
    },
  ],
  notes: [
    'Making the breadsticks? Start them first, about 2½ hours before dinner.',
    'If you are making the sauce and noodles from scratch, make them early, while the breadstick dough rises.',
    'Start the water for the noodles before you brown the sausage.',
    'Mix the salad last, right before everyone sits down.',
  ],
  photos: [{ src: 'photos/spaghetti-meal.jpg', caption: 'The whole meal' }],
};
