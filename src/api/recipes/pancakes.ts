import { withHighAltitude } from '../altitude';
import type { Recipe, Timer, When } from '../types';

const REGULAR: When = { choice: 'style', option: 'regular' };
const BUTTERMILK: When = { choice: 'style', option: 'buttermilk' };

const FIRST_SIDE: Timer = {
  label: 'First side',
  seconds: 2 * 60,
  doneWhen: 'the tops are bubbly and the edges look slightly dry',
};
const SECOND_SIDE: Timer = {
  label: 'Second side',
  seconds: 2 * 60,
  doneWhen: 'golden brown underneath',
};

export const pancakes: Recipe = withHighAltitude({
  slug: 'pancakes',
  title: 'Pancakes',
  source: 'Better Homes and Gardens New Cook Book',
  category: 'Breakfast',
  tags: ['pancakes', 'buttermilk pancakes', 'griddle', 'brunch'],
  yield: { amount: 8, maxAmount: 10, unit: 'pancakes (4-inch)' },
  prepMinutes: 10,
  cookMinutes: 15,
  sections: ['Batter', 'Pancakes'],
  choices: [
    {
      id: 'style',
      label: 'Style',
      options: [
        { id: 'regular', label: 'Regular' },
        { id: 'buttermilk', label: 'Buttermilk' },
      ],
    },
  ],
  equipment: [
    'Griddle or large, heavy skillet',
    '2 medium mixing bowls',
    'Whisk',
    'Rubber spatula or wooden spoon',
    'Measuring cups and spoons',
    'Pancake turner (a wide, thin spatula)',
  ],
  ingredients: [
    { id: 'flour', section: 'Batter', quantity: 1, unit: 'cup', name: 'all-purpose flour' },
    { id: 'sugar', section: 'Batter', quantity: 1, unit: 'tablespoon', name: 'granulated sugar' },
    { id: 'baking-powder', section: 'Batter', quantity: 2, unit: 'teaspoon', name: 'baking powder', when: REGULAR },
    { id: 'baking-powder-buttermilk', section: 'Batter', quantity: 1, unit: 'teaspoon', name: 'baking powder', when: BUTTERMILK },
    { id: 'baking-soda', section: 'Batter', quantity: 0.25, unit: 'teaspoon', name: 'baking soda', when: BUTTERMILK },
    { id: 'salt', section: 'Batter', quantity: 0.25, unit: 'teaspoon', name: 'salt' },
    { id: 'egg', section: 'Batter', quantity: 1, name: 'large eggs', singular: 'large egg' },
    { id: 'milk', section: 'Batter', quantity: 1, unit: 'cup', name: 'milk', when: REGULAR },
    { id: 'buttermilk', section: 'Batter', quantity: 1, unit: 'cup', name: 'buttermilk', buy: true, when: BUTTERMILK },
    { id: 'oil', section: 'Batter', quantity: 2, unit: 'tablespoon', name: 'cooking oil', note: 'vegetable or canola' },
    { id: 'pan-grease', section: 'Pancakes', name: 'a little butter or cooking oil', note: 'for the pan' },
  ],
  steps: [
    {
      id: 'dry',
      section: 'Batter',
      title: 'Mix the dry ingredients',
      text: 'In a medium bowl, whisk the flour, sugar, baking powder (and baking soda, for buttermilk pancakes) and salt together, then make a well in the center.',
      uses: [
        { ref: 'flour' },
        { ref: 'sugar' },
        { ref: 'baking-powder' },
        { ref: 'baking-powder-buttermilk' },
        { ref: 'baking-soda' },
        { ref: 'salt' },
      ],
      tip: 'Spoon the flour into the measuring cup and level it off with the back of a knife. Scooping straight from the bag packs in too much.',
    },
    {
      id: 'wet',
      section: 'Batter',
      title: 'Mix the wet ingredients',
      text: 'In a second medium bowl, whisk the egg until the yolk and white are blended, then whisk in the milk (or buttermilk) and oil.',
      uses: [{ ref: 'egg' }, { ref: 'milk' }, { ref: 'buttermilk' }, { ref: 'oil' }],
      tip: 'Crack the egg into the bowl first and fish out any bits of shell before you whisk. Any milk works, from skim to whole.',
    },
    {
      id: 'heat',
      section: 'Batter',
      title: 'Heat the pan',
      text: 'Set a griddle or heavy skillet over medium heat and let it get hot while you finish the batter.',
      tip: 'Set an electric griddle to 350°F. The pan is ready when a few drops of water flicked onto it sizzle and dance.',
    },
    {
      id: 'combine',
      section: 'Batter',
      title: 'Stir the wet into the dry',
      text: 'Pour all of the wet mixture into the well in the flour. Stir with a spatula only until you see no more dry flour.',
      tip: 'Stop while the batter is still lumpy. The lumps cook out, and stirring until it is smooth makes tough pancakes. If it is too thick to pour, stir in more milk (or buttermilk), a tablespoon at a time.',
    },
    {
      id: 'grease',
      section: 'Pancakes',
      title: 'Grease the pan',
      text: 'Spread a thin film of butter or oil over the hot pan.',
      uses: [{ ref: 'pan-grease' }],
      tip: 'You want a light shine, not a puddle. A folded paper towel held with tongs spreads oil evenly. Butter tastes richer but browns faster, so turn the heat down a little if it starts to darken.',
    },
    {
      id: 'pour',
      section: 'Pancakes',
      title: 'Pour the batter',
      text: 'Pour about ¼ cup of batter onto the hot pan for each pancake, leaving a couple of inches between them so they have room to spread.',
      tip: 'For dollar-size pancakes, about 2 inches across, pour 1 tablespoon of batter each. You get about 4 times as many, and they can cook a little faster.',
    },
    {
      id: 'first-side',
      section: 'Pancakes',
      title: 'Cook the first side',
      text: 'Cook without moving them for about 2 minutes, until the tops are bubbly and the edges look slightly dry.',
      timers: [FIRST_SIDE],
      tip: 'Go by the bubbles more than the clock. When they cover the top and a few have popped and left little holes, it is time to flip.',
    },
    {
      id: 'second-side',
      section: 'Pancakes',
      title: 'Flip and cook the other side',
      text: 'Slide the turner all the way under each pancake and flip it. Cook about 2 minutes more, until golden brown underneath.',
      timers: [SECOND_SIDE],
      tip: 'Flip each one only once, and do not press down on it; that squeezes out the air. Lift an edge to check the color.',
    },
    {
      id: 'repeat',
      section: 'Pancakes',
      title: 'Repeat and serve warm',
      text: 'Cook the rest of the batter the same way, greasing the pan again when it looks dry. Serve the pancakes warm.',
      tip: 'To serve everyone at once, keep finished pancakes warm on a baking sheet in a 200°F oven. If they get dark before the middles are cooked, turn the heat down a little.',
    },
  ],
  quickSteps: [
    {
      id: 'quick-dry',
      section: 'Batter',
      title: 'Mix the dry',
      text: 'Whisk the flour, sugar, baking powder (and baking soda, for buttermilk) and salt in a medium bowl. Make a well in the center.',
      uses: [
        { ref: 'flour' },
        { ref: 'sugar' },
        { ref: 'baking-powder' },
        { ref: 'baking-powder-buttermilk' },
        { ref: 'baking-soda' },
        { ref: 'salt' },
      ],
    },
    {
      id: 'quick-wet',
      section: 'Batter',
      title: 'Add the wet',
      text: 'Heat a griddle or heavy skillet over medium. Beat the egg with the milk (or buttermilk) and oil, pour it all into the well, and stir until just moistened and still lumpy.',
      uses: [{ ref: 'egg' }, { ref: 'milk' }, { ref: 'buttermilk' }, { ref: 'oil' }],
    },
    {
      id: 'quick-first-side',
      section: 'Pancakes',
      title: 'Pour and cook',
      text: 'Lightly grease the hot pan. Pour ¼ cup of batter per pancake, spaced apart, and cook until the tops are bubbly and the edges look slightly dry, about 2 minutes.',
      uses: [{ ref: 'pan-grease' }],
      timers: [FIRST_SIDE],
    },
    {
      id: 'quick-second-side',
      section: 'Pancakes',
      title: 'Flip and finish',
      text: 'Flip and cook until golden brown underneath, about 2 minutes more. Repeat with the rest, greasing the pan as needed, and serve warm.',
      timers: [SECOND_SIDE],
    },
  ],
  notes: [
    'Leftovers: cool completely, then refrigerate for up to 3 days or freeze for up to 2 months. Reheat in the toaster.',
  ],
}, {
  add: [{ id: 'water', section: 'Batter', quantity: 2, unit: 'tablespoon', name: 'water', addTo: ['wet', 'quick-wet'] }],
  steps: {
    wet: {
      text: 'In a second medium bowl, whisk the egg until the yolk and white are blended, then whisk in the milk (or buttermilk), oil and water.',
    },
    'quick-wet': {
      text: 'Heat a griddle or heavy skillet over medium. Beat the egg with the milk (or buttermilk), oil and water, pour it all into the well, and stir until just moistened and still lumpy.',
    },
    repeat: {
      tip: 'If the pancakes puff up and then fall flat, use a little less baking powder next time. To serve everyone at once, keep finished pancakes warm on a baking sheet in a 200°F oven. If they get dark before the middles are cooked, turn the heat down a little.',
    },
  },
});
