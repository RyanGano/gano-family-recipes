import type { Recipe, When } from '../types';

const FUDGE: When = { choice: 'make', option: 'fudge' };
const SYRUP: When = { choice: 'make', option: 'syrup' };

export const chocolateFudge: Recipe = {
  slug: 'chocolate-fudge',
  title: 'Chocolate Fudge or Syrup',
  from: 'Norma Lemon',
  story: 'One card, two treats: cook it to a ball for fudge, or take it off sooner for chocolate syrup. The syrup is great on ice cream.',
  category: 'Desserts',
  tags: ['fudge', 'chocolate', 'candy', 'syrup', 'ice cream', 'stovetop'],
  yield: { amount: 1, unit: 'batch' },
  prepMinutes: 5,
  cookMinutes: 25,
  sections: ['Fudge or Syrup'],
  choices: [
    {
      id: 'make',
      label: 'Make',
      options: [
        { id: 'fudge', label: 'Fudge', emoji: '🍫' },
        { id: 'syrup', label: 'Syrup', emoji: '🍨' },
      ],
    },
  ],
  equipment: [
    '3-quart saucepan',
    'Wooden spoon or heatproof spatula',
    'Measuring cups and spoons',
    'Glass of cold water (for the ball test)',
    '8 × 8 inch pan (for fudge)',
    'Clean jar with a lid (for syrup)',
  ],
  ingredients: [
    { id: 'sugar', section: 'Fudge or Syrup', quantity: 3, unit: 'cup', name: 'sugar' },
    { id: 'cocoa', section: 'Fudge or Syrup', quantity: 3, unit: 'tablespoon', name: 'unsweetened cocoa powder' },
    { id: 'salt', section: 'Fudge or Syrup', quantity: 1, unit: 'dash', name: 'salt' },
    { id: 'milk', section: 'Fudge or Syrup', quantity: 1, unit: 'cup', name: 'whole milk' },
    { id: 'butter', section: 'Fudge or Syrup', quantity: 0.25, unit: 'cup', name: 'butter' },
    {
      id: 'corn-syrup',
      section: 'Fudge or Syrup',
      quantity: 3,
      unit: 'tablespoon',
      name: 'light corn syrup (Karo)',
      buy: true,
    },
    { id: 'vanilla', section: 'Fudge or Syrup', quantity: 0.5, unit: 'teaspoon', name: 'vanilla' },
    { id: 'pan-butter', section: 'Fudge or Syrup', name: 'butter', note: 'for the pan', substitute: false, when: FUDGE },
  ],
  steps: [
    {
      id: 'butter-pan',
      section: 'Fudge or Syrup',
      title: 'Butter the pan',
      text: 'Rub a thin coat of butter over the bottom and sides of an 8 × 8 inch pan.',
      uses: [{ ref: 'pan-butter' }],
      tip: 'Do this first: once the fudge is ready it has to go into the pan right away. Making a double batch? Use a 9 × 13 pan.',
      when: FUDGE,
    },
    {
      id: 'mix',
      section: 'Fudge or Syrup',
      title: 'Mix everything but the vanilla',
      text: 'Put everything except the vanilla into a medium saucepan and stir it together.',
      checklist: [
        { use: { ref: 'sugar' } },
        { use: { ref: 'cocoa' } },
        { use: { ref: 'salt' } },
        { use: { ref: 'milk' } },
        { use: { ref: 'butter' } },
        { use: { ref: 'corn-syrup' } },
      ],
      tip: 'You can tap each one as you add it. Stir the sugar and cocoa together before the milk goes in so the cocoa doesn\'t clump. Use a pan of about 3 quarts (4 to 5 quarts for a double batch): it foams up as it boils. Set the vanilla aside for later.',
    },
    {
      id: 'boil',
      section: 'Fudge or Syrup',
      title: 'Heat to a boil',
      text: 'Heat on medium, stirring, until the sugar dissolves and the mixture comes to a boil.',
      timers: [
        {
          label: 'Come to a boil',
          seconds: 480,
          maxSeconds: 720,
          doneWhen: 'bubbles across the whole pan, not just the edges',
        },
      ],
      tip: 'Medium is the middle setting on the knob. Stir until a spoonful no longer looks gritty. Once it boils, stir only now and then, scraping the bottom so it doesn\'t scorch.',
    },
    {
      id: 'soft-ball',
      section: 'Fudge or Syrup',
      title: 'Cook to a soft/firm ball',
      text: 'Keep it boiling on medium until it reaches the soft/firm ball stage. Test by dripping a little into a glass of cold water: it\'s ready when it forms a ball that holds its shape but squishes when you press it.',
      timers: [
        {
          label: 'Boil to soft/firm ball',
          seconds: 600,
          maxSeconds: 1200,
          doneWhen: 'a drop in cold water forms a ball that holds its shape but squishes',
        },
      ],
      tip: 'Start testing after about 10 minutes, then every minute or two, with fresh cold water each time. If the drop spreads out in the water, keep boiling. With a candy thermometer, aim for about 238–242°F. Boiling sugar burns badly: keep fingers out of the pan.',
      when: FUDGE,
    },
    {
      id: 'syrup-boil',
      section: 'Fudge or Syrup',
      title: 'Boil gently 2–3 minutes',
      text: 'Let it boil gently for 2 to 3 minutes, stirring now and then, until it thickens a little.',
      timers: [
        {
          label: 'Boil for syrup',
          seconds: 120,
          maxSeconds: 180,
          doneWhen: 'slightly thickened and coats the spoon',
        },
      ],
      tip: 'Start with about 2 minutes. It looks thin while hot but thickens a lot as it cools. Boil it too long and it turns to fudge in the jar. Boiling sugar burns badly: keep fingers out of the pan.',
      when: SYRUP,
    },
    {
      id: 'vanilla',
      section: 'Fudge or Syrup',
      title: 'Off the heat, stir in vanilla',
      text: 'Take the pan off the burner and stir in the vanilla.',
      uses: [{ ref: 'vanilla' }],
      tip: 'It may sputter when the vanilla goes in. Stand back a little.',
    },
    {
      id: 'whip',
      section: 'Fudge or Syrup',
      title: 'Whip until it loses its gloss',
      text: 'Whip the fudge hard until it loses its gloss and starts to thicken. As soon as it does, move straight on to the pan.',
      tip: 'Beat with a wooden spoon, or a hand mixer if you have one. At first it is shiny like syrup; keep going until the shine turns dull and it starts to feel thick. This can take a while, but when it happens it happens fast, so have the buttered pan right next to you.',
      when: FUDGE,
    },
    {
      id: 'pour',
      section: 'Fudge or Syrup',
      title: 'Into the pan, quickly',
      text: 'Quickly scrape the fudge into the buttered pan, spread it out, and let it set at room temperature. Cut into squares once it\'s firm.',
      timers: [
        {
          label: 'Let the fudge set',
          seconds: 3600,
          maxSeconds: 7200,
          doneWhen: 'firm to the touch in the middle',
        },
      ],
      tip: 'Work fast: it sets within a minute or two. Don\'t worry about scraping the saucepan clean. Cut 6 rows each way for about 36 pieces. Keep in a covered container at room temperature for about a week.',
      when: FUDGE,
    },
    {
      id: 'serve-syrup',
      section: 'Fudge or Syrup',
      title: 'Serve or store',
      text: 'Pour it warm over ice cream, or let it cool and pour it into a clean jar.',
      tip: 'Keep the jar in the fridge for up to 2 weeks. It gets thick when cold: warm it in the microwave for 15 to 20 seconds, or set the jar in hot water, before pouring.',
      when: SYRUP,
    },
  ],
  notes: [
    'One batch makes an 8 × 8 pan of fudge (about 36 pieces) or about 2½ cups of syrup.',
    'The syrup is great on ice cream.',
  ],
};
