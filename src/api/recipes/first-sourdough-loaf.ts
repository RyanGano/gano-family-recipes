import { withHighAltitude } from '../altitude';
import type { Recipe, Timer } from '../types';

const STARTER_RISE: Timer = { label: 'Starter rise', seconds: 4 * 60 * 60, maxSeconds: 8 * 60 * 60, doneWhen: 'about doubled, domed and bubbly' };
const REST: Timer = { label: 'Rest', seconds: 30 * 60, doneWhen: 'rested 30 minutes' };
const FOLDS: Timer = { label: 'Until the next fold', seconds: 30 * 60, doneWhen: 'time for the next round of folds' };
const BULK_DONE = 'about half again to three-quarters bigger, domed on top, bubbly at the sides, and it jiggles when you shake the bowl';
const BULK: Timer = { label: 'Bulk rise', seconds: 2 * 60 * 60, maxSeconds: 6 * 60 * 60, checkEverySeconds: 30 * 60, doneWhen: BULK_DONE };
const BULK_HIGH: Timer = { ...BULK, seconds: 90 * 60, maxSeconds: 4.5 * 60 * 60 };
const BENCH: Timer = { label: 'Rest', seconds: 15 * 60, maxSeconds: 20 * 60, doneWhen: 'relaxed; reshape it if it spread out flat' };
const COLD_PROOF: Timer = { label: 'Cold proof', seconds: 8 * 60 * 60, maxSeconds: 16 * 60 * 60, doneWhen: 'any time in this window: bake when it suits you' };
const PREHEAT: Timer = { label: 'Preheat', seconds: 30 * 60, maxSeconds: 45 * 60, doneWhen: 'the oven and the pot have heated at least 30 minutes' };
const LID_ON: Timer = { label: 'Lid on', seconds: 20 * 60, doneWhen: 'time to take the lid off' };
const LID_OFF: Timer = {
  label: 'Lid off',
  seconds: 20 * 60,
  maxSeconds: 25 * 60,
  doneWhen: 'deep golden brown all over, and 205–210°F inside or hollow-sounding when you tap the bottom',
};
const COOL: Timer = { label: 'Cool', seconds: 2 * 60 * 60, doneWhen: 'cool to the touch' };
const HOT_POT = 'Everything is extremely hot: pot, lid and handles. Use dry oven mitts (wet ones let the heat through) and keep children and pets away.';

export const firstSourdoughLoaf: Recipe = withHighAltitude(
  {
    slug: 'first-sourdough-loaf',
    title: 'First Sourdough Loaf',
    story: 'A simple crusty round for your first bake with the starter you grew. It is mixed one day, rests in the fridge overnight, and bakes the next.',
    category: 'Breads',
    tags: ['sourdough', 'bread', 'loaf', 'dutch oven'],
    yield: { amount: 1, unit: 'loaf' },
    prepMinutes: 40,
    cookMinutes: 45,
    waitTime: { minutes: 16 * 60, label: 'rising and chilling' },
    stamps: ['Needs an active starter', 'Takes 2 days', 'Needs a Dutch oven'],
    sections: ['Loaf'],
    ingredients: [
      { id: 'starter', section: 'Loaf', quantity: 100, unit: 'g', name: 'active sourdough starter', note: 'doubled and bubbly', substitute: false },
      { id: 'water', section: 'Loaf', quantity: 350, unit: 'g', name: 'room-temperature water' },
      { id: 'flour', section: 'Loaf', quantity: 500, unit: 'g', name: 'bread flour', buy: 'Unbleached bread flour (one 5 lb bag covers the starter and the loaf)' },
      { id: 'salt', section: 'Loaf', quantity: 10, unit: 'g', name: 'fine sea salt or table salt', note: 'about 1¾ teaspoons' },
      { id: 'dusting', section: 'Loaf', name: 'extra flour, for dusting' },
    ],
    equipment: [
      'Digital kitchen scale that weighs in grams',
      'Large mixing bowl',
      'Dough scraper (handy, not a must)',
      'Proofing basket (banneton), or a bowl lined with a clean kitchen towel',
      'Dutch oven with a lid (5 to 6 quart), safe in a 450°F oven',
      'Parchment paper',
      'Razor blade, bread lame or very sharp knife',
      'Dry oven mitts',
      'Cooling rack',
      'Plastic wrap or a shower cap, to cover',
    ],
    steps: [
      {
        id: 'feed-starter',
        section: 'Loaf',
        title: 'Feed your starter first',
        text: 'Feed your starter 4 to 8 hours before you mix, and use it when it has about doubled and is full of bubbles.',
        warning: 'Extra starter goes in the trash or compost, never down the sink. Wipe the starter or dough off bowls and spoons with a paper towel before you wash them, or it can clog the pipes.',
        timers: [STARTER_RISE],
        tip: 'The starter recipe makes only 75 g, and the loaf needs 100 g. For this feeding, keep 50 g of starter and feed it 50 g water and 50 g flour. That makes 150 g: enough for the loaf, with some left to keep going.',
      },
      {
        id: 'mix-starter',
        section: 'Loaf',
        title: 'Stir the starter into the water',
        text: 'Set a large bowl on the scale, tare it, and add the water. Add the starter and stir until it is mostly broken up in the water.',
        uses: [{ ref: 'water' }, { ref: 'starter' }],
      },
      {
        id: 'add-flour',
        section: 'Loaf',
        title: 'Mix in the flour',
        text: 'Add the flour and mix with a spoon or your hand until no dry flour is left. It will look rough and shaggy.',
        uses: [{ ref: 'flour' }],
      },
      {
        id: 'rest',
        section: 'Loaf',
        title: 'Cover and rest',
        text: 'Cover the bowl with a plate, plastic wrap or a towel and let it rest.',
        timers: [REST],
        tip: 'The rest lets the flour soak up the water, so the dough is easier to work.',
      },
      {
        id: 'salt',
        section: 'Loaf',
        title: 'Work in the salt',
        text: 'Sprinkle the salt over the dough. Wet your hand, then pinch and squeeze the dough all over to work the salt in, and fold it over itself a few times until you cannot feel any grains. Cover the bowl and wait before the first fold.',
        uses: [{ ref: 'salt' }],
        timers: [{ ...FOLDS, label: 'Until the first fold', doneWhen: 'time for the first round of folds' }],
      },
      {
        id: 'folds',
        section: 'Loaf',
        title: 'Four rounds of stretch and folds',
        text: 'Do one round of stretch and folds every 30 minutes, four rounds in all: wet one hand, grab an edge of the dough, stretch it up gently until it resists, and fold it over the middle. Turn the bowl a quarter turn and repeat until all four sides are folded. Cover the bowl between rounds. You can tap each round off as you finish it.',
        checklist: [{ text: 'Round 1' }, { text: 'Round 2' }, { text: 'Round 3' }, { text: 'Round 4, then leave it covered' }],
        timers: [FOLDS],
        tip: 'Start the timer after each round. Wet hands keep the dough from sticking. If it starts to tear, stretch it less far.',
      },
      {
        id: 'bulk',
        section: 'Loaf',
        title: 'Let it rise',
        text: 'Leave the covered bowl at room temperature until the dough has grown by about half to three-quarters, has a slightly domed top and bubbles along the sides, and wobbles like jelly when you shake the bowl.',
        timers: [BULK],
        tip: 'This is the bulk rise, and the clock is only a guide. Mark the dough level on the bowl with a strip of tape to see how much it grows. A warm kitchen speeds it up, a cool one slows it down, and dough that rises too little bakes up dense.',
      },
      {
        id: 'shape',
        section: 'Loaf',
        title: 'Shape it into a round',
        text: 'Lightly flour the counter and tip the dough out. Fold the edges into the middle all the way around to make a rough round, then flip it so the smooth side is up. Cup your hands around it and pull it toward you across the counter a few times to tighten the top into a smooth skin, without tearing it.',
        uses: [{ ref: 'dusting', label: 'a little flour for the counter' }],
        tip: 'Pulling it across the counter builds surface tension, so the loaf holds its shape instead of spreading.',
      },
      {
        id: 'bench-rest',
        section: 'Loaf',
        title: 'Rest, then shape again',
        text: 'Leave it on the counter to relax. If it has spread out flat, shape it again the same way.',
        timers: [BENCH],
      },
      {
        id: 'basket',
        section: 'Loaf',
        title: 'Into the basket',
        text: 'Flour a proofing basket well, or line a bowl with a clean kitchen towel and flour the towel heavily. Set the dough in upside down: smooth side down, seam side up.',
        uses: [{ ref: 'dusting', label: 'plenty of flour for the basket' }],
        tip: 'Be generous with the flour, or the dough sticks to the towel. Rice flour sticks least, if you have it.',
      },
      {
        id: 'cold-proof',
        section: 'Loaf',
        title: 'Cover and chill overnight',
        text: 'Cover the basket with plastic wrap or a shower cap and put it in the fridge overnight.',
        timers: [COLD_PROOF],
        tip: 'This is the cold proof. The cold slows the rise, builds flavor, and firms the dough so it is easier to score. Bake it any time in the window.',
      },
      {
        id: 'preheat',
        section: 'Loaf',
        title: 'Heat the oven with the pot inside',
        text: 'Put the Dutch oven, with its lid on, on a middle rack. Heat the oven to 450°F and let the pot heat 30 to 45 minutes. Leave the dough in the fridge until then.',
        temperature: { degrees: 450, unit: 'F' },
        timers: [PREHEAT],
        tip: 'The heavy pot needs the full time to get hot. A hot pot and lid trap steam, which gives a crisp crust and a tall loaf (that quick rise is oven spring).',
      },
      {
        id: 'score',
        section: 'Loaf',
        title: 'Turn it out and score it',
        text: 'Cut a sheet of parchment a little bigger than the loaf. Take the dough from the fridge, lay the parchment over the basket, and flip both over so the dough lands on the parchment. Lift off the basket. Score one quick slash across the top, about ¼ to ½ inch deep.',
        tip: 'Cut in one smooth, confident stroke with a razor blade, lame or very sharp knife. Going slowly drags the dough.',
      },
      {
        id: 'bake-covered',
        section: 'Loaf',
        title: 'Bake with the lid on',
        text: 'With oven mitts, take the hot pot out and set it on the stovetop. Take off the lid, lower the dough in by the parchment, put the lid back on, and bake.',
        temperature: { degrees: 450, unit: 'F' },
        timers: [LID_ON],
        tip: HOT_POT,
      },
      {
        id: 'bake-uncovered',
        section: 'Loaf',
        title: 'Bake with the lid off',
        text: 'Take off the lid and bake until the crust is a deep golden brown.',
        temperature: { degrees: 450, unit: 'F' },
        timers: [LID_OFF],
        tip: 'An instant-read thermometer pushed into the bottom of the loaf should read 205–210°F. If the top darkens too fast, turn the oven down 25°F.',
      },
      {
        id: 'cool',
        section: 'Loaf',
        title: 'Cool before cutting',
        text: 'Lift the loaf out by the parchment onto a cooling rack. Let it cool at least 2 hours before you cut it.',
        timers: [COOL],
        tip: 'The inside keeps cooking as it cools. Cut it early and it will be gummy.',
      },
    ],
    quickSteps: [
      {
        id: 'quick-starter',
        section: 'Loaf',
        title: 'Get the starter ready',
        text: 'Feed the starter 4 to 8 hours ahead (50 g each of starter, water and flour makes enough) and use it when it has about doubled and is bubbly.',
        warning: 'Extra starter goes in the trash or compost, never down the sink. Wipe the starter or dough off bowls and spoons with a paper towel before you wash them, or it can clog the pipes.',
        timers: [STARTER_RISE],
      },
      {
        id: 'quick-mix',
        section: 'Loaf',
        title: 'Mix and rest',
        text: 'Stir the starter into the water, then mix in the flour until no dry flour is left. Cover and rest.',
        uses: [{ ref: 'water' }, { ref: 'starter' }, { ref: 'flour' }],
        timers: [REST],
      },
      {
        id: 'quick-folds',
        section: 'Loaf',
        title: 'Salt and folds',
        text: 'Squeeze in the salt with wet hands until you cannot feel it. Starting 30 minutes later, do 4 rounds of stretch and folds 30 minutes apart, covering the bowl between rounds.',
        uses: [{ ref: 'salt' }],
        timers: [FOLDS],
      },
      {
        id: 'quick-bulk',
        section: 'Loaf',
        title: 'Bulk rise',
        text: 'Leave it covered at room temperature until about half again to three-quarters bigger, domed, bubbly at the sides and jiggly.',
        timers: [BULK],
      },
      {
        id: 'quick-shape',
        section: 'Loaf',
        title: 'Shape',
        text: 'Tip it onto a lightly floured counter, shape a tight round, and rest it 15 to 20 minutes. Reshape if it spread out flat.',
        uses: [{ ref: 'dusting' }],
        timers: [BENCH],
      },
      {
        id: 'quick-proof',
        section: 'Loaf',
        title: 'Cold proof',
        text: 'Set it seam side up in a well-floured basket or towel-lined bowl, cover, and refrigerate overnight.',
        timers: [COLD_PROOF],
      },
      {
        id: 'quick-preheat',
        section: 'Loaf',
        title: 'Preheat and score',
        text: 'Heat the oven to 450°F with the lidded Dutch oven inside for 30 to 45 minutes. Then turn the cold dough onto parchment and score one slash ¼ to ½ inch deep.',
        temperature: { degrees: 450, unit: 'F' },
        timers: [PREHEAT],
      },
      {
        id: 'quick-bake-covered',
        section: 'Loaf',
        title: 'Bake covered',
        text: 'Lower the dough into the hot pot by the parchment, put the lid on, and bake. Use dry oven mitts: the pot, lid and handles are extremely hot.',
        temperature: { degrees: 450, unit: 'F' },
        timers: [LID_ON],
      },
      {
        id: 'quick-bake-uncovered',
        section: 'Loaf',
        title: 'Bake uncovered, then cool',
        text: 'Take off the lid and bake to a deep golden brown, 205–210°F inside. Cool on a rack at least 2 hours before cutting.',
        temperature: { degrees: 450, unit: 'F' },
        timers: [LID_OFF],
      },
    ],
    notes: [
      'Did not rise much? The starter may not be strong enough yet, the bulk rise may have been too short, or the kitchen too cold.',
      'Gummy inside? It was cut before it cooled, needed a little longer in the oven, or the rise was off.',
      'Too sticky to hold its shape? It may have risen too long or too warm. Use wet hands for the folds and watch the bulk rise closely.',
      'Crust too dark? Your oven may run hot. Next time, lower it 25°F or shorten the lid-off bake.',
      'Wrap the cooled loaf in a towel or paper bag and eat it within 2 to 3 days, or slice and freeze it.',
    ],
    goesWith: [{ slug: 'sourdough-starter', note: 'Grow this starter first. It takes one to two weeks.' }],
  },
  {
    ingredients: {
      water: { quantity: 370 },
    },
    steps: {
      'mix-starter': {
        tip: 'Flour dries out more in thin, dry air, so this uses a little more water. These high-altitude changes are a starting point. If the dough feels too wet to shape, use less next time.',
      },
      bulk: {
        timers: [BULK_HIGH],
        tip: 'Dough rises faster up high, so start checking early. Mark the dough level on the bowl with a strip of tape to see how much it grows, and stop the rise as soon as it looks ready: over-risen dough spreads flat.',
      },
      preheat: {
        text: 'Put the Dutch oven, with its lid on, on a middle rack. Heat the oven to 475°F and let the pot heat 30 to 45 minutes. Leave the dough in the fridge until then.',
        temperature: { degrees: 475, unit: 'F' },
      },
      'bake-covered': {
        temperature: { degrees: 475, unit: 'F' },
        tip: `${HOT_POT} The hotter lid-on bake sets the loaf before it over-expands up high; the lid-off bake goes back to 450°F.`,
      },
      'bake-uncovered': {
        text: 'Take off the lid, turn the oven down to 450°F, and bake until the crust is a deep golden brown.',
      },
      'quick-bulk': { timers: [BULK_HIGH] },
      'quick-preheat': {
        text: 'Heat the oven to 475°F with the lidded Dutch oven inside for 30 to 45 minutes. Then turn the cold dough onto parchment and score one slash ¼ to ½ inch deep.',
        temperature: { degrees: 475, unit: 'F' },
      },
      'quick-bake-covered': { temperature: { degrees: 475, unit: 'F' } },
      'quick-bake-uncovered': {
        text: 'Take off the lid, turn the oven down to 450°F, and bake to a deep golden brown, 205–210°F inside. Cool on a rack at least 2 hours before cutting.',
      },
    },
  },
);
