/**
 * Cooking terms a new cook may not know. Wherever one of a term's `forms`
 * appears in step text or a tip, cook mode and the recipe card make the word
 * tappable and show the definition. Add a term here once and every recipe
 * picks it up.
 */
export interface GlossaryTerm {
  /** Shown as the heading of the definition, e.g. "Knead". */
  term: string;
  /** Every spelling to match, case-insensitive, as whole words. */
  forms: string[];
  definition: string;
}

export const glossary: GlossaryTerm[] = [
  {
    term: 'Knead',
    forms: ['knead', 'kneads', 'kneaded', 'kneading'],
    definition:
      'Push the dough away with the heel of your hand, fold it back over itself, give it a quarter turn, and repeat. It makes the dough smooth and stretchy.',
  },
  {
    term: 'Burp',
    forms: ['burp', 'burps', 'burped', 'burping'],
    definition:
      'With the lid sealed, lift one edge a little, press the middle of the lid to push the extra air out, then seal the edge again.',
  },
  {
    term: 'Punch down',
    forms: ['punch down', 'punch the dough down', 'punched down'],
    definition:
      'Press your fist into the risen dough to let the air out, then fold the edges in toward the middle. It evens out the dough before shaping.',
  },
  {
    term: 'Grease',
    forms: ['grease', 'greased', 'greasing'],
    definition:
      'Coat the inside of a pan with a thin layer of butter, shortening or cooking spray so the food does not stick. Cover the bottom, the sides and the corners.',
  },
  {
    term: 'Soften',
    forms: ['soften', 'softened', 'softens'],
    definition:
      'Let cold butter or cream cheese sit on the counter until it is soft enough that a finger pressed into it leaves a dent easily, usually 30 to 60 minutes.',
  },
  {
    term: 'Dust',
    forms: ['dust', 'dusted', 'dusting'],
    definition:
      'Sprinkle a light, even layer of powdered sugar (or flour) over the top, usually by tapping it through a fine-mesh strainer.',
  },
  {
    term: 'Cut in',
    forms: ['cut in', 'cut in the butter'],
    definition:
      'Work cold butter into flour with a pastry blender or two forks, pressing and cutting until the butter is in small crumbs coated with flour. Do not let it melt or turn smooth.',
  },
  {
    term: 'Cream',
    forms: ['cream the butter', 'creamed', 'creaming'],
    definition:
      'Beat soft butter (or shortening) and sugar together with a mixer on medium speed until the mixture turns lighter in color and looks fluffy, about 2 to 3 minutes. It beats in air that helps cookies and cakes rise.',
  },
  {
    term: 'Separate',
    forms: ['separate one egg', 'separate the egg', 'separate an egg', 'separate the eggs', 'separated egg'],
    definition:
      'Split an egg into its yolk (the yellow) and its white (the clear part). Crack the egg over a bowl and pour the yolk back and forth between the two shell halves, letting the white drip into the bowl. Drop the yolk into a second bowl. Keep any yolk out of the white.',
  },
  {
    term: 'Frothy',
    forms: ['frothy'],
    definition:
      'Beaten with a fork or whisk until the egg white turns foamy and bubbly on top and loses its slimy look, about 30 to 60 seconds. It should still be runny, not stiff.',
  },
  {
    term: 'Zest',
    forms: ['zest', 'grated rind', 'grate the rind'],
    definition:
      'The thin, colored outer skin of a lemon or orange. Rub the fruit over the small holes of a grater, turning it as you go, and stop at the white layer underneath. The white part is bitter.',
  },
  {
    term: 'Sift',
    forms: ['sift', 'sifted', 'sifting'],
    definition:
      'Shake powdered sugar or flour through a fine-mesh strainer (or a sifter) over a bowl, tapping the side. It breaks up lumps so they do not end up in what you are making.',
  },
  {
    term: 'Dice',
    forms: ['dice', 'diced', 'dicing'],
    definition:
      'Cut into small, even cubes, about ¼ inch on each side. For an onion: cut off both ends, peel it, halve it, then slice each half one way and then the other.',
  },
  {
    term: 'Mince',
    forms: ['mince', 'minced', 'mincing'],
    definition:
      'Chop very finely, into pieces smaller than a grain of rice. For garlic: peel the clove, slice it thin, then rock a knife back and forth over the slices until they are tiny bits.',
  },
  {
    term: 'Simmer',
    forms: ['simmer', 'simmers', 'simmered', 'simmering'],
    definition:
      'Cook on low heat so the liquid shows small, lazy bubbles breaking the surface now and then, not a big rolling boil. Turn the heat down if it bubbles hard.',
  },
  {
    term: 'Rolling boil',
    forms: ['rolling boil', 'full boil'],
    definition:
      'Water boiling so hard that the bubbles keep going even when you stir it. Big pots of pasta water take 15 to 20 minutes on high to get there; a lid speeds it up.',
  },
  {
    term: 'Packed',
    forms: ['packed'],
    definition:
      'Press the brown sugar firmly into the measuring cup with the back of a spoon until it is level with the top. When you tip it out, it should hold the shape of the cup.',
  },
  {
    term: 'Moist crumbs',
    forms: ['moist crumbs'],
    definition:
      'Poke a toothpick into the middle of the pan and pull it out. A few damp crumbs stuck to it means it is done. Wet, shiny batter means it needs a few more minutes. A perfectly clean toothpick means it baked a little too long.',
  },
  {
    term: 'Soft ball / firm ball',
    forms: ['soft ball', 'soft-ball', 'firm ball', 'soft/firm ball'],
    definition:
      'A test for boiling sugar. Drip a little from a spoon into a glass of cold water and gather it with your fingers. Soft ball: it makes a ball that flattens when you take it out. Firm ball: the ball holds its shape but still squishes when pressed. If it just spreads out in the water, keep boiling. On a candy thermometer, soft ball is about 235–240°F and firm ball about 245°F.',
  },
  {
    term: 'Sourdough starter',
    forms: ['starter', 'sourdough starter', 'active starter'],
    definition:
      'A jar of flour and water that wild yeast and bacteria have moved into. Fed fresh flour and water every day, it gets bubbly and rises, and it raises sourdough bread in place of store-bought yeast.',
  },
  {
    term: 'Tare',
    forms: ['tare', 'tared', 'zero the scale'],
    definition:
      'Set the kitchen scale back to 0 with the bowl or jar already on it, so it weighs only what you add. Most scales have a button marked TARE or ZERO.',
  },
  {
    term: 'Discard',
    forms: ['discard', 'discarding'],
    definition:
      'The starter you take out of the jar before each feeding, so it doesn\'t grow forever. In the first two weeks it goes in the trash or compost. It never goes down the sink, where it clogs the pipes.',
  },
  {
    term: 'Hooch',
    forms: ['hooch'],
    definition:
      'Gray or brownish liquid on top of a starter. It means the starter is hungry. Pour it off or stir it in, then feed it. It is not mold.',
  },
  {
    term: 'Stretch and fold',
    forms: ['stretch and fold', 'stretch and folds', 'stretch-and-fold'],
    definition:
      'With a wet hand, grab one edge of the dough, pull it up gently until it resists, and fold it over the middle. Turn the bowl a quarter turn and repeat until all four sides are done. It makes the dough strong without kneading.',
  },
  {
    term: 'Bulk rise',
    forms: ['bulk rise', 'bulk fermentation'],
    definition:
      'The dough\'s first, long rise in the bowl after mixing, before it is shaped. For sourdough it takes several hours, and you go by how the dough looks more than by the clock.',
  },
  {
    term: 'Surface tension',
    forms: ['surface tension'],
    definition:
      'A tight, smooth skin on the outside of a shaped loaf. It helps the loaf hold its round shape and rise up in the oven instead of spreading out.',
  },
  {
    term: 'Cold proof',
    forms: ['cold proof', 'cold-proof', 'proofing basket', 'banneton'],
    definition:
      'The last rise of a shaped loaf, done in the fridge overnight. Cold slows the rise, adds flavor, and makes the dough firm enough to cut cleanly. A proofing basket (banneton) is a round basket that holds the loaf\'s shape while it rises; a bowl lined with a well-floured towel works too.',
  },
  {
    term: 'Score',
    forms: ['score', 'scoring', 'slash', 'lame'],
    definition:
      'Cut a slit across the top of the loaf just before baking, about ¼ to ½ inch deep, with a razor blade, a bread lame (a razor on a handle) or a very sharp knife. It lets the loaf open where you choose instead of bursting at the side.',
  },
  {
    term: 'Oven spring',
    forms: ['oven spring'],
    definition: 'The quick rise a loaf takes in its first minutes in a hot oven, before the crust sets.',
  },
  {
    term: 'Fold in',
    forms: ['fold in', 'gently fold'],
    definition:
      'Mix something in gently so the air stays in it. Cut down through the middle with a rubber spatula, sweep along the bottom, and turn the mixture over on top of itself. Turn the bowl a little and repeat. Do not stir in circles.',
  },
  {
    term: 'Stiff peaks',
    forms: ['stiff peaks'],
    definition:
      'Egg whites (or cream) beaten until thick enough to hold a shape. Lift the beaters straight up: the points left behind stand up on their own and do not flop over.',
  },
  {
    term: 'Make a well',
    forms: ['make a well'],
    definition:
      'Push the dry ingredients up the sides of the bowl with a spoon to leave a hollow in the middle. The wet ingredients get poured into it, so they mix in with less stirring.',
  },
  {
    term: 'Devein',
    forms: ['devein', 'deveined', 'deveining'],
    definition:
      'Remove the dark line that runs along a shrimp\'s back. Make a shallow cut down the back with a small knife, lift the line out with the tip, and rinse. Shrimp sold as deveined have this done already.',
  },
  {
    term: 'Tender-crisp',
    forms: ['tender-crisp'],
    definition:
      'Cooked just enough that a fork goes in easily, but the vegetable still has a little crunch when you bite it. Floppy means it cooked too long.',
  },
  {
    term: 'Pat dry',
    forms: ['pat dry', 'pat them dry', 'pat the fish dry', 'pat the chicken dry', 'pat the steak dry', 'pat the shrimp dry'],
    definition:
      'Press paper towels onto the surface to soak up the water, without rubbing. Throw the towels away after touching raw meat or fish. A dry surface browns; a wet one steams.',
  },
];
