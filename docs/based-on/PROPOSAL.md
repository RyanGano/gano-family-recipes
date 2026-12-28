# Proposal: a recipe based on another recipe

Clickable mockup: [mockups.html](mockups.html) (on the dev server at `/docs/based-on/mockups.html`).
It builds on [Share a recipe](../share-a-recipe/PROPOSAL.md).

## The idea

**A based-on recipe stores only what's different.** Garlic Parmesan Butter Rolls keeps its extra
ingredients and its own steps, and takes everything else from Buttery Rolls. A better way to shape
the rolls is written once and shows in both.

| Considered | Why not |
|---|---|
| Copy the recipe and show a link | The copies drift apart, which is the problem we have now. |
| A choice on Buttery Rolls ("Plain or garlic?") | One card, one title, one photo. It couldn't be found, shared or put in a meal by its own name. |
| **Store the differences (chosen)** | Its own card, and one place to fix what they share. |

## How it goes

1. **Start** from "Like one in the box, with changes" on `/share`, or "Make your own version" on a recipe's card.
2. **Pick** the recipe, then **name** the new one.
3. **Say what's different.** Tap an ingredient to change it or leave it out, add one, or put a note on a step. Or describe it, or paste a recipe.
4. **The agent writes it up** and asks only about the changes, if anything.
5. **Check just the changes**, then send it to Ryan.

The finished card says "Based on Buttery Rolls" and marks its own lines. Buttery Rolls says "Also made as Garlic Parmesan Butter Rolls".

## When the first recipe changes

- A part the other recipe shares changes in both. The review names every recipe it reaches.
- A part the other recipe has in its own words stays as it is, unless the person making the change picks "work it in" or "use the new words there too". If nobody picks, it stays.
- This works part by part within a step. Garlic Parmesan has its own rising time, but a better tip on that step still reaches it.
- Changing Garlic Parmesan never changes Buttery Rolls.
- Anyone can see the link. Changing a recipe stays with whoever sent it, and with Ryan, as today.

## Rules

- One level only: a recipe can't be based on a recipe that is itself based on another.
- Title, sender, story, photos, source and `from` are never taken from the first recipe.
- If a change to the first recipe removes something the other one needs, the checks fail before it goes live.
- To take a first recipe out of the box, its based-on recipes are written out in full first.
- Someone's saved checkmarks and place in cook mode keep working, since step ids don't change.

## The two rolls today

Compared field by field, Garlic Parmesan shares all 8 of the dough ingredients. Of its 24 steps, 12 are
identical, 8 differ in some part and 4 are new. Of its 7 quick steps, 2 are identical, 4 differ and 1 is new.
It drops one ingredient, the brushing butter.

Linking them must not change what either card says. A test will compare the linked Garlic Parmesan
recipe with the one in the box now, and they must match exactly. Then its note "The dough is based on
the Buttery Rolls in this box" goes, since the card says so itself.

## What has to change

**Site.** `garlic-parmesan-butter-rolls.ts` becomes `basedOn: 'buttery-rolls'` plus its changes. The full
recipe is put together when `recipes.json` is built, so cook mode, scaling, printing, search and meals
need no changes. New: the link lines on both cards, the yellow marks, the picker, the "What's different" page
and the shorter review.

**API (build-my-app).** A submission remembers which recipe it's based on and the changes the sender
tapped. The publish step gets the differences as well as the full draft.

**Agent and importer.** The runbook gains based-on drafts, and a check for based-on recipes whenever
a first recipe changes. The importer writes the differences, never a full copy.

## Build order

1. **Done.** Site: store the differences, put the full recipe together, link the two rolls, and show the link on both cards.
2. **Done.** Changes to a first recipe: the sender's and Ryan's reviews name every recipe the change reaches, what stays in its own words, and whether it fits. For each part with its own words, the sender can leave it, work the change in, or make it the same. The pick goes to the agent as a note, the next draft carries both recipes' changes (`alsoChange`), and they publish together. A pre-approved sender can pick only for recipes they shared, since Ryan wouldn't see it first.
3. **Done.** API: a submission remembers the first recipe (`basedOn`). What the sender tapped is written out as its text.
4. **Done.** Agent and importer, for new based-on recipes. A draft carries the first recipe as it was when written (`baseThen`), so a later update to the first recipe isn't undone when the draft goes in.
5. **Done.** Site: the picker, the "What's different" page and the shorter review, for the sender and at `/admin`. A dish of a meal can't be started this way yet.

Step 1 is useful by itself: the two rolls are linked and share fixes as soon as it's live.
