import type { Advice, Recipe, StepCheck } from '../types';

const DAY_1 = { choice: 'day', option: 'first' };
const FEED = { choice: 'day', option: 'feed' };
const SINK_DISCARD =
  'Never put starter down the sink or garbage disposal, not even a little with the water running. It is flour paste: it sticks to the pipes, hardens and clogs them. Trash or compost only.';
const SINK_WASH = 'Do not rinse starter off in the sink. Every bit you can scrape or wipe off goes in the trash first, or it can clog the pipes.';
const FLOUR = 'Unbleached bread flour (one 5 lb bag covers the starter and the loaf)';
const RISE_CHECK = {
  label: 'Rise check',
  seconds: 4 * 60 * 60,
  maxSeconds: 8 * 60 * 60,
  doneWhen: 'about twice as high as the rubber band, with bubbles all through',
};

const WARM_SPOT = 'Find it a warmer spot, 75–80°F: on top of the fridge, or in the oven with the oven off and only its light on. Tape a note to the oven so nobody turns it on.';
const WHOLE_GRAIN = 'For the next few feedings, swap about half the flour for whole wheat or rye (12 g of it, 13 g of your usual flour). It carries more wild yeast.';
const CHECK_FLOUR = 'Look at the flour bag: it should say unbleached. Bleached flour can hold a starter back.';
const CHECK_WATER = 'Use filtered water, or tap water left out overnight, and make sure it feels cool or barely warm. Hot water kills yeast.';
const THEN_FEED = 'Carry on to the next step and feed it as usual.';

const THROW_OUT: Advice = {
  tone: 'stop',
  title: 'Throw this one out',
  text: 'This is mold or bad bacteria, and scooping off the spot does not save it, because it reaches further than you can see. It happens to careful people too. You lose a few days and a little flour.',
  todo: [
    'Do not sniff it or taste it. Scrape all of it into the trash, never the sink, and tie the bag shut.',
    'Wipe the jar out with a paper towel, then wash the jar, lid and spoon in hot, soapy water and let them dry.',
    'Start again from day 1. Scrape down the sides of the jar after each feeding: smears on the glass are where mold likes to start.',
  ],
};

const LOOK: StepCheck = {
  question: 'What do you see? If there is any fuzz, pink or orange, tap that one.',
  options: [
    {
      id: 'flat',
      label: 'Flat paste, no bubbles',
      emoji: '😴',
      advice: { tone: 'fix', title: 'It is sleepy', text: 'A flat starter is usually cold or hungry. This is common after time in the fridge.', todo: [THEN_FEED, 'Leave it at room temperature and feed it once a day until it bubbles and doubles again.'] },
      byDay: [
        { from: 1, to: 3, tone: 'okay', title: 'Nothing to see yet', text: 'The yeast is still waking up. Many starters do nothing for the first two or three days.', todo: [THEN_FEED] },
        { from: 4, to: 7, tone: 'okay', title: 'The quiet stretch', text: 'This is when most people think they killed it. They have not. The early bacteria have died back, and the yeast is still building up. It can look dead for several days.', todo: [THEN_FEED, 'Keep it somewhere around 70–75°F. Do not skip a day.'] },
        { from: 8, tone: 'fix', title: 'Let’s wake it up', text: 'By now you would hope for some bubbles. It is probably not dead, just cold or short of yeast.', todo: [WARM_SPOT, CHECK_FLOUR, CHECK_WATER, WHOLE_GRAIN, THEN_FEED] },
      ],
    },
    {
      id: 'bubbles',
      label: 'Bubbles, a few or a lot',
      emoji: '🫧',
      advice: { tone: 'good', title: 'It is alive', text: 'Bubbles are gas from the yeast and bacteria eating the flour.', todo: [THEN_FEED] },
      byDay: [
        { from: 1, to: 4, tone: 'good', title: 'Something is growing', text: 'This first burst is mostly bacteria, not yeast, so it is not ready to bake with, even if it is wild. It may go quiet for a few days next. That is normal too.', todo: [THEN_FEED] },
      ],
    },
    {
      id: 'liquid',
      label: 'Liquid on top: clear, gray or brown',
      emoji: '💧',
      advice: {
        tone: 'fix',
        title: 'It is hungry',
        text: 'That liquid is hooch. It means the starter ran out of food. It looks bad, but it is not mold and it does no harm.',
        todo: ['Pour the liquid onto a paper towel in the trash, not down the sink. If there is only a little, you can stir it in.', THEN_FEED, 'If it is back every day, feed it twice a day (morning and evening) or move it somewhere a little cooler.'],
      },
    },
    {
      id: 'crust',
      label: 'Dry skin or crust on top',
      emoji: '🏜️',
      advice: {
        tone: 'fix',
        title: 'It dried out',
        text: 'Air got to the top. As long as the crust is the color of flour or tan, with no fuzz, the starter underneath is fine.',
        todo: ['Peel the crust off and put it in the trash.', 'Use the soft starter underneath, and carry on with the feeding.', 'Cover it a little better this time: the lid resting on top, not screwed down, keeps in more moisture than a paper towel.'],
      },
    },
    {
      id: 'film',
      label: 'Thin white film, flat or wrinkled, not fuzzy',
      emoji: '🥛',
      advice: {
        tone: 'fix',
        title: 'Probably kahm yeast',
        text: 'This is a wild yeast that makes a flat, dull white film. It is harmless but can taste off. Look closely in good light: if any of it is fuzzy, raised or colored, treat it as mold and change your answer.',
        todo: ['Scrape the film off into the trash.', 'In the next step, take the starter you keep from the clean part at the bottom, and put it in a clean jar.', THEN_FEED, 'If you are not sure whether it is mold, throw it out and start again. Flour is cheap.'],
      },
    },
    { id: 'mold', label: 'Fuzzy spots of any color, or pink or orange streaks', emoji: '🦠', advice: THROW_OUT },
    {
      id: 'unsure',
      label: 'I’m not sure',
      emoji: '🤔',
      advice: {
        tone: 'okay',
        title: 'Let’s look closer',
        text: 'Take the jar to a window or hold a flashlight to it. You are really looking for one thing: mold.',
        todo: [
          'Look at the top and at the smears on the glass. Anything fuzzy like a peach, or pink or orange? Change your answer to fuzzy spots.',
          'White, tan, beige, gray or a little brown with no fuzz is fine. So are bubbles, lumps and wet patches.',
          'No fuzz and no pink or orange? Carry on to the next step.',
        ],
      },
    },
  ],
};

const RISE: StepCheck = {
  question: 'How far above the rubber band is the highest mark?',
  logsProgress: true,
  options: [
    {
      id: 'none',
      label: 'It did not rise',
      emoji: '😴',
      advice: { tone: 'fix', title: 'Not strong enough to bake with today', text: 'It is cold or hungry. One that has been in the fridge often needs a feeding or two to get going.', todo: [THEN_FEED, 'Keep it at room temperature and feed it daily. Bake once it doubles again.'] },
      byDay: [
        { from: 1, to: 7, tone: 'okay', title: 'Normal this week', text: 'A new starter often sits flat for days, even after a bubbly start. You have not done anything wrong.', todo: [THEN_FEED] },
        { from: 8, to: 14, tone: 'fix', title: 'Give it a boost', text: 'Some starters are slow. Warmth and whole grain flour help the most.', todo: [WARM_SPOT, WHOLE_GRAIN, THEN_FEED] },
        { from: 15, tone: 'fix', title: 'Slow, but do not give up yet', text: 'Some take three weeks or more. Go through this list, then give it one more week.', todo: [WARM_SPOT, WHOLE_GRAIN, CHECK_FLOUR, CHECK_WATER, 'Weigh every feeding on the scale: 25 g each of starter, water and flour.', 'Still flat after another week? Start again with a new bag of flour.'] },
      ],
    },
    {
      id: 'some',
      label: 'It rose some, but did not double',
      emoji: '🫧',
      advice: { tone: 'okay', title: 'Awake, not at full strength', text: 'It needs another feeding or two before it can raise a loaf.', todo: [THEN_FEED, 'Bake once it doubles within 4 to 8 hours of a feeding.'] },
      byDay: [
        { from: 1, to: 4, tone: 'okay', title: 'An early puff', text: 'This is mostly the first bacteria. It may go flat again for a few days before the yeast takes over.', todo: [THEN_FEED] },
        { from: 5, to: 14, tone: 'good', title: 'It is getting stronger', text: 'The yeast is taking hold. Expect it to climb a bit higher over the next several days, with some off days.', todo: [THEN_FEED, 'Kitchen below 70°F? A warmer spot will speed it up.'] },
        { from: 15, tone: 'fix', title: 'Nearly there', text: 'It is alive and needs a push to double.', todo: [WARM_SPOT, WHOLE_GRAIN, THEN_FEED] },
      ],
    },
    {
      id: 'doubled',
      label: 'It doubled or more, even if it sank back',
      emoji: '🚀',
      advice: { tone: 'good', title: 'Strong and healthy', text: 'This is what you want. Use it in bread when it is at its highest, 4 to 8 hours after a feeding.', todo: [THEN_FEED] },
      byDay: [
        { from: 1, to: 4, tone: 'good', title: 'A big start, but too early to bake', text: 'A jump this soon is nearly always bacteria, not yeast. Do not be let down if it is flat tomorrow.', todo: [THEN_FEED] },
        { from: 5, to: 6, tone: 'good', title: 'A very good sign', text: 'It may be the yeast now. From day 7 you can check whether it is ready.', todo: [THEN_FEED] },
        { from: 7, tone: 'good', title: 'This is what ready looks like', text: 'Once it doubles within 4 to 8 hours, three feedings in a row, and smells good, you can bake. The last screen keeps count for you.', todo: [THEN_FEED, 'Start the rise timer after you feed it, to see whether it doubles within 8 hours.'] },
      ],
    },
    {
      id: 'unsure',
      label: 'I can’t tell, or forgot to mark it',
      emoji: '🤔',
      advice: {
        tone: 'okay',
        title: 'No harm done',
        text: 'Look for a smeared line on the glass above the starter. That is how high it got. If it is twice as high as the starter was after feeding, it doubled.',
        todo: ['Change your answer if you found the line. If not, carry on and make your best guess at the end.', 'After today’s feeding, slide the rubber band to the top of the starter, and tomorrow will be easy to read.'],
      },
    },
  ],
};

const SMELL: StepCheck = {
  question: 'What is it closest to?',
  options: [
    {
      id: 'flour',
      label: 'Wet flour, or nothing much',
      emoji: '🌾',
      advice: { tone: 'okay', title: 'Mild', text: 'It was fed not long ago, or it is still slow from the cold.', todo: [THEN_FEED] },
      byDay: [
        { from: 1, to: 7, tone: 'okay', title: 'Early days', text: 'There is not much living in it yet, so there is not much to smell. The tang comes later.', todo: [THEN_FEED] },
        { from: 8, tone: 'fix', title: 'It is running slow', text: 'You would expect some tang by now. It is probably cold.', todo: [WARM_SPOT, WHOLE_GRAIN, THEN_FEED] },
      ],
    },
    { id: 'tangy', label: 'Tangy, like yogurt or sourdough bread', emoji: '🥣', advice: { tone: 'good', title: 'Just right', text: 'That tang comes from the good bacteria. They also keep the bad ones out.', todo: [THEN_FEED] } },
    { id: 'yeasty', label: 'Bread dough, beer or fruit', emoji: '🍞', advice: { tone: 'good', title: 'That is yeast at work', text: 'Yeasty and fruity smells mean the part that raises bread is growing.', todo: [THEN_FEED] } },
    {
      id: 'sharp',
      label: 'Sharp: vinegar, alcohol or nail polish remover',
      emoji: '💅',
      advice: {
        tone: 'fix',
        title: 'It is hungry',
        text: 'It ate all its flour and has been waiting for more. It is strong to smell but not spoiled, and a feeding fixes it.',
        todo: [THEN_FEED, 'If it smells like this every day, feed it twice a day, or keep it somewhere a little cooler.'],
      },
    },
    {
      id: 'stinky',
      label: 'Bad: old cheese, sour milk, dirty socks, vomit',
      emoji: '🤢',
      advice: { tone: 'fix', title: 'Off balance', text: 'A grown starter should not smell like this. Check again for fuzz or pink or orange streaks, and throw it out if you find any.', todo: ['No mold? Carry on and feed it, every day, at room temperature.', 'If it still smells bad after a few daily feedings, throw it out and start again.', 'Do not bake with it until it smells good.'] },
      byDay: [
        { from: 1, to: 7, tone: 'okay', title: 'Awful, and completely normal', text: 'Nearly every new starter stinks in the first week. Those are the early bacteria. As the starter turns sour they die off, and the smell goes with them.', todo: [THEN_FEED, 'Do not taste it, and do not bake with it yet.'] },
        { from: 8, to: 14, tone: 'fix', title: 'It should fade soon', text: 'Some take longer to settle. As long as there is no mold, keep going.', todo: ['Stir well and keep only the amount shown. Throwing out the rest gets rid of most of the smell.', 'Spoon what you keep into a clean jar today.', 'Feed it every day, without skipping.'] },
        { from: 15, tone: 'stop', title: 'Time to start over', text: 'After two weeks of daily feeding, the bad smell should be gone. The wrong bacteria have won this one.', todo: ['Scrape it all into the trash, never the sink.', 'Wash the jar, lid and spoon in hot, soapy water.', 'Start again from day 1 with a new bag of unbleached flour and filtered water.'] },
      ],
    },
    {
      id: 'unsure',
      label: 'I’m not sure',
      emoji: '🤔',
      advice: {
        tone: 'okay',
        title: 'That is fine, noses vary',
        text: 'Smell is a clue, not a test. What matters most is that you saw no mold.',
        todo: ['Does it make your nose sting? It is hungry, and feeding it fixes that.', 'Does it turn your stomach? Change your answer to bad.', 'Neither? ' + THEN_FEED],
      },
    },
  ],
};

const PASTE: StepCheck = {
  question: 'How does it look on the spoon?',
  options: [
    { id: 'thick', label: 'Thick and sticky, like thick pancake batter or soft paste', emoji: '👌', advice: { tone: 'good', title: 'Just right', text: 'It should fall off the spoon slowly in a blob. A few small lumps are fine.', todo: ['Carry on to the next step.'] } },
    { id: 'dry', label: 'Stiff, with dry flour left', emoji: '🧱', advice: { tone: 'fix', title: 'Keep stirring', text: 'There is often dry flour hiding in the bottom corners of the jar.', todo: ['Stir for another minute, scraping along the bottom.', 'Still dry? Add water a teaspoon at a time until no dry flour is left. Whole wheat and rye soak up more.'] } },
    { id: 'thin', label: 'Runny, like milk or cream', emoji: '💦', advice: { tone: 'fix', title: 'A little too wet', text: 'Too much water probably went in. A thin starter cannot hold its bubbles, so it will not look like it is rising.', todo: ['Stir in flour a teaspoon at a time until it falls off the spoon in a blob.', 'Next time, tare the scale before adding each thing, and pour the water slowly.'] } },
  ],
};

export const sourdoughStarter: Recipe = {
  slug: 'sourdough-starter',
  title: 'Sourdough Starter',
  story:
    'A starter from nothing but flour and water. Feed it a little every day; in one to two weeks it is strong enough to raise a loaf. The site counts the days and can remind you each day. Tap what yours looks and smells like, and it tells you what to do next.',
  category: 'Breads',
  tags: ['sourdough', 'starter', 'from scratch'],
  yield: { amount: 75, unit: 'g of starter' },
  prepMinutes: 5,
  waitTime: { minutes: 7 * 24 * 60, label: 'growing' },
  stamps: ['Takes 1 to 2 weeks', 'Needs a kitchen scale'],
  sections: ['Starter'],
  choices: [
    {
      id: 'day',
      label: 'Which day?',
      options: [
        { id: 'first', label: 'Day 1: start it', emoji: '🫙' },
        { id: 'feed', label: 'Day 2 on: feed it', emoji: '🥄' },
      ],
    },
  ],
  routine: {
    choice: 'day',
    first: 'first',
    repeat: 'feed',
    task: 'feeding',
    reminder: { title: 'Day {day}: time to feed your starter', body: 'Keep 25 g, then stir in 25 g water and 25 g flour.' },
    readyFrom: 7,
    usualDays: 14,
    expect: [
      { from: 1, to: 1, title: 'Flour paste', text: 'Nothing happens today. Leave it alone until tomorrow.' },
      { from: 2, to: 3, title: 'Maybe bubbles, maybe a stink', text: 'It may do nothing, or it may bubble up fast and smell bad. Both are normal. Feed it either way.' },
      { from: 4, to: 6, title: 'Probably quiet', text: 'Most starters go flat around now and look dead. Keep feeding it. This is where people give up too soon.' },
      { from: 7, to: 10, title: 'Signs of life', text: 'Look for steady bubbles, a tangy smell and some rise. It may not double yet.' },
      { from: 11, to: 14, title: 'Getting strong', text: 'It should rise more each day and smell good. Some double by now, and some need another week.' },
      { from: 15, title: 'Any day now', text: 'Slow starters are common. Tap what you see and smell in the steps, and follow the fixes.' },
    ],
    readySigns: [
      'It doubles (twice as high as the rubber band) within about 4 to 8 hours of a feeding, three feedings in a row.',
      'It has bubbles all the way through, not just on top.',
      'It smells pleasantly tangy like yogurt, yeasty like bread dough, or a little fruity, not rotten.',
    ],
    progress: {
      question: 'Since the last feeding, how much did it rise?',
      options: [
        { id: 'none', label: 'Not at all', emoji: '😴' },
        { id: 'some', label: 'Some', emoji: '🫧' },
        { id: 'doubled', label: 'Doubled or more', emoji: '🚀' },
      ],
      good: 'doubled',
    },
    then: 'first-sourdough-loaf',
  },
  ingredients: [
    { id: 'flour-1', section: 'Starter', quantity: 25, unit: 'g', name: 'unbleached flour', note: 'bread or all-purpose', buy: FLOUR, when: DAY_1 },
    { id: 'water-1', section: 'Starter', quantity: 25, unit: 'g', name: 'room-temperature water', when: DAY_1 },
    { id: 'keep', section: 'Starter', quantity: 25, unit: 'g', name: 'starter from the jar', note: 'the rest is discard', substitute: false, when: FEED },
    { id: 'water', section: 'Starter', quantity: 25, unit: 'g', name: 'room-temperature water', when: FEED },
    { id: 'flour', section: 'Starter', quantity: 25, unit: 'g', name: 'unbleached flour', note: 'bread or all-purpose', buy: FLOUR, when: FEED },
  ],
  equipment: [
    'Clear glass jar with straight sides, 24 to 32 oz',
    'Digital kitchen scale that weighs in grams',
    'Spoon or small spatula',
    'Rubber band or washable marker, to mark the level',
    'A small bowl, for weighing out the starter you keep',
  ],
  steps: [
    {
      id: 'tare-jar',
      section: 'Starter',
      title: 'Zero the scale with the jar on it',
      text: 'Set the clean, empty jar on the kitchen scale and tare it, so the scale reads 0. Now it weighs only what you add.',
      tip: 'Sourdough is measured in grams on a scale, not in cups. The amounts are small, and grams are far more exact.',
      when: DAY_1,
    },
    {
      id: 'add-flour-1',
      section: 'Starter',
      title: 'Add the flour',
      text: 'Spoon the flour into the jar, watching the scale.',
      uses: [{ ref: 'flour-1' }],
      tip: 'Whole wheat or rye flour wakes a new starter up faster. You can use it for the first few days, then switch to white flour.',
      when: DAY_1,
    },
    {
      id: 'add-water-1',
      section: 'Starter',
      title: 'Add the water',
      text: 'Pour in the water.',
      uses: [{ ref: 'water-1' }],
      tip: 'Tap water with a lot of chlorine can slow a new starter down. Filtered water, or tap water left out overnight, avoids that.',
      when: DAY_1,
    },
    {
      id: 'mix-1',
      section: 'Starter',
      title: 'Stir it into a thick paste',
      text: 'Stir until no dry flour is left. It should look like a thick paste. Scrape down the sides of the jar.',
      check: PASTE,
      when: DAY_1,
    },
    {
      id: 'cover-1',
      section: 'Starter',
      title: 'Cover it loosely and leave it',
      text: 'Rest the lid on top without closing it, or cover the jar with a paper towel and a rubber band. Leave it somewhere around 70–75°F, such as a kitchen counter out of the sun, until tomorrow.',
      tip: 'Never seal it tight: the starter makes gas. Put a rubber band around the jar at the top of the starter, so you can see how much it grows.',
      when: DAY_1,
    },
    {
      id: 'clean-up-1',
      section: 'Starter',
      title: 'Wipe everything clean before it goes in the sink',
      text: 'Scrape what is stuck to the spoon into the trash, then wipe with a paper towel until no paste is left. Put the paper towel in the trash too. Only then wash up with dish soap and plenty of cool water.',
      warning: SINK_WASH,
      tip: 'Do this right away: starter dries as hard as glue. If it has dried on, wet it to soften it, then scrape and wipe it into the trash.',
      when: DAY_1,
    },
    {
      id: 'look',
      section: 'Starter',
      title: 'Look it over before you feed it',
      text: 'Hold the jar up to the light. Look at the top, then through the sides. Fuzzy mold or pink or orange streaks mean throwing the whole starter out, in the trash.',
      check: LOOK,
      when: FEED,
    },
    {
      id: 'rise',
      section: 'Starter',
      title: 'See how much it rose',
      text: 'Find the highest mark the starter left on the glass and compare it with the rubber band. By the next day it has often sunk back down. Go by the highest mark, not where it is now.',
      check: RISE,
      tip: 'Doubled means the starter reached twice its height: if it was 1 inch deep at the rubber band, the mark is 2 inches from the bottom.',
      when: FEED,
    },
    {
      id: 'sniff',
      section: 'Starter',
      title: 'Give it a sniff',
      text: 'Good smells are tangy like yogurt, yeasty like bread dough or beer, or a little fruity. In the first few days it may smell only of wet flour, or stink like old cheese or sour milk. That is normal and fades as you keep feeding it.',
      check: SMELL,
      when: FEED,
    },
    {
      id: 'discard',
      section: 'Starter',
      title: 'Keep a little, put the rest in the trash',
      text: 'Stir the starter. Set a small bowl on the scale, tare it, and spoon in the starter you keep. Scrape what is left in the jar (that is the discard) into the trash or compost, and spoon the starter you kept back in.',
      uses: [{ ref: 'keep' }],
      warning: SINK_DISCARD,
      tip: 'You do not need to wash the jar every day.',
      when: FEED,
    },
    {
      id: 'feed-water',
      section: 'Starter',
      title: 'Add the water',
      text: 'Set the jar on the scale, tare it, and add the water. Stir to loosen the starter.',
      uses: [{ ref: 'water' }],
      when: FEED,
    },
    {
      id: 'feed-flour',
      section: 'Starter',
      title: 'Add the flour',
      text: 'Add the flour and stir until smooth, with no dry flour left.',
      check: PASTE,
      uses: [{ ref: 'flour' }],
      when: FEED,
    },
    {
      id: 'cover',
      section: 'Starter',
      title: 'Scrape down, cover, mark the level',
      text: 'Scrape down the sides, rest the lid on loosely, and slide the rubber band to the top of the starter. Leave it at room temperature until tomorrow.',
      timers: [RISE_CHECK],
      tip: 'The timer is optional: start it to see how fast it rises. Once it doubles within 4 to 8 hours, three days in a row, it is ready to bake with.',
      when: FEED,
    },
    {
      id: 'clean-up',
      section: 'Starter',
      title: 'Wipe everything clean before it goes in the sink',
      text: 'Scrape what is stuck to the spoon and small bowl into the trash, then wipe with a paper towel until no paste is left. Put the paper towel in the trash too. Only then wash up with dish soap and plenty of cool water.',
      warning: SINK_WASH,
      tip: 'Do this right away: starter dries as hard as glue. If it has dried on, wet it to soften it, then scrape and wipe it into the trash.',
      when: FEED,
    },
  ],
  quickSteps: [
    {
      id: 'quick-start',
      section: 'Starter',
      title: 'Start the starter',
      text: 'Tare a clean jar on the scale, add the flour and room-temperature water, and stir to a thick paste with no dry flour. Scrape down, cover loosely (never sealed), mark the level with a rubber band, and leave it at 70–75°F until tomorrow. Wipe the spoon clean with a paper towel before washing it.',
      warning: SINK_WASH,
      uses: [{ ref: 'flour-1' }, { ref: 'water-1' }],
      when: DAY_1,
    },
    {
      id: 'quick-feed',
      section: 'Starter',
      title: 'Feed it',
      text: 'Check for bubbles, rise and smell: tangy, yeasty or fruity is good, a stink in the first few days is normal, and sharp like vinegar or nail polish remover means it is hungry. Keep the starter shown and scrape the rest into the trash or compost, then stir in the water and flour until smooth. Scrape down, cover loosely, move the rubber band to the new level, and leave it at room temperature until tomorrow. Wipe the spoon and bowl clean with a paper towel before washing them.',
      warning: SINK_DISCARD,
      uses: [{ ref: 'keep' }, { ref: 'water' }, { ref: 'flour' }],
      timers: [RISE_CHECK],
      when: FEED,
    },
  ],
  notes: [
    'Never put starter down the sink, and never rinse a jar, bowl or spoon that still has starter on it. Scrape and wipe it into the trash first, then wash. Starter hardens in the pipes and clogs them.',
    'Most starters are ready in 7 to 14 days, and some take three weeks or more. Go by how it acts, not by the calendar.',
    'The float test (dropping a spoonful in water) is not reliable on its own. Go by the rise.',
    'Keeping it on the counter: feed it every day. In a very warm kitchen, if it rises and falls within a few hours or smells like nail polish, feed it twice a day.',
    'Keeping it in the fridge: feed it, let it get bubbly for an hour or two, then refrigerate it with the lid loose and feed it once a week. Before baking, give it one or two feedings at room temperature until it doubles again.',
    'Need more starter for a recipe? Feed equal weights of starter, water and flour: 50 g of each makes 150 g.',
    'Once it is established, you can save discard in the fridge for discard recipes. Discard from the first two weeks goes in the trash.',
  ],
  goesWith: [{ slug: 'first-sourdough-loaf', note: 'Once your starter doubles reliably, it raises this loaf.' }],
};
