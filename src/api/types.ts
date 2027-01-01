/**
 * Recipe data model.
 *
 * Recipes are written once as data and drive three views:
 *  - the recipe card (classic ingredients + directions),
 *  - cook mode (one full-screen step at a time),
 *  - the recipe box (search / categories).
 *
 * Amounts are stored as numbers so they can be scaled; the UI formats them
 * back into kitchen fractions (½, ⅓, ¾ ...).
 */

export interface Recipe {
  /** URL-safe id, e.g. "breakfast-puffs". Must be unique. */
  slug: string;
  title: string;
  /** Who the recipe came from, e.g. "Grandma Gano". */
  from?: string;
  /** Name of the person who sent the recipe in through "Share a recipe". Shown as a "Shared by" line under "from" on the recipe card, never as a stamp: stamps are for what makes a recipe unusual. */
  sharedBy?: string;
  /**
   * The cookbook, package or website the recipe started from, e.g. "Betty Crocker Cookbook" or
   * "allrecipes.com". Shown as an "Adapted from" line. A recipe with a source has its steps in
   * the site's own words, none of the source's story, and no photos of the page or screen.
   */
  source?: string;
  /**
   * Slug of the recipe this one is a variation of. Set by `basedOn` (src/api/basedOn.ts), which
   * a based-on recipe's file calls with only what's different. Both cards link to each other.
   */
  basedOn?: string;
  /** One or two sentences of family history shown on the card. */
  story?: string;
  category: Category;
  /**
   * More recipe box tabs to list the recipe under, besides `category`, so it can be
   * found wherever a cook looks: peppermint bars under Holiday and Desserts. The card
   * still shows only `category`.
   */
  alsoIn?: Category[];
  tags?: string[];
  /**
   * What one batch makes. `amount` is what the scaler multiplies; units listed in
   * `src/lib/format.ts` ("cup") get automatic plurals. `maxAmount` is the top of a
   * range: `{ amount: 4, maxAmount: 6, unit: 'servings' }` shows "4–6 servings".
   */
  yield: { amount: number; maxAmount?: number; unit: string };
  /** Minutes. Optional, shown as badges. */
  prepMinutes?: number;
  cookMinutes?: number;
  /**
   * Hands-off time on top of prep and cook, such as rising or chilling. Shown as
   * "60 min + 2½ hrs of rising" in the recipe box and as its own badge on the card.
   */
  waitTime?: { minutes: number; label: string };
  /**
   * Rubber stamps for anything unusual about the recipe
   * ("Needs a candy thermometer"). A recipe with `nightBefore` steps gets
   * "Start the night before" automatically, so don't repeat it here. The card shows one
   * "Plan ahead" stamp, which opens a sheet with these and the things to buy.
   */
  stamps?: string[];
  /** Ordered list of sections, e.g. ["Puffs", "Sugar Coating"]. */
  sections: string[];
  ingredients: Ingredient[];
  /** Equipment worth gathering up front ("24-cup muffin tin"). */
  equipment?: string[];
  steps: Step[];
  /**
   * Fewer, fuller steps for an experienced cook: several actions per step, no tips.
   * Cook mode uses these in place of `steps` when the cook picks "Experienced".
   * Ingredient refs and `when` work as in `steps`.
   */
  quickSteps?: Step[];
  /**
   * Other recipes in the box served with this one, where neither is an ingredient of
   * the other (a sauce and the noodles it goes on). Shown as "Goes with" links on the
   * recipe card and the cook-mode finish screen. The other recipe must link back.
   */
  goesWith?: GoesWith[];
  /**
   * Extra notes shown at the bottom of the card and on the finish screen. A note for
   * one option of a choice ("bake 17 to 19 minutes" at high altitude) gives `when`.
   */
  notes?: Note[];
  /** Photos shown on the recipe card, in order: the finished dish, the original card, ... */
  photos?: Photo[];
  /**
   * Choices the cook makes before starting, e.g. which frosting. Ingredients and
   * steps tagged `when` only appear for their option. The first option is the default.
   */
  choices?: Choice[];
  /**
   * A recipe done over days, with the same task every day: a sourdough starter fed daily
   * until it's ready. Cook mode counts the days, keeps a short log, sets daily reminders
   * and asks "is it ready?". See `Routine`.
   */
  routine?: Routine;
}

/**
 * A recipe that runs over days (`Recipe.routine`). Its first day and every day after are the
 * two options of one choice, so the ingredients and steps of each are tagged `when` as usual;
 * the day count switches the pick once day 1 is done.
 */
export interface Routine {
  /** Id of the choice whose options are the first day and every later day. */
  choice: string;
  /** Option id for day 1. */
  first: string;
  /** Option id for every day after. */
  repeat: string;
  /** The daily task as a button and log line, e.g. "feeding". */
  task: string;
  /** The daily reminder. "{day}" in the title becomes the day number. */
  reminder: { title: string; body: string };
  /** From this day on, cook mode asks whether it's ready. */
  readyFrom: number;
  /** By this day most are ready; past it, cook mode says to keep going. */
  usualDays: number;
  /** What to expect on each day until it's ready, so a new cook knows what's normal. The first entry that covers the day is shown. */
  expect?: (DayRange & { title: string; text: string })[];
  /** What ready looks like, shown with the "is it ready?" check. */
  readySigns: string[];
  /** The question asked at each daily task about how it did since the last one. */
  progress: { question: string; options: { id: string; label: string; emoji?: string }[]; good: string };
  /** Slug of the recipe to make once it's ready. */
  then?: string;
}

/** Days of a routine, counting day 1 as 1. Without `to`, every day from `from` on. */
export interface DayRange {
  from: number;
  to?: number;
}

/**
 * "What do you see?" on a step (`Step.check`): the cook taps what matches, and cook mode says
 * what it means and what to do next.
 */
export interface StepCheck {
  question: string;
  options: CheckOption[];
  /** The answer is also the day's `Routine.progress`, so the finish screen doesn't ask again. Offer every progress option, with the same ids. */
  logsProgress?: boolean;
}

export interface CheckOption {
  id: string;
  label: string;
  emoji?: string;
  /** What to do. With `byDay`, this is for when the day isn't known or the routine is past "ready". */
  advice: Advice;
  /** What to do on certain days of the routine, where the same sign means something else. The first match wins. */
  byDay?: (DayRange & Advice)[];
}

export interface Advice {
  /**
   * good: a healthy sign. okay: normal, carry on. fix: carry on, with a change.
   * stop: it can't be saved; Next is blocked and cook mode offers to start over.
   */
  tone: 'good' | 'okay' | 'fix' | 'stop';
  /** The verdict in a few words, e.g. "It's hungry". */
  title: string;
  text: string;
  /** What to do next, in order. */
  todo?: string[];
}

/** A note on the recipe, or one shown only when a choice is set to an option. */
export type Note = string | { text: string; when: When };

/** A link to a recipe served alongside this one (`Recipe.goesWith`). */
export interface GoesWith {
  /** Slug of the other recipe in the box. */
  slug: string;
  /** One sentence on how they go together, shown under the link and read aloud: "Spoon this sauce over the noodles." */
  note: string;
}

/** A pick-one choice on a recipe, e.g. "Frosting": Cream cheese or Chocolate. */
export interface Choice {
  /** Unique within the recipe; `when` refers to it. */
  id: string;
  /** Shown above the options, e.g. "Frosting". */
  label: string;
  /** Leave empty with `recipesTagged`; the box fills it in. */
  options: { id: string; label: string; emoji?: string }[];
  /**
   * Offer every recipe in the box with this tag as an option, e.g. "frosting".
   * New recipes with the tag show up without editing this one. Ingredients with
   * `recipeFrom` set to this choice link to the picked recipe.
   */
  recipesTagged?: string;
  /** Id of the option picked until the cook picks another. Defaults to the first option. */
  default?: string;
  /**
   * Only offered while an earlier choice is set to this option: which meat matters when making
   * the filling, not when cooking from the freezer. While it isn't offered, everything tagged
   * with any of its options is hidden too.
   */
  when?: When;
}

/** Shows an ingredient or step only when `choice` is set to `option`. */
export interface When {
  choice: string;
  option: string;
}

export interface Photo {
  /** Path relative to /public, e.g. "photos/orange-twists.jpg". */
  src: string;
  /** Shown under the photo and used as its alt text, e.g. "The original card". */
  caption: string;
}

/** A drawing on a step (`Step.picture`). */
export interface StepPicture {
  /** Path relative to /public, e.g. "pictures/bacon-skinny-strips.svg". */
  src: string;
  /** What the picture shows, in a sentence. Read aloud and used as its alt text. */
  alt: string;
}

/**
 * A meal: several dishes served together, e.g. "Taco Night" with beef, tortillas and salsa.
 * Meals are written in src/api/meals and listed on the recipe box's Meals tab, which
 * appears with the first one.
 */
export interface Meal {
  /** URL-safe id, e.g. "taco-night". Unique among meals; a recipe may share it. */
  slug: string;
  title: string;
  /** Shown with the name on the Meals tab. */
  cuisine: Cuisine;
  /** Whose meal it is, e.g. "Grandma Gano". */
  from?: string;
  /** Who sent it in through "Add a meal". Unset on meals added by hand. */
  sharedBy?: string;
  /** One or two sentences of family history. */
  story?: string;
  /** In the order they're listed: usually the main dish first. */
  dishes: MealDish[];
  /** How to bring it together: what to start first, how it's served. */
  notes?: string[];
  photos?: Photo[];
}

/**
 * One dish of a meal: made from a recipe in the box, bought, or the cook's choice of the two.
 * With both `recipe` and `storeBought` the meal page offers "Make your own" and "Store-bought".
 */
export interface MealDish {
  /** Unique within the meal. */
  id: string;
  /** What it is on the plate, e.g. "Tortillas". */
  name: string;
  /** Slug of the recipe in the box that makes it. */
  recipe?: string;
  /** What to pick up at the store in place of making it. */
  storeBought?: {
    /** What to buy, with how much, e.g. "12 small flour tortillas". */
    buy: string;
    /** What to do with it, e.g. "Warm them in a dry pan, 30 seconds a side." */
    note?: string;
  };
  /** Picked until the cook picks the other. Defaults to making it. */
  default?: DishPick;
  /** Shown under the name either way, e.g. "Two per person." */
  note?: string;
}

export type DishPick = 'make' | 'buy';

/** Add a cuisine here when a meal needs one that's missing. */
export type Cuisine =
  | 'American'
  | 'Chinese'
  | 'French'
  | 'German'
  | 'Greek'
  | 'Indian'
  | 'Italian'
  | 'Japanese'
  | 'Korean'
  | 'Mediterranean'
  | 'Mexican'
  | 'Tex-Mex'
  | 'Thai'
  | 'Vietnamese';

export type Category =
  | 'Breakfast'
  | 'Breads'
  | 'Mains'
  | 'Sides'
  | 'Soups'
  | 'Salads'
  | 'Desserts'
  | 'Cookies'
  | 'Drinks'
  | 'Snacks'
  | 'Holiday';

export interface Ingredient {
  /** Unique within the recipe; steps reference ingredients by this id. */
  id: string;
  /** Section name from `Recipe.sections`. */
  section: string;
  /** Omit for "to taste" style ingredients. */
  quantity?: number;
  /** Top of a range, e.g. 7.5 with `quantity: 6` shows "6–7½ cups". */
  maxQuantity?: number;
  /** Units listed in `src/lib/format.ts` get automatic plurals. */
  unit?: string;
  name: string;
  /** Name to use when the scaled amount is exactly 1 ("egg" vs "eggs"). */
  singular?: string;
  /** Trailing preparation note, e.g. "melted". */
  note?: string;
  /**
   * Puts this ingredient on the "What you might need to buy" list: something a
   * cook is unlikely to have on hand. `true` lists the ingredient itself (scaled).
   * A string names what to buy instead, e.g. "Fresh oranges (for the grated rind)".
   * Ingredients with the same string are listed once.
   */
  buy?: true | string;
  /**
   * Slug of another recipe in the box that makes this ingredient, e.g.
   * "cream-cheese-frosting". Give the amount in batches (`quantity: 1, unit: 'batch'`).
   * The recipe card and cook-mode steps that use it show an "Open the recipe" link,
   * and opening it sets the linked recipe's scaler to the scaled number of batches.
   */
  recipe?: string;
  /**
   * Id of a choice with `recipesTagged`: this ingredient becomes the recipe the cook
   * picks, e.g. "2 batches of chocolate frosting". Use in place of `recipe`; the
   * ingredient's name and buy line come from the picked recipe.
   */
  recipeFrom?: string;
  /**
   * Which entry of `src/api/substitutions.ts` to offer for this ingredient, by its
   * `name`. Usually left out: an ingredient whose name matches an entry's `forms`
   * gets it automatically. `false` turns substitutes off for this ingredient.
   */
  substitute?: string | false;
  /** Only for one option of a recipe choice. */
  when?: When;
}

/** A reference from a step to an ingredient, optionally only part of it. */
export interface IngredientUse {
  ref: string;
  /** Fraction of the ingredient used in this step (e.g. 1/3 of the milk). */
  fraction?: number;
  /**
   * The part used in this step as an amount, in the ingredient's unit, in place of
   * `fraction`: 2 cups of the 6–7½ cups of flour, then `quantity: 4, maxQuantity: 5.5`
   * for the rest. Scaled like everything else.
   */
  quantity?: number;
  maxQuantity?: number;
  /** Replaces the ingredient name, e.g. "milk (last of 3)". */
  label?: string;
}

export interface Timer {
  label: string;
  /** Shortest time. For a range like "20–25 minutes" this is 20 min. */
  seconds: number;
  /** Longest time for a range. When set, a "check now" chime fires at `seconds`. */
  maxSeconds?: number;
  /**
   * With `maxSeconds`: chime again this often after the first "check now" chime, until
   * the timer rings. `60` on a 6–10 minute boil chimes at 6, 7, 8 and 9 minutes.
   */
  checkEverySeconds?: number;
  /** What to look for when the timer goes off, e.g. "golden brown". */
  doneWhen?: string;
}

export interface Step {
  id: string;
  /** Section name from `Recipe.sections`. */
  section: string;
  /** Short title shown big in cook mode, e.g. "Mix the wet ingredients". */
  title: string;
  /** Full instruction sentence(s). */
  text: string;
  /** Ingredients needed for this step, shown with amounts. */
  uses?: IngredientUse[];
  /**
   * Ordered sub-actions to tick off, e.g. alternating additions.
   * Each item may reference an ingredient so its amount is shown and scaled.
   */
  checklist?: { text?: string; use?: IngredientUse }[];
  timers?: Timer[];
  /** Asks the cook what they see or smell and gives the next step for that answer. Shown under the step's text. */
  check?: StepCheck;
  /** A drawing that shows what words can't, such as where to cut. Shown under the step's text. */
  picture?: StepPicture;
  /** Oven / stove temperature callout. */
  temperature?: { degrees: number; unit: 'F' | 'C'; label?: string };
  /**
   * Something that does real damage if missed ("never down the sink"). Shown in a red box
   * above the step's text in cook mode, and on the card and printed cards. Keep it rare.
   */
  warning?: string;
  /** Helpful hint shown under the step. */
  tip?: string;
  /** Do this step while an earlier timer runs (shown as a badge). */
  whileWaiting?: boolean;
  /**
   * Do this step the day or night before. Shown as a badge in cook mode, and the
   * recipe card and gather screen warn up front. "recommended" means the recipe
   * still works without it ("they turn out better").
   */
  nightBefore?: 'required' | 'recommended';
  /**
   * Id of an ingredient that links to another recipe (`Ingredient.recipe`). Cook mode
   * plays that recipe's steps right after this one, numbered 20a, 20b, ..., scaled to
   * the number of batches, so the cook never leaves this recipe.
   */
  makesRecipe?: string;
  /** Only for one option of a recipe choice. */
  when?: When;
}
