import { HIGH_ALTITUDE, NORMAL_ALTITUDE, withHighAltitude } from '../altitude';
import type { Recipe, When } from '../types';

const NO_NUTS: When = { choice: 'nuts', option: 'no-nuts' };
const WITH_NUTS: When = { choice: 'nuts', option: 'with-nuts' };

const guided: Recipe = withHighAltitude({
  slug: 'chocolate-chip-cookies',
  title: 'Chocolate Chip Cookies',
  category: 'Cookies',
  tags: ['cookies', 'chocolate chips', 'drop cookies', 'toll house', 'baked'],
  yield: { amount: 30, unit: 'cookies' },
  prepMinutes: 20,
  cookMinutes: 40,
  sections: ['Dough', 'Baking'],
  choices: [
    {
      id: 'nuts',
      label: 'Nuts',
      options: [
        { id: 'no-nuts', label: 'No nuts' },
        { id: 'with-nuts', label: 'With nuts', emoji: '🥜' },
      ],
    },
  ],
  equipment: [
    'Stand mixer or hand mixer, and a large mixing bowl',
    'Small bowl and a whisk or fork',
    'Rubber spatula or wooden spoon',
    'Measuring cups and spoons',
    '2 baking sheets',
    'Parchment paper',
    'Thin spatula',
    'Cooling racks',
  ],
  ingredients: [
    { id: 'flour', section: 'Dough', quantity: 2.25, unit: 'cup', name: 'all-purpose flour' },
    {
      id: 'extra-flour',
      section: 'Dough',
      quantity: 1,
      maxQuantity: 2,
      unit: 'tablespoon',
      name: 'more all-purpose flour',
      note: 'because there are no nuts',
      when: NO_NUTS,
    },
    { id: 'baking-soda', section: 'Dough', quantity: 1, unit: 'teaspoon', name: 'baking soda' },
    { id: 'salt', section: 'Dough', quantity: 0.5, unit: 'teaspoon', name: 'salt' },
    { id: 'butter', section: 'Dough', quantity: 1, unit: 'cup', name: 'salted butter', note: 'softened' },
    { id: 'sugar', section: 'Dough', quantity: 0.75, unit: 'cup', name: 'granulated sugar' },
    { id: 'brown-sugar', section: 'Dough', quantity: 0.75, unit: 'cup', name: 'light brown sugar', note: 'packed' },
    { id: 'vanilla', section: 'Dough', quantity: 1, unit: 'teaspoon', name: 'vanilla extract' },
    { id: 'eggs', section: 'Dough', quantity: 2, name: 'large eggs', singular: 'large egg' },
    {
      id: 'chips',
      section: 'Dough',
      quantity: 2,
      unit: 'cup',
      name: 'chocolate chips',
      note: 'any kind: semi-sweet, milk, dark or white',
    },
    {
      id: 'nuts',
      section: 'Dough',
      quantity: 1,
      unit: 'cup',
      name: 'chopped nuts',
      note: 'walnuts or pecans',
      buy: true,
      when: WITH_NUTS,
    },
  ],
  steps: [
    {
      id: 'soften',
      section: 'Dough',
      title: 'Soften the butter',
      text: 'Set the butter out on the counter until it is softened.',
      uses: [{ ref: 'butter' }],
      tip: 'Each stick of butter is ½ cup. Set it out 30 to 60 minutes ahead. It is ready when a finger pressed into it leaves a dent easily but the butter still holds its shape.',
    },
    {
      id: 'preheat',
      section: 'Dough',
      title: 'Heat the oven',
      text: 'Preheat the oven to 375°F.',
      temperature: { degrees: 375, unit: 'F' },
      tip: 'Put a rack in the middle of the oven. It takes about 15 minutes to heat, about as long as mixing the dough.',
    },
    {
      id: 'line',
      section: 'Dough',
      title: 'Line the baking sheets',
      text: 'Line the baking sheets with parchment paper.',
      tip: 'Parchment keeps the cookies from sticking, and you can reuse the same sheet for every batch.',
    },
    {
      id: 'dry',
      section: 'Dough',
      title: 'Mix the dry ingredients',
      text: 'In a small bowl, combine the flour, baking soda and salt (and the water, at high altitude).',
      uses: [
        { ref: 'flour' },
        { ref: 'extra-flour' },
        { ref: 'baking-soda' },
        { ref: 'salt' },
      ],
      tip: 'Spoon the flour into the measuring cup and level it off with the back of a knife; scooping straight from the bag packs in too much. Stir with a whisk or fork until the soda and salt are spread through.',
    },
    {
      id: 'cream',
      section: 'Dough',
      title: 'Cream the butter, sugars & vanilla',
      text: 'In a large mixing bowl, beat the butter, granulated sugar, brown sugar and vanilla extract with a mixer on medium speed until creamy.',
      uses: [
        { ref: 'butter' },
        { ref: 'sugar' },
        { ref: 'brown-sugar' },
        { ref: 'vanilla' },
      ],
      timers: [{ label: 'Cream', seconds: 2 * 60, maxSeconds: 3 * 60, doneWhen: 'light, fluffy and paler in color' }],
      tip: 'The brown sugar is packed: press it firmly into the cup. Scrape down the sides of the bowl with a spatula once or twice so it all gets mixed.',
    },
    {
      id: 'eggs',
      section: 'Dough',
      title: 'Add the eggs, one at a time',
      text: 'Add the eggs one at a time, beating well after each addition.',
      uses: [{ ref: 'eggs' }],
      tip: 'Crack each egg into a cup first so you can fish out any bits of shell. Beat each one in on medium speed until you can no longer see streaks of yolk before adding the next.',
    },
    {
      id: 'flour-in',
      section: 'Dough',
      title: 'Beat in the flour mixture',
      text: 'Gradually beat in the flour mixture on low speed.',
      checklist: [
        { text: 'About a third of the flour mixture, then mix' },
        { text: 'Another third, then mix' },
        { text: 'The last of it, then mix just until no dry flour shows' },
      ],
      tip: 'Keep the mixer on low so the flour does not puff out of the bowl. Stop as soon as the flour disappears; mixing longer makes tougher cookies.',
    },
    {
      id: 'chips',
      section: 'Dough',
      title: 'Stir in the chips',
      text: 'Stir in the chocolate chips (and the nuts, if using).',
      uses: [{ ref: 'chips' }, { ref: 'nuts' }],
      tip: 'Use a spatula or wooden spoon, not the mixer, so the chips stay whole. Any chips work: semi-sweet, milk, dark, white or a mix. A 12-ounce bag is 2 cups.',
    },
    {
      id: 'scoop',
      section: 'Baking',
      title: 'Scoop onto the sheets',
      text: 'Drop the dough by heaping spoonfuls, about 2 tablespoons each, onto the lined baking sheets, about 2 inches apart.',
      tip: 'A cookie scoop makes them all the same size so they bake evenly. About 12 fit on a sheet. They spread as they bake, so leave room.',
    },
    {
      id: 'bake',
      section: 'Baking',
      title: 'Bake',
      text: 'Bake for 11 to 13 minutes, until golden brown.',
      temperature: { degrees: 375, unit: 'F' },
      timers: [
        {
          label: 'Bake cookies',
          seconds: 11 * 60,
          maxSeconds: 13 * 60,
          doneWhen: 'the edges are golden brown and the centers still look a little soft',
        },
      ],
      tip: 'Bake one sheet at a time on the middle rack. Take them out while the centers look slightly underdone. They finish setting on the hot sheet.',
    },
    {
      id: 'cool',
      section: 'Baking',
      title: 'Cool',
      text: 'Cool on the baking sheet for 2 minutes, then move the cookies to a wire rack to cool completely.',
      timers: [{ label: 'Cool on the sheet', seconds: 2 * 60, doneWhen: 'move them to a rack' }],
      tip: 'Lift them with a thin spatula. They are soft while hot and firm up as they cool.',
    },
    {
      id: 'repeat',
      section: 'Baking',
      title: 'Repeat with the rest of the dough',
      text: 'Scoop and bake the rest of the dough the same way, one sheet at a time.',
      tip: 'Scoop the next sheet while one bakes. Let a hot baking sheet cool for a few minutes before putting dough on it, or the cookies spread too much.',
    },
  ],
  notes: [
    'Based on the Nestlé Toll House recipe, with half the salt.',
    'Pan cookie: spread the dough in a greased 15 × 10-inch jelly-roll pan and bake at 350°F for 20 to 25 minutes, until golden brown (17 to 19 minutes at high altitude). Cool on a wire rack and cut into about 4 dozen bars.',
    'Store in an airtight container at room temperature for up to a week.',
  ],
  photos: [{ src: 'photos/chocolate-chip-cookies-rack.jpg', caption: 'Cooling on the rack' }],
}, {
  ingredients: {
    flour: { quantity: 2.5 },
    sugar: { quantity: 2 / 3 },
    'brown-sugar': { quantity: 2 / 3 },
  },
  add: [{ id: 'water', section: 'Dough', quantity: 2, unit: 'teaspoon', name: 'water', addTo: 'dry' }],
  steps: {
    bake: {
      text: 'Bake for 10 to 12 minutes, until golden brown.',
      timers: [
        {
          label: 'Bake cookies',
          seconds: 10 * 60,
          maxSeconds: 12 * 60,
          doneWhen: 'the edges are golden brown and the centers still look a little soft',
        },
      ],
      tip: 'Cookies bake a little faster up high, so check at 10 minutes. Bake one sheet at a time on the middle rack.',
    },
  },
});

const bakeText = (min: number, max: number) =>
  `Drop 2-tablespoon mounds of dough 2 inches apart on the lined sheets. Bake one sheet at a time for ${min} to ${max} minutes.`;
const bakeTimer = (min: number, max: number) => ({
  label: 'Bake cookies',
  seconds: min * 60,
  maxSeconds: max * 60,
  doneWhen: 'the edges are golden and the centers still look a little soft',
});

/** The same recipe in five steps, for an experienced cook. */
export const chocolateChipCookies: Recipe = {
  ...guided,
  quickSteps: [
    {
      id: 'quick-ready',
      section: 'Dough',
      title: 'Get ready',
      text: 'Soften the butter. Heat the oven to 375°F with a rack in the middle, and line 2 baking sheets with parchment.',
      temperature: { degrees: 375, unit: 'F' },
    },
    {
      id: 'quick-wet',
      section: 'Dough',
      title: 'Cream the wet ingredients',
      text: 'In a large bowl, cream the butter, both sugars and vanilla until fluffy, then beat in the eggs one at a time.',
      uses: [
        { ref: 'butter' },
        { ref: 'sugar' },
        { ref: 'sugar-high' },
        { ref: 'brown-sugar' },
        { ref: 'brown-sugar-high' },
        { ref: 'vanilla' },
        { ref: 'eggs' },
      ],
      timers: [{ label: 'Cream', seconds: 2 * 60, maxSeconds: 3 * 60, doneWhen: 'light, fluffy and paler in color' }],
    },
    {
      id: 'quick-dry',
      section: 'Dough',
      title: 'Add the dry ingredients & chips',
      text: 'Whisk the flour, baking soda and salt (and the water, at high altitude), then mix them into the butter mixture on low just until combined. Stir in the chips (and nuts) by hand.',
      uses: [
        { ref: 'flour' },
        { ref: 'flour-high' },
        { ref: 'extra-flour' },
        { ref: 'baking-soda' },
        { ref: 'salt' },
        { ref: 'water' },
        { ref: 'chips' },
        { ref: 'nuts' },
      ],
    },
    {
      id: 'quick-bake',
      section: 'Baking',
      title: 'Scoop and bake',
      text: bakeText(11, 13),
      temperature: { degrees: 375, unit: 'F' },
      timers: [bakeTimer(11, 13)],
      when: NORMAL_ALTITUDE,
    },
    {
      id: 'quick-bake-high',
      section: 'Baking',
      title: 'Scoop and bake',
      text: bakeText(10, 12),
      temperature: { degrees: 375, unit: 'F' },
      timers: [bakeTimer(10, 12)],
      when: HIGH_ALTITUDE,
    },
    {
      id: 'quick-cool',
      section: 'Baking',
      title: 'Cool, then bake the rest',
      text: 'Cool the cookies on the sheet for 2 minutes, then move them to a rack. Bake the rest of the dough the same way, letting the sheet cool between batches.',
      timers: [{ label: 'Cool on the sheet', seconds: 2 * 60, doneWhen: 'move them to a rack' }],
    },
  ],
};
