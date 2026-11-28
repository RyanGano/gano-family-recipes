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
];
