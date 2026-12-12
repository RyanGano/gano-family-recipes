import { withHighAltitude } from '../altitude';
import type { Recipe } from '../types';

const S = 'Cookies';

export const noBakeCookies: Recipe = withHighAltitude(
  {
    slug: 'no-bake-cookies',
    title: 'No-bake Cookies',
    from: 'DeIla Bosse',
    category: 'Cookies',
    tags: ['cookies', 'no-bake', 'chocolate', 'peanut butter', 'oatmeal', 'stovetop', 'drop cookies'],
    yield: { amount: 36, unit: 'cookies' },
    prepMinutes: 10,
    cookMinutes: 10,
    sections: [S],
    equipment: [
      '3-quart saucepan',
      'Wooden spoon or heatproof spatula',
      'Measuring cups and spoons',
      'Waxed paper',
      '2 regular spoons (for dropping)',
    ],
    ingredients: [
      { id: 'sugar', section: S, quantity: 2, unit: 'cup', name: 'sugar' },
      { id: 'milk', section: S, quantity: 0.5, unit: 'cup', name: 'milk', note: 'whole or 2%' },
      { id: 'butter', section: S, quantity: 0.5, unit: 'cup', name: 'butter', note: 'salted (1 stick is ½ cup), cut into pieces' },
      { id: 'cocoa', section: S, quantity: 2, unit: 'tablespoon', name: 'unsweetened baking cocoa' },
      { id: 'oats', section: S, quantity: 3, unit: 'cup', name: 'quick-cooking oats', buy: true },
      { id: 'peanut-butter', section: S, quantity: 0.5, unit: 'cup', name: 'creamy peanut butter' },
      { id: 'vanilla', section: S, quantity: 1, unit: 'teaspoon', name: 'vanilla' },
    ],
    steps: [
      {
        id: 'paper',
        section: S,
        title: 'Lay out waxed paper',
        text: 'Tear off two or three long sheets of waxed paper and lay them flat on the counter.',
        tip: 'Do this first. Once the pot comes off the stove you have about a minute before the mixture starts to stiffen, so the paper needs to be ready.',
      },
      {
        id: 'stir-ins',
        section: S,
        title: 'Set the stir-ins by the stove',
        text: 'Measure the oats, peanut butter and vanilla and set them next to the stove.',
        tip: 'They all go in right after the boil, so have them measured and the peanut butter jar open.',
      },
      {
        id: 'combine',
        section: S,
        title: 'Combine in a saucepan',
        text: 'Put the sugar, milk, butter and cocoa in a saucepan.',
        checklist: [{ use: { ref: 'sugar' } }, { use: { ref: 'milk' } }, { use: { ref: 'butter' } }, { use: { ref: 'cocoa' } }],
        tip: 'You can tap each one as you add it. A 3-quart saucepan gives it room to bubble up. Cutting the butter into pieces helps it melt evenly.',
      },
      {
        id: 'heat',
        section: S,
        title: 'Heat to a full boil',
        text: 'Cook on medium heat, stirring, until it comes to a full boil.',
        timers: [
          {
            label: 'Come to a boil',
            seconds: 5 * 60,
            maxSeconds: 8 * 60,
            doneWhen: 'bubbles across the whole pan that keep going while you stir',
          },
        ],
        tip: 'Medium is the middle setting on the knob. Stir the whole time so the bottom doesn\'t scorch. A few bubbles at the edge isn\'t it yet: wait until the whole surface is bubbling.',
      },
      {
        id: 'boil',
        section: S,
        title: 'Boil 1½ minutes',
        text: 'Let it boil for 1½ minutes, stirring, then take the pan off the heat.',
        timers: [{ label: 'Boil', seconds: 90, doneWhen: 'take the pan off the heat right away' }],
        tip: 'Start the timer as soon as it reaches a full boil. The boil time is what makes them set: too short and they stay gooey, too long and they turn dry and crumbly.',
      },
      {
        id: 'stir-in',
        section: S,
        title: 'Off the heat, stir in',
        text: 'Off the heat, stir in the oatmeal, peanut butter and vanilla until the peanut butter melts in and the oats are all coated.',
        checklist: [{ use: { ref: 'oats' } }, { use: { ref: 'peanut-butter' } }, { use: { ref: 'vanilla' } }],
        tip: 'You can tap each one as you add it. Stir quickly: it only takes about 30 seconds.',
      },
      {
        id: 'drop',
        section: S,
        title: 'Drop onto waxed paper',
        text: 'Drop the mixture by heaping spoonfuls onto the waxed paper.',
        tip: 'Use a regular spoon to scoop and a second spoon to push it off. Work quickly before it stiffens in the pan. You should get about 36 cookies.',
      },
      {
        id: 'set',
        section: S,
        title: 'Let them set',
        text: 'Leave the cookies on the waxed paper. They will set up as they cool.',
        timers: [
          {
            label: 'Let them set',
            seconds: 20 * 60,
            maxSeconds: 30 * 60,
            doneWhen: 'firm, no longer shiny, and they lift off the paper cleanly',
          },
        ],
        tip: 'Store in a covered container at room temperature for about a week, with waxed paper between layers. If they stayed gooey, boil a little longer next time; if they came out dry and crumbly, boil a little less.',
      },
    ],
    quickSteps: [
      {
        id: 'quick-boil-up',
        section: S,
        title: 'Bring to a full boil',
        text: 'Lay out waxed paper and measure the oats, peanut butter and vanilla. Combine the sugar, milk, butter and cocoa in a saucepan and heat on medium, stirring, to a full boil.',
        uses: [{ ref: 'sugar' }, { ref: 'milk' }, { ref: 'butter' }, { ref: 'cocoa' }],
        timers: [
          {
            label: 'Come to a boil',
            seconds: 5 * 60,
            maxSeconds: 8 * 60,
            doneWhen: 'bubbles across the whole pan that keep going while you stir',
          },
        ],
      },
      {
        id: 'quick-boil',
        section: S,
        title: 'Boil 1½ minutes',
        text: 'Boil 1½ minutes, stirring, then take it off the heat.',
        timers: [{ label: 'Boil', seconds: 90, doneWhen: 'take the pan off the heat right away' }],
      },
      {
        id: 'quick-drop',
        section: S,
        title: 'Stir in and drop',
        text: 'Stir in the oats, peanut butter and vanilla, drop by heaping spoonfuls onto the waxed paper, and let them set.',
        uses: [{ ref: 'oats' }, { ref: 'peanut-butter' }, { ref: 'vanilla' }],
        timers: [
          {
            label: 'Let them set',
            seconds: 20 * 60,
            maxSeconds: 30 * 60,
            doneWhen: 'firm, no longer shiny, and they lift off the paper cleanly',
          },
        ],
      },
    ],
  },
  {
    steps: {
      boil: {
        title: 'Boil 2 minutes',
        text: 'Let it boil for 2 minutes, stirring, then take the pan off the heat.',
        timers: [{ label: 'Boil', seconds: 120, doneWhen: 'take the pan off the heat right away' }],
        tip: 'Start the timer as soon as it reaches a full boil. Up high, 2 minutes is a starting point: if they stay gooey, boil 15 to 30 seconds longer next time; if they turn dry and crumbly, boil a little less.',
      },
      'quick-boil': {
        title: 'Boil 2 minutes',
        text: 'Boil 2 minutes, stirring, then take it off the heat.',
        timers: [{ label: 'Boil', seconds: 120, doneWhen: 'take the pan off the heat right away' }],
      },
    },
  },
);
