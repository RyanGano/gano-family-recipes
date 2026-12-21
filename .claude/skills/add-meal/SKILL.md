---
name: add-meal
description: Add a meal to the Gano recipe box site — several recipes served together (Taco Night, Thanksgiving dinner), each made from scratch or store-bought. Works through every new recipe in the meal with the add-recipe questions and breakdown, then adds the recipes and the meal together. Use when the user says "add a meal", or hands over several recipes that are served together.
---

# Add a meal

A meal is a list of dishes. Each dish has a recipe in the box, a store-bought stand-in, or both; with both, the meal page lets the cook pick "Make your own" or "Store-bought". The data model is `Meal` and `MealDish` in [`src/api/types.ts`](../../../src/api/types.ts).

This skill runs the [`add-recipe`](../add-recipe/SKILL.md) stages over several recipes at once. Read that skill in full first: its rules for transcribing, asking, designing, and crediting books and websites all hold here. Nothing gets written before the user approves in stage 4. After that, build and ship through to the live site without asking again.

## 1. Lay out the meal

Get the meal's name and its dishes from what the user gave. If they gave only a name, ask what's in it.

Look through `src/api/recipes/` for each dish, and sort it into one of these:

- **In the box**: use the recipe that's there. If the user's version differs, ask whether to use the one in the box, change it, or add theirs as a separate recipe.
- **New recipe**: the user gave a photo or text, or will. Ask for any that are missing.
- **Store-bought only**: nothing to make (tortilla chips, a bagged salad).

A dish is something that gets served on its own or put on the table. A sauce or seasoning that goes *inside* one dish belongs to that dish's recipe, linked with `Ingredient.recipe` if it is its own recipe in the box.

Then ask with `AskUserQuestion` what only the family knows, skipping what they already said:

- The cuisine (the `Cuisine` union in `types.ts`; add one if it's missing).
- For each dish with a recipe, whether store-bought is fine too, and what to buy: the kind, the amount, a brand if it matters. Offer your best guess as an option. Some dishes should only be made; then leave `storeBought` out.
- For each dish with both, which is picked at first. Making it is the default.
- Whose meal it is, and any story behind it.
- How it comes together: what to start first, what can be made ahead, how it's served.

**Done when** every dish is sorted, every new recipe has its photo or text, and every dish with a recipe has a yes or no on store-bought.

## 2. Ask about each new recipe

Run stages 1 and 2 of `add-recipe` (transcribe, clarify) on every new recipe, one recipe at a time. Tell the user which recipe the questions are about, and put its name in each question ("Salsa: should the tomatoes be seeded?"), since the dialog may be all they see. Give each recipe its own full list of new-cook questions; a meal of four recipes gets four lists. Ask once, for the whole meal, anything with the same answer for all of them, such as who the recipes are from.

**Done when** every new recipe meets the "Done when" of `add-recipe` stage 2.

## 3. Design

Run stage 3 of `add-recipe` on every new recipe, quick steps included. Then look across the meal:

- **Yields.** Compare what the recipes make. If one is short for the number of people the others feed, say so in that dish's `note` ("Make 2 batches for 6 people").
- **Order.** Work out from the times what to start first so it's all hot together, and put it in the meal's `notes`. Use the family's order where they gave one.
- **`goesWith`.** Being in the same meal already links recipes both ways, so don't add `goesWith` for that alone.

## 4. Propose, and wait for approval

Show the meal first: title, slug, cuisine, from, story, notes, and a table of the dishes (name, recipe and whether it's new, what to buy, which is picked at first, note). Then show each new recipe's proposal as `add-recipe` stage 4 lists it, under its own heading.

Ask with `AskUserQuestion`: approve, or change something. With more than two new recipes, propose and approve them one at a time, the meal last. Loop on their changes.

**Done when** the user has approved the meal and every new recipe in it.

## 5. Build

1. Build each new recipe as `add-recipe` stage 5 says: any new features first, then `src/api/recipes/<slug>.ts` and its entry in `src/api/recipes/index.ts`.
2. Create `src/api/meals/<slug>.ts`, exporting a `Meal`, and add it to `allMeals` in `src/api/meals/index.ts`. A photo of the whole meal goes in `public/photos/` and `photos`.
3. **Verify** each new recipe as `add-recipe` stage 5 says, stopping every timer you start. Then, at the mobile viewport, open the Meals tab and `/meal/<slug>`: switch every dish between "Make your own" and "Store-bought", and open each recipe link.
4. **Ship** the recipes and the meal in one PR, so the meal never goes live with a recipe missing. Merge and confirm the deploy as `add-recipe` stage 5 says, including its reasons not to merge. Report the live URL, `https://recipes.ryangano.com/meal/<slug>`, and each new recipe's.

**Done when** tests and the build pass, the meal page and every new recipe's cook-mode screens have been viewed on the phone viewport, and the PR is merged and deployed, or left open with the concern explained to the user.
