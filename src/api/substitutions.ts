/**
 * Emergency substitutions, from the chart in the family's recipe binder.
 *
 * An ingredient whose name matches one of an entry's `forms` (the whole name,
 * ignoring case) gets a "Substitute" button that shows the swap, scaled to the
 * amount the recipe calls for. `Ingredient.substitute` can pick an entry by name
 * or turn the button off.
 */

/** One thing to use in place of the ingredient, measured for the entry's `amount`. */
export interface SubstitutePart {
  quantity?: number;
  /** Top of a range, e.g. ½ to 1 teaspoon. */
  maxQuantity?: number;
  /** teaspoon, tablespoon and cup convert into each other when scaled. */
  unit?: string;
  name: string;
  /** "Plus enough milk to make 1 cup": fills up to the whole amount being replaced. */
  toMake?: true;
}

export interface SubstituteOption {
  parts: SubstitutePart[];
  /** "Let it stand 5 minutes before using." */
  note?: string;
}

export interface Substitution {
  /** Shown as the heading, e.g. "Buttermilk". */
  name: string;
  /** Ingredient names this entry matches, lower case. */
  forms: string[];
  /** The amount the options replace, e.g. 1 cup. */
  amount: { quantity: number; unit?: string };
  /** Pick any one. */
  options: SubstituteOption[];
  /** About the whole entry, e.g. "For thickening." */
  note?: string;
}

const tsp = 'teaspoon';
const tbsp = 'tablespoon';
const cup = 'cup';

export const substitutions: Substitution[] = [
  {
    name: 'Apple pie spice',
    forms: ['apple pie spice'],
    amount: { quantity: 1, unit: tsp },
    options: [
      {
        parts: [
          { quantity: 0.5, unit: tsp, name: 'ground cinnamon' },
          { quantity: 0.25, unit: tsp, name: 'ground nutmeg' },
          { quantity: 1 / 8, unit: tsp, name: 'ground allspice' },
          { name: 'a dash of ground cloves or ginger' },
        ],
      },
    ],
  },
  {
    name: 'Baking powder',
    forms: ['baking powder'],
    amount: { quantity: 1, unit: tsp },
    options: [
      {
        parts: [
          { quantity: 0.5, unit: tsp, name: 'cream of tartar' },
          { quantity: 0.25, unit: tsp, name: 'baking soda' },
        ],
      },
    ],
  },
  {
    name: 'Fine dry bread crumbs',
    forms: ['bread crumbs', 'dry bread crumbs', 'fine dry bread crumbs'],
    amount: { quantity: 0.25, unit: cup },
    options: [
      { parts: [{ quantity: 0.75, unit: cup, name: 'soft bread crumbs' }] },
      { parts: [{ quantity: 0.25, unit: cup, name: 'cracker crumbs' }] },
      { parts: [{ quantity: 0.25, unit: cup, name: 'cornflake crumbs' }] },
    ],
  },
  {
    name: 'Beef or chicken broth',
    forms: ['broth', 'beef broth', 'chicken broth'],
    amount: { quantity: 1, unit: cup },
    options: [
      {
        parts: [
          { quantity: 1, unit: tsp, name: 'instant beef or chicken bouillon' },
          { quantity: 1, unit: cup, name: 'hot water' },
        ],
      },
      {
        parts: [
          { quantity: 1, unit: 'cube', name: 'beef or chicken bouillon' },
          { quantity: 1, unit: cup, name: 'hot water' },
        ],
      },
    ],
  },
  {
    name: 'Buttermilk',
    forms: ['buttermilk'],
    amount: { quantity: 1, unit: cup },
    options: [
      {
        parts: [
          { quantity: 1, unit: tbsp, name: 'lemon juice or vinegar' },
          { name: 'milk', toMake: true },
        ],
        note: 'Stir, then let it stand 5 minutes before using.',
      },
      { parts: [{ quantity: 1, unit: cup, name: 'plain yogurt' }] },
    ],
  },
  {
    name: 'Cajun spice',
    forms: ['cajun spice', 'cajun seasoning'],
    amount: { quantity: 1, unit: tbsp },
    options: [
      {
        parts: [
          { quantity: 0.5, unit: tsp, name: 'white pepper' },
          { quantity: 0.5, unit: tsp, name: 'garlic powder' },
          { quantity: 0.5, unit: tsp, name: 'onion powder' },
          { quantity: 0.5, unit: tsp, name: 'ground red pepper' },
          { quantity: 0.5, unit: tsp, name: 'paprika' },
          { quantity: 0.5, unit: tsp, name: 'black pepper' },
        ],
      },
    ],
  },
  {
    name: 'Semisweet chocolate',
    forms: ['semisweet chocolate', 'semi-sweet chocolate', 'semisweet baking chocolate'],
    amount: { quantity: 1, unit: 'ounce' },
    options: [
      { parts: [{ quantity: 3, unit: tbsp, name: 'semisweet chocolate pieces' }] },
      {
        parts: [
          { quantity: 1, unit: 'ounce', name: 'unsweetened chocolate' },
          { quantity: 1, unit: tbsp, name: 'granulated sugar' },
        ],
      },
    ],
  },
  {
    name: 'Sweet baking chocolate',
    forms: ['sweet baking chocolate', 'sweet chocolate'],
    amount: { quantity: 4, unit: 'ounce' },
    options: [
      {
        parts: [
          { quantity: 0.25, unit: cup, name: 'unsweetened cocoa powder' },
          { quantity: 1 / 3, unit: cup, name: 'granulated sugar' },
          { quantity: 3, unit: tbsp, name: 'shortening' },
        ],
      },
    ],
  },
  {
    name: 'Unsweetened chocolate',
    forms: ['unsweetened chocolate', 'unsweetened baking chocolate'],
    amount: { quantity: 1, unit: 'ounce' },
    options: [
      {
        parts: [
          { quantity: 3, unit: tbsp, name: 'unsweetened cocoa powder' },
          { quantity: 1, unit: tbsp, name: 'cooking oil or shortening, melted' },
        ],
      },
    ],
  },
  {
    name: 'Cornstarch',
    forms: ['cornstarch'],
    amount: { quantity: 1, unit: tbsp },
    note: 'For thickening.',
    options: [{ parts: [{ quantity: 2, unit: tbsp, name: 'all-purpose flour' }] }],
  },
  {
    name: 'Corn syrup',
    forms: ['corn syrup', 'light corn syrup'],
    amount: { quantity: 1, unit: cup },
    options: [
      {
        parts: [
          { quantity: 1, unit: cup, name: 'granulated sugar' },
          { quantity: 0.25, unit: cup, name: 'water' },
        ],
      },
    ],
  },
  {
    name: 'Egg',
    forms: ['egg', 'eggs', 'large egg', 'large eggs', 'whole egg', 'whole eggs'],
    amount: { quantity: 1 },
    options: [
      { parts: [{ quantity: 2, name: 'egg whites' }] },
      { parts: [{ quantity: 2, name: 'egg yolks' }] },
      { parts: [{ quantity: 0.25, unit: cup, name: 'frozen egg product, thawed' }] },
    ],
  },
  {
    name: 'Cake flour',
    forms: ['cake flour'],
    amount: { quantity: 1, unit: cup },
    options: [{ parts: [{ quantity: 7 / 8, unit: cup, name: 'all-purpose flour (1 cup minus 2 tablespoons for each cup)' }] }],
  },
  {
    name: 'Self-rising flour',
    forms: ['self-rising flour'],
    amount: { quantity: 1, unit: cup },
    options: [
      {
        parts: [
          { quantity: 1, unit: cup, name: 'all-purpose flour' },
          { quantity: 1, unit: tsp, name: 'baking powder' },
          { quantity: 0.5, unit: tsp, name: 'salt' },
          { quantity: 0.25, unit: tsp, name: 'baking soda' },
        ],
      },
    ],
  },
  {
    name: 'Garlic',
    forms: ['garlic', 'garlic clove', 'garlic cloves', 'cloves garlic'],
    amount: { quantity: 1, unit: 'clove' },
    options: [
      { parts: [{ quantity: 0.5, unit: tsp, name: 'bottled minced garlic' }] },
      { parts: [{ quantity: 1 / 8, unit: tsp, name: 'garlic powder' }] },
    ],
  },
  {
    name: 'Grated gingerroot',
    forms: ['gingerroot', 'grated gingerroot', 'fresh ginger', 'grated fresh ginger'],
    amount: { quantity: 1, unit: tsp },
    options: [{ parts: [{ quantity: 0.25, unit: tsp, name: 'ground ginger' }] }],
  },
  {
    name: 'Half-and-half or light cream',
    forms: ['half-and-half', 'half and half', 'light cream'],
    amount: { quantity: 1, unit: cup },
    options: [
      {
        parts: [
          { quantity: 1, unit: tbsp, name: 'melted butter or margarine' },
          { name: 'whole milk', toMake: true },
        ],
      },
    ],
  },
  {
    name: 'Dried herb',
    forms: ['dried herb', 'dried herbs'],
    amount: { quantity: 1, unit: tsp },
    options: [{ parts: [{ quantity: 0.5, unit: tsp, name: 'ground herb' }] }],
  },
  {
    name: 'Fresh herb, snipped',
    forms: ['fresh herb', 'fresh herbs', 'snipped fresh herb', 'snipped fresh herbs'],
    amount: { quantity: 1, unit: tbsp },
    options: [{ parts: [{ quantity: 0.5, maxQuantity: 1, unit: tsp, name: 'dried herb, crushed' }] }],
  },
  {
    name: 'Honey',
    forms: ['honey'],
    amount: { quantity: 1, unit: cup },
    options: [
      {
        parts: [
          { quantity: 1.25, unit: cup, name: 'granulated sugar' },
          { quantity: 0.25, unit: cup, name: 'water' },
        ],
      },
    ],
  },
  {
    name: 'Lemon juice',
    forms: ['lemon juice'],
    amount: { quantity: 1, unit: tsp },
    options: [{ parts: [{ quantity: 0.5, unit: tsp, name: 'vinegar' }] }],
  },
  {
    name: 'Margarine',
    forms: ['margarine'],
    amount: { quantity: 1, unit: cup },
    options: [
      { parts: [{ quantity: 1, unit: cup, name: 'butter' }] },
      {
        parts: [
          { quantity: 1, unit: cup, name: 'shortening' },
          { quantity: 0.25, unit: tsp, name: 'salt, if you like' },
        ],
      },
    ],
  },
  {
    name: 'Whole milk',
    forms: ['milk', 'whole milk'],
    amount: { quantity: 1, unit: cup },
    options: [
      {
        parts: [
          { quantity: 0.5, unit: cup, name: 'evaporated milk' },
          { quantity: 0.5, unit: cup, name: 'water' },
        ],
      },
      {
        parts: [
          { quantity: 1, unit: cup, name: 'water' },
          { quantity: 1 / 3, unit: cup, name: 'nonfat dry milk powder' },
        ],
      },
    ],
  },
  {
    name: 'Molasses',
    forms: ['molasses'],
    amount: { quantity: 1, unit: cup },
    options: [{ parts: [{ quantity: 1, unit: cup, name: 'honey' }] }],
  },
  {
    name: 'Dry mustard',
    forms: ['dry mustard', 'ground mustard'],
    amount: { quantity: 1, unit: tsp },
    note: 'In cooked mixtures.',
    options: [{ parts: [{ quantity: 1, unit: tbsp, name: 'prepared mustard' }] }],
  },
  {
    name: 'Chopped onion',
    forms: ['onion', 'chopped onion', 'small onion'],
    amount: { quantity: 1, unit: 'small onion' },
    note: 'One small onion is about ⅓ cup chopped.',
    options: [
      { parts: [{ quantity: 1, unit: tsp, name: 'onion powder' }] },
      { parts: [{ quantity: 1, unit: tbsp, name: 'dried minced onion' }] },
    ],
  },
  {
    name: 'Poultry seasoning',
    forms: ['poultry seasoning'],
    amount: { quantity: 1, unit: tsp },
    options: [
      {
        parts: [
          { quantity: 0.75, unit: tsp, name: 'dried sage, crushed' },
          { quantity: 0.25, unit: tsp, name: 'dried thyme or marjoram, crushed' },
        ],
      },
    ],
  },
  {
    name: 'Pumpkin pie spice',
    forms: ['pumpkin pie spice'],
    amount: { quantity: 1, unit: tsp },
    options: [
      {
        parts: [
          { quantity: 0.5, unit: tsp, name: 'ground cinnamon' },
          { quantity: 0.25, unit: tsp, name: 'ground ginger' },
          { quantity: 0.25, unit: tsp, name: 'ground allspice' },
          { quantity: 1 / 8, unit: tsp, name: 'ground nutmeg' },
        ],
      },
    ],
  },
  {
    name: 'Sour cream',
    forms: ['sour cream', 'dairy sour cream'],
    amount: { quantity: 1, unit: cup },
    options: [{ parts: [{ quantity: 1, unit: cup, name: 'plain yogurt' }] }],
  },
  {
    name: 'Granulated sugar',
    forms: ['sugar', 'granulated sugar', 'white sugar'],
    amount: { quantity: 1, unit: cup },
    options: [
      { parts: [{ quantity: 1, unit: cup, name: 'packed brown sugar' }] },
      { parts: [{ quantity: 2, unit: cup, name: 'sifted powdered sugar' }] },
    ],
  },
  {
    name: 'Tomato juice',
    forms: ['tomato juice'],
    amount: { quantity: 1, unit: cup },
    options: [
      {
        parts: [
          { quantity: 0.5, unit: cup, name: 'tomato sauce' },
          { quantity: 0.5, unit: cup, name: 'water' },
        ],
      },
    ],
  },
  {
    name: 'Tomato sauce',
    forms: ['tomato sauce'],
    amount: { quantity: 2, unit: cup },
    options: [
      {
        parts: [
          { quantity: 0.75, unit: cup, name: 'tomato paste' },
          { quantity: 1, unit: cup, name: 'water' },
        ],
      },
    ],
  },
  {
    name: 'Active dry yeast',
    forms: ['yeast', 'active dry yeast', 'dry yeast'],
    amount: { quantity: 1, unit: 'package' },
    options: [{ parts: [{ quantity: 1, unit: 'cake', name: 'compressed yeast' }] }],
  },
];
