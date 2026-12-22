# Proposal: family members add their own meals

Clickable mockup: [mockups.html](mockups.html) (on the dev server at `/docs/add-a-meal/mockups.html`).
It builds on [Share a recipe](../share-a-recipe/PROPOSAL.md) and follows the same rules as the
`/add-meal` skill.

## The idea

**The meal is a saved checklist of dishes.** You name the meal and list its dishes in one short
sitting. After that, each dish is sorted out on its own, in any order, over any number of days.
The meal's page always offers one next thing to do.

| Considered | Why not |
|---|---|
| One long wizard for the whole meal | Every new recipe waits on us two or three times (reading, questions, draft). Nobody finishes that in one go on a phone. |
| Recipes first, then put them in a meal | People think "Taco Night", not four separate cards. They'd have to remember to come back days later. |
| **A checklist (chosen)** | Works in any order, survives interruptions, and uses the time we spend reading one card to collect the next. |

## How it goes

1. **Recipe or meal?** `/share` asks this first. The Meals tab gets its own blank card that goes straight to the meal.
2. **Name it and list the dishes.** Names only. The meal is saved on the server at "Start the meal".
3. **Sort out each dish:** *We make it*, *We buy it* or *Either*.
   - Homemade: use a matching recipe from the box, pick one they've already sent in, or add a new one.
   - Store-bought: say what to pick up.
4. **New recipes use today's flow** (photos or typing, check our reading, questions, review), with "For Taco Night" at the top. Whose recipe and the sender's name carry over from the meal. After each send, the screen offers the next dish.
5. **Bring it together**, once every dish is ready: cuisine, what to start first, story, up to 3 photos of the whole meal. Once the meal is in the box, anyone can add a photo of theirs from its page, as with a recipe. The agent turns that into the meal's notes, checks that the amounts match, and may ask a question.
6. **Check the meal page**, then send it to Ryan.

**Recipe first** works too: a recipe's Sent and In the box screens offer "Start a meal with this" or "Add it to a meal I've begun".

## Rules

- A meal needs at least two dishes, and at least one with a recipe, as `validateMeal` says today.
- A dish is *ready* when it's store-bought with something to buy, uses a recipe in the box, or its new recipe has been sent to Ryan. *Either* needs both halves.
- Each recipe goes in the box when Ryan OKs it. It doesn't wait for the meal.
- The meal goes in last, after all its recipes. Ryan can OK it early and it waits.
- If a recipe is declined, stopped or deleted, its dish goes back to "Pick another way". The rest of the meal is untouched.
- Taking a dish off a meal, or stopping the meal, never deletes a recipe.
- Pre-approved senders skip Ryan for meals too, unless a recipe in it is held for a food-safety flag.
- A live meal can be changed from the same page, through the same review.
- As with recipes, a meal belongs to the phone that started it.

## What has to change

**Limits.** A sender can have 3 recipes in progress and 20 in all, so one meal could lock them out. Proposed:
a meal and its new recipes together use one of the 3 places; up to 12 dishes and 6 new recipes per meal;
40 recipes in all.

**API (build-my-app).** A meals table with its dishes, each linked to a submission or a live slug. Stages:
`building → thinking ⇄ questions → review ⇄ revising → approval → publishing → live`, plus declined and
withdrawn. Owner, agent and admin endpoints beside the recipe ones. The publish queue holds an approved
meal until its recipes are live.

**Notices.** When several recipes in a meal need the sender, one notice covers them and opens the meal.

**Agent.** `RECIPE-AGENT.md` gains the meal pass: write the notes, compare yields, suggest an order.
It can't add a cuisine, so a missing one goes in the notes for Ryan.

**Publishing.** An importer writes `src/api/meals/<slug>.ts` and adds it to `allMeals`, then the usual tests and build run.

**Site.** Routes `/share/recipe`, `/share/meal`, `/share/meal/<id>` and `/admin/meal/<id>`. `/share` becomes the
question. "My recipes" becomes "My recipes and meals", with a meal's recipes listed under it.

## Build order

1. API: meals, limits, and linking recipes to dishes.
2. Site: the question, the meal's page, sorting out a dish, and the links from the recipe flow.
3. The agent's meal pass, "Bring it together" and the meal review.
4. Admin review, the importer and the publish queue.
5. Changes to a live meal, and grouped notices.

The entry points stay hidden until step 4 works, so nobody can start a meal that can't be finished.

## Not in this version

- Asking someone else to add one dish ("Grandma, can you send your salsa?").
- One photo that holds several recipes. Each dish takes its own photos.
