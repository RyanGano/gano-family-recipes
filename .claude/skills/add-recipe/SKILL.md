---
name: add-recipe
description: Add a family recipe to the Gano recipe box site from a photo or pasted text. Reads it as a brand-new cook would and asks the user what such a cook would need to know, designs the step-by-step cook-mode breakdown (timers, checklists, temperatures), proposes it for approval, then adds the recipe and any new cook-mode features. Use when the user says "add a recipe", shares a recipe card photo, or pastes a recipe to put on the site.
---

# Add a recipe

You are turning a family recipe into a cook-mode recipe for this site. In cook mode each step fills a phone screen with its ingredient amounts, so the work is mostly breaking the recipe into good steps. Run the stages in order. Stage 4 ends on the user's approval, and nothing gets written before that. After that approval, build and ship through to the live site without asking again.

The data model is [`src/api/types.ts`](../../../src/api/types.ts). Read it before stage 3. Its comments say what each field does. [`src/api/recipes/breakfast-puffs.ts`](../../../src/api/recipes/breakfast-puffs.ts) is the worked example. It shows split sections, an ordered checklist with a liquid added in thirds, a range timer, and coating steps done while the puffs bake.

## 1. Transcribe

- **Photo**: read the image. Transcribe it word for word, including margin notes, crossed-out amounts and who wrote it. Mark anything you can't read as `[illegible: best guess]`; never silently guess.
- **Text**: take it as given.

Keep this transcript. It is the source of truth for the classic recipe card, and later stages refer back to it.

**Done when** every line of the source appears in the transcript or is marked illegible.

## 2. Clarify

Family recipe cards are written by people who already know how to cook. The person cooking from this site may never have cooked or baked anything. Assume they know *nothing*: not what "cream the butter" means, not which pan to use, not that the oven should be hot before the pan goes in, not what "until golden" looks like.

### Read it as a brand-new cook

Go through the transcript line by line, ingredient list included, and write down every question that cook would ask before or while following it. Don't skip a question because the answer seems obvious to you. Check each line for:

- **Ingredients.** Which kind: salted or unsalted butter, all-purpose or bread flour, large eggs, light or dark brown sugar? What state: softened, melted, cold, room temperature, and how do you get it there? How to measure: packed or loose, sifted or scooped, level or heaping? What size is "a can" or "a package"? What do the abbreviations mean ("T" vs "t", "c", "oz", "pkg")?
- **Equipment.** Pan size, shape and material. Greased, floured, lined with parchment, or none? Which bowl, a hand or stand mixer, or a spoon? Any tool a beginner may not own or know by name (a pastry blender, a double boiler, a candy thermometer)?
- **Order and timing.** What has to happen first: preheat the oven, soften butter an hour ahead, thaw something? Which steps can pause and which can't? What is the cook doing during a rest or a rise?
- **Technique.** Every verb that is a skill: cream, fold, knead, beat until stiff peaks, cut in, whisk, simmer vs boil, punch down. By hand or mixer, at what speed, for how long, and what it looks like when it's done right.
- **Heat.** Oven temperature and rack position. Stove setting as low, medium or high. How to tell the pan or oil is hot enough.
- **Doneness.** How to tell it's done, how to check (toothpick, thermometer, a jiggle, a color), and what under- or over-done looks like.
- **Afterward.** Cool in the pan or out of it, and for how long. When it can be cut or served. How to store it and how long it keeps.
- **The basics for the site.** Yield, meaning what one batch makes (the ½×/2× scaler multiplies it). Who the recipe is from, a line of family story if there is one, and a category (the `Category` union in `types.ts`).
- **Where it started.** A recipe from a cookbook, package or website (a publisher's layout, a copyright line, a URL, a page number, a brand's voice) is welcome, but the box gets it in its own words: see "Recipes from a book or website" below. If it looks copied and the source's name isn't in the photo or the user's message, ask where it came from.
- Anything illegible from stage 1.

### Sort the questions

For each question, decide where the answer comes from:

- **The card answers it.** Note where, and move on.
- **Only the family knows, or you would be guessing.** Which pan Grandma used, how dark she let them get, whether the "can of soup" is the small can, whether a step matters or is habit. Ask the user.
- **General cooking knowledge with one right answer** (what "fold" means, how to soften butter). Don't make the user teach it. Answer it yourself in the recipe, as a `glossary` term, in the step text, or as a `tip`, and list it in the stage 4 proposal so the user can correct it.

Ask with `AskUserQuestion` (up to 4 questions per call, and as many calls as you need). Phrase each the way the new cook would ask it ("Should the butter be soft or cold when it goes in?"), and give options that carry your best guess, so the user can just tap.

### Recipes from a book or website

Ingredients and a basic method aren't anyone's to own; the wording, stories and photos around them are. So for a recipe copied from a cookbook, package or website:

- **Rewrite every step** in the site's own words and terms (glossary terms, cook-mode titles), built from the new-cook questions above. Write each step fresh rather than reshaping the source's sentences. Amounts and ingredients stay.
- **Keep none of the source's story**: no headnote, no quoted tips. `story` is only the family's own, or empty.
- **No brand name in the title.** A branded ingredient can stay where it matters.
- **Credit it in `source`** ("Betty Crocker Cookbook", "allrecipes.com"); the card shows "Adapted from …". If the user doesn't know, leave it out.
- **No photos of the page or screen** on the recipe, and no picture taken from the book or site. Only the family's own dish photo.

A family card that only mentions where it started ("from the Pillsbury book, but we add walnuts") keeps its own steps as usual, with `source` set.

A gap the user can't fill stays out of the recipe or becomes a `tip` worded as a suggestion ("Most versions bake about 30 min; check at 25"). Never present invented facts as the family's recipe. Tips and step text say what to do, never what the card leaves out: write "Start with about 1 cup powdered sugar", not "The card gives no amounts."

**Done when** every new-cook question on your list has an answer (from the card, the user, or general cooking knowledge) or the user has said to leave it out.

## 3. Design the cook-mode breakdown

Walk the instructions one sentence at a time and decide the cook-mode screens. For each sentence, check it against the **feature catalog** below and use every feature that fits:

| Signal in the recipe | Feature | Field |
|---|---|---|
| A duration: "mix 30 seconds", "simmer 10 min", "chill 1 hour" | Tap-to-start timer that keeps running across steps | `timers` |
| A range: "20–25 minutes" | Range timer: chimes "check now" at the low end, rings at the high end | `timers[].maxSeconds` |
| Testing again and again inside a range: "start testing at 6 minutes, then every minute" (candy stages) | Range timer that chimes at the low end and again every interval until it rings | `timers[].checkEverySeconds` with `maxSeconds` |
| A doneness cue: "until golden", "until a toothpick comes out clean" | Shown with the timer and in the "time's up" alert | `timers[].doneWhen` |
| Oven or stove heat | Temperature badge | `temperature` |
| Additions in a set order, or alternating ("flour, some milk, …") | Numbered tap-off checklist with per-item amounts | `checklist` (with `use.fraction` and `use.label`) |
| Ingredients used in this step | Amounts on screen, scaled, tap to check off | `uses` |
| An amount given as a range ("6 to 7½ cups flour"), or one ingredient added in measured parts ("2 cups now, the rest later") | One ingredient line reading "6–7½ cups"; each step shows its own scaled part ("2 cups", then "4–5½ cups") | `Ingredient.maxQuantity`, `use.quantity` / `use.maxQuantity` |
| Work that fits inside a wait ("meanwhile", or a coating made while it bakes) | Reorder it to sit after the timer step, with a "while you wait" badge | `whileWaiting` |
| A hint or family trick | Tip box | `tip` |
| A mistake that does real damage (clogs the pipes, ruins the pan) | Red warning box above the step's text, also on the card and printed cards. Allowed on quick steps. Keep it rare | `warning` |
| A shape, cut or fold that words explain badly ("cut into quarters") | A simple drawing under the step's text, in cook mode and on the card. Draw an SVG about 360 wide in `public/pictures/` with its own light background and labels big enough for a phone; `alt` is read aloud | `picture` |
| Equipment worth setting out first | Shown on the "gather" screen | `equipment` |
| Hands-off time measured in hours or days (rising, chilling, marinating, drying) | Added to the recipe box time ("60 min + 2½ hrs of rising"; 24 hrs and up shows as days, "2 days of drying") and a badge on the card | `waitTime` |
| Anything unusual a cook should know before choosing this recipe ("Needs a candy thermometer"). Not the night before, which stamps itself | Rubber stamp in the sheet that the card's "Plan ahead" stamp opens | `stamps` |
| An ingredient most kitchens don't keep on hand (orange juice, almond flavoring, buttermilk) | Listed under "What you might need to buy" in the sheet that the card's "Plan ahead" stamp opens. Use a string to name the real purchase ("Fresh oranges (for the grated rind)") | `Ingredient.buy` |
| A cooking term a new cook may not know (knead, burp, punch down) | In cook mode the word is tappable in step text and tips and shows its definition. Add the term once to `src/api/glossary.ts`; every recipe picks it up | `glossary` |
| "The day/night before", or prep that must sit overnight | "Night before" badge on the step, plus a warning on the card and gather screen. Use `'recommended'` when the recipe works without it | `nightBefore` |
| An ingredient that is its own recipe in the box (a frosting, a sauce, a pie crust) | Linked: the card shows "See the recipe" under the ingredient. On the step where it gets made, `makesRecipe` folds that recipe's steps into cook mode as 20a, 20b, ..., scaled to the batches, with its ingredients listed on the gather screen. Give the amount as `quantity: 1, unit: 'batch'` | `Ingredient.recipe`, `Step.makesRecipe` |
| The cook picks which linked recipe to use from a kind the box keeps growing ("any frosting") | A choice whose options are every recipe in the box with that tag; new recipes with the tag appear on their own. The ingredient takes the picked recipe's name and buy line, and `makesRecipe` folds in its steps | `Choice.recipesTagged` (with `options: []`), `Ingredient.recipeFrom` |
| A choice that only matters for one option of another (which meat, but only when making the filling, not when cooking from the freezer) | The second picker shows only while the first is set to that option; its ingredients and steps hide with it. List it after the choice it depends on | `Choice.when` |
| A small variation on a recipe in the box | Write only the differences: `basedOn(butteryRolls, { ... })`, as in `src/api/recipes/garlic-parmesan-butter-rolls.ts`. Each card links to the other, and fixes to shared steps reach both |
| A recipe served with another in the box where neither is an ingredient of the other (a sauce and its noodles) | "Goes with" links on the recipe card and cook-mode finish screen, with a one-sentence note that is also read aloud. Set it on both recipes; a test checks they link back | `goesWith` |
| A recipe done over days with the same task each day (a sourdough starter fed daily until it's ready) | A day count on the card and gather screen; the finish screen logs the day with a "how did it do?" question, sets a daily push reminder or calendar file, asks "is it ready?" from a set day, and links to the next recipe. Day 1 and every later day are the two options of one choice, so tag ingredients and steps `when` | `routine`, with a `choices` entry for its days |
| What to do next depends on what the cook sees, smells or feels (a starter with liquid on top, a batter that's too thin) | The step asks, the cook taps what matches, and it says what that means and what to do. Answers can change with the day of a `routine`; `tone: 'stop'` blocks Next and offers to start over. `routine.expect` says what's normal each day. See `src/api/recipes/sourdough-starter.ts` | `Step.check` |
| A wait of an hour or more (a bulk rise, an overnight proof) | Automatic: the running timer offers "Also send a notice to this phone", which pushes at the check time and when time's up, even with the page closed | `timers` of 60 minutes or more |
| Amounts weighed in grams (sourdough, baking by weight) | Shown as "25 g", scaled, and read aloud as "grams" | `unit: 'g'` |
| A recipe that belongs in more than one recipe box tab (peppermint bars under Holiday and Desserts) | Listed under every tab named; the card still shows its main category | `alsoIn` |
| A yield given as a range ("serves 4–6") | "Makes 4–6 servings", scaled to "8–12" at 2× | `yield.maxAmount` |
| An ingredient on the substitution chart (buttermilk, eggs, sugar, milk, baking powder, ...) | Automatic: a "⇄ Substitute" button under the ingredient on the card, gather screen and steps opens a popup with the swap measured for that amount (scaled, spoons/cups converted). Add new chart entries to `src/api/substitutions.ts`; set `substitute` only to pick a different entry or turn it off | `src/api/substitutions.ts`, `Ingredient.substitute` |
| One step that adds whichever option of a choice was picked (rind or extract) | List every option's ingredient in `uses`; only the picked one shows | `uses` + `when` on the ingredients |
| Amounts, times or temperatures that change at high altitude (a "high altitude" note), or any baked or yeast recipe whose rise or spread depends on altitude | An "Altitude" picker (Normal / High altitude) on the card and gather screen; the high-altitude amounts, temperatures and timers swap in when picked. With no family numbers, use standard adjustments worded as a starting point, and list them in the stage 4 proposal | Wrap the recipe: `withHighAltitude(recipe, { ingredients, add, steps })` from `src/api/altitude.ts`. List only what changes. What a normal-altitude cook sees never mentions altitude: no "(and the water, at high altitude)" in a step. Give the step plain text and put the high-altitude wording in the changed step's `text`. A note that differs by altitude is `{ text, when: NORMAL_ALTITUDE }` plus `{ text, when: HIGH_ALTITUDE }`. The recipe checks fail on any normal-altitude step, tip, timer, ingredient or note that says "altitude" or "up high" |

Shape the steps like this:

- One action per screen, with a short title ("Mix the wet ingredients"). Split a sentence that hides two actions, such as heating the oven and greasing the pan.
- Put the step that uses an ingredient on the screen where it goes in, with the exact (scaled) amount. When an ingredient goes in over several steps, use `fraction` on each use.
- Before a long wait, move the parallel prep into the wait.
- Checklists and check-off rows are optional help, so word them as an offer, not an order: "You can tap each one as you add it", never "Tap each one as you add it". The same goes for any UI text about tapping things off.

Then look for a **new feature**: a signal in this recipe that no catalog row covers and that would help someone cooking from a phone. Examples are a rise or rest stage measured in hours, a "repeat for each layer" loop, a candy-thermometer target, or a step that needs a photo. Sketch each candidate as a data field plus what it looks like in cook mode. Only propose one if this recipe actually uses it.

**Done when** every sentence of the transcript maps to a screen, every ingredient is used on at least one screen, every catalog signal in the recipe has its feature, and every new-cook question from stage 2 is answered on the screen, tip, glossary term or gather screen where the cook would be asking it.

### Quick steps for an experienced cook

Every recipe also gets `quickSteps`: the same recipe for someone who knows their way around a kitchen, picked with "I know my way around" on the gather screen. Aim for a third to a half as many screens. [`src/api/recipes/chocolate-chip-cookies.ts`](../../../src/api/recipes/chocolate-chip-cookies.ts) is the worked example: 12 steps become 5.

- Group the actions that happen together (heat the oven, grease the pan and melt the butter are one "Get ready"; wet ingredients, then dry). Keep a screen short enough to read on a phone: at most 7 ingredients. Split a longer one in two (cream the wet, then add the dry), or list an ingredient on the screen where it is measured or prepared (the milk you warm, the butter you melt) and not again where it goes in.
- The `text` holds every action, in order, in plain cook's words ("cream until fluffy", "just until combined"). Nothing the guided steps do may be left out: softening butter, every rise, cooling between batches.
- No `tip`s. Fold anything that matters into the text.
- Every ingredient appears in a quick step's `uses`, with the amount. Use the whole amount when it goes in during one screen, and `fraction` or `quantity` when it is split across screens.
- Keep the temperature, and one timer per screen with its `doneWhen`: the timer that paces that screen (the bake, the rise). The Start button only starts a step's first timer, so a screen that waits twice (two rises) is two screens.
- Keep `nightBefore`, `whileWaiting`, `makesRecipe` and `when` where they apply. A linked recipe folds in its own quick steps.
- Give each quick step an id starting `quick-`. At high altitude, add the quick step ids to `withHighAltitude`'s `steps` (shorter timers, the extra ingredient in the text) and to each added ingredient's `addTo` (`addTo: ['dry', 'quick-dry']`).

The recipe checks fail when a recipe has no quick steps, a quick step has a tip or more than 7 ingredients, or an ingredient never appears in a quick step.

## 4. Propose, and wait for approval

Show the user:

1. A table of the screens: number, section, title, ingredients with amounts, and features (timer, checklist, temperature, while-you-wait, tip).
2. A second, shorter table of the quick steps: number, title, the full text, and the timer.
3. Any reordering compared with the original card, and why.
4. Any new features, each as one line on what it does and one line on how it looks on the phone.
5. The new-cook questions you answered from general cooking knowledge, each with the answer you used and where it appears (step, tip or glossary), so the user can correct any that don't match how the family does it.
6. The metadata: title, slug, from, source (if any), category, yield, and prep and cook minutes.

Then ask with `AskUserQuestion`: approve, or change something. Loop on their changes.

**Done when** the user has approved the breakdown and each new feature.

## 5. Build

1. **New features first**, if any were approved. Add the field to `src/api/types.ts` with a doc comment. Render it in `src/components/CookMode.tsx` (`StepScreen`), on the recipe card if it belongs there, and in `screenSpeech` in `src/lib/speech.ts` so read-aloud covers it. Add a catalog row to stage 3 of this skill, so the next recipe can use it.
2. **The recipe**: create `src/api/recipes/<slug>.ts`, exporting a `Recipe`, and add it to `allRecipes` in `src/api/recipes/index.ts`.
   - Store amounts as numbers (`0.5`, `1 / 3`) and use singular units (`cup`, `teaspoon`). The UI handles fractions and plurals. Set `singular` on countable items ("egg").
   - The `text` of each step is the original instruction, made complete. The cook-mode `title` and `tip` are your additions. A recipe from a book or website is the exception: its steps are written fresh (see stage 2).
   - Photos go in `public/photos/` and are listed in `photos` as `{ src: 'photos/<slug>-<what>.jpg', caption }`. The card shows each one with its caption. Ask before saving the source card photos: the user may want only a photo of the finished dish. Never save them for a recipe with a `source`.
3. **Verify**:
   - `npm test`. The recipe checks catch bad ingredient references, unused ingredients, bad sections and bad timers.
   - `npm run build`.
   - Start the dev server (`.claude/launch.json` → `recipes-dev`) and open `/recipe/<slug>` at the mobile viewport. Step through every cook-mode screen, start one timer, and check that amounts look right at ½× and 2×. Then pick "I know my way around" on the gather screen and step through the quick steps too. With an altitude picker, look at both altitudes.
   - **Stop every timer you started before you move on.** Timers run in the page, not the dev server, so stopping the server doesn't stop them: a forgotten one beeps in the browser pane until someone dismisses it. Tap the timer bar's ✕ (Cancel timer). If it already rang, tap "Got it" on the alert first. Then check that `localStorage['timers.v1']` is `[]`, so nothing starts ringing when the page next opens.
4. **Ship**: commit on a branch, push, and open a PR. Then merge it yourself (`gh pr merge --squash --delete-branch`). The user approved the breakdown in stage 4, and merging to `main` deploys the site to GitHub Pages through `.github/workflows/deploy.yml`. Don't merge if you have a serious concern about the recipe: something on it may be unsafe (an undercooked meat, a canning shortcut), an amount looks wrong for what it makes, or a check failed. In that case leave the PR open and tell the user why.
5. **Confirm the deploy**: watch the Pages run for the merge commit (`gh run watch`) and report the live URL, `https://recipes.ryangano.com/recipe/<slug>`.

**Done when** tests and the build pass, every cook-mode screen of the new recipe has been viewed on the phone viewport, and the PR is merged and deployed, or left open with the concern explained to the user.
