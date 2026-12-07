# Proposal: family members add their own recipes

Anyone with the link can send in a recipe as photos or typed text. The recipe agent asks them the
same new-cook questions `/add-recipe` asks you, builds a draft cook-mode breakdown, and lets them
check it. You review the draft and publish it. The flow copies Build My App: a name and a browser
token instead of accounts, a scheduled agent that the API wakes on demand, and an `/admin` page
behind Microsoft sign-in.

Live mockups: [mockups.html](mockups.html) (open it from the dev server at
`/docs/share-a-recipe/mockups.html`). Screenshots are below.

## How a submission moves

```
sent ─► reading ─► check-reading ─► thinking ◄─► questions ─► drafting ─► review ◄─► revising
 (you)   (agent)     (owner)        (agent)      (owner)      (agent)    (owner)    (agent)
                                                                            │
                        sent-back (admin note) ◄──── approval (admin) ◄─────┘
                                                        │
                                       publishing ─► live          declined / withdrawn
                                                      │
                                                      └─► change requested ─► revising ─► review ─► …
```

As in Build My App, the stage records whose turn it is, so moves can't cross. A change to a live
recipe goes back through the same review and approval as a new one.

## The screens

### Submitter (phone)

| | |
|---|---|
| ![](img/01-entry.jpg) | **1. Entry point.** A dashed "＋ Add your family's recipe" card at the top of the box. Recipes in progress show under "My recipes" with a badge such as *Needs you*. Live submissions show "Shared by Jo" on the recipe card (not as a stamp: stamps are kept for what makes a recipe unusual). |
| ![](img/02-start.jpg) | **2. Start.** Title, whose recipe it is (`from`), your name (`sharedBy`), an optional line of story, then **Take photos** or **Type it in**. |
| ![](img/03-photos.jpg) | **3. Photos.** Add as many pages of the card as needed, plus an optional photo of the finished dish. The phone shrinks each photo to about 1600 px before upload. Typing gets one big text box instead. |
| ![](img/04-check-reading.jpg) | **4. Check our reading.** This step is new compared with `/add-recipe`. The agent's word-for-word transcript appears in handwriting, with the parts it couldn't read highlighted and offered as tap-to-pick guesses. The submitter fixes what the agent misread before anything is built on it. Typed recipes skip this step. |
| ![](img/05-questions.jpg) | **5. Questions.** These are stage 2 of the skill. Each question is worded the way a new cook would ask it, with the agent's best guess first, a "Something else…" option, and an "I don't know, leave it out" link. The agent may come back with a second round. |
| ![](img/06-review-steps.jpg) | **6. Review the steps.** The stage 4 proposal in plain words: one row per screen with its features as tags, each marked "Looks right ✓" or "✎" with a note. Under it, "We filled these in, right?" lists the answers taken from general cooking knowledge. **Ask for changes** sends the notes to the agent. **Send to Ryan** sends the draft to you. |
| ![](img/07-draft-cook-mode.jpg) | **7. Try it in cook mode.** The site's real cook mode renders the draft, with a DRAFT ribbon and a "✎ Something's off here" button that attaches a note to that step. |
| ![](img/08-sent-my-recipes.jpg) | **8. Sent, and My recipes.** A progress track (Sent → Check → Questions → Review → Ryan's OK → In the box), an optional push notification, and a list of every recipe this person has sent with its status. |
| ![](img/11-live.jpg) | **11. It's in the box.** Their card with its stamp, plus Open, Share the link, and Add another. |

### Admin

| | |
|---|---|
| ![](img/09-admin-inbox.jpg) | **9. Recipe inbox** at `/admin`. Sections for *Ready for you*, *In progress* (with what each recipe is waiting on) and *Done*. Flags such as a food-safety concern show here. |

![](img/10-admin-review.jpg)

**10. Review desk.** The left column shows the original photos, the transcript, the full Q&A and
the change history. The middle column renders the draft with the real components (cook mode,
recipe card and box card, at ½×, 1× and 2×), so you see exactly what will ship. The right column
holds the automatic checks, the agent's **private** notes (which the submitter never sees), and
editable card details (slug, category, from, yield). Three actions:

- **Make it live**: publishes the draft exactly as you see it.
- **Send back with a note**: the agent revises, and the submitter reviews again if anything they'd notice changed.
- **Decline**: an optional reason goes to the submitter ("Already in the box!").

## How it works under the hood

**1. The draft is a `Recipe` object, not prose.** The agent's output at the design stage is JSON
that matches `src/api/types.ts`. That makes screens 6, 7 and 10 cheap to build: they feed the
draft to the existing `RecipeCard` and `CookMode`. The consistency checks now in
`recipes.test.ts` move into a `validateRecipe()` function, which runs in the browser on every
draft and again before publishing.

**2. Backend: add it to the Build My App API.** Its rule is one API for everything. It already
has user tokens, the word filter, rate limits, Microsoft admin sign-in, Web Push and the agent
waker. Add a `recipe_submissions` table, photo storage next to its database, and these endpoints:

- owner: `POST /api/recipes/submissions`, `GET /api/recipes/mine`, `…/{id}/answers`, `…/{id}/review`
- agent: `…/queue`, `…/{id}/transcript`, `…/{id}/questions`, `…/{id}/draft`
- admin: `…/{id}/approve`, `…/{id}/send-back`, `…/{id}/decline`

The recipe site stays static on Pages and calls this API at a URL set at build time.

**3. Agent: a second cloud routine, "Recipe Box agent".** Its environment reaches this repo, and
it follows a runbook (`agent/RECIPE-AGENT.md`) built from the `/add-recipe` skill, with the stages
split at each hand-off: transcribe, clarify, design, revise. It holds two rules the skill doesn't
need:

- **Submissions never add cook-mode features.** When the agent spots one (a meat-rest timer, a
  candy-thermometer target), it goes in the private notes. You can build it later with
  `/add-recipe`.
- **The agent flags food-safety problems privately** (canning shortcuts, undercooked meat) and
  checks for copyright, for example a recipe copied from a cookbook or website.

**4. Publishing is mechanical, with no agent in the loop.** **Make it live** sends a
`repository_dispatch`. A workflow runs `scripts/import-submission.mjs`, which writes
`src/api/recipes/<slug>.ts` from the approved JSON, adds it to `allRecipes`, and copies the chosen
photos into `public/photos/`. The workflow then runs `npm test` and `npm run build`, commits to
`main`, and the normal deploy runs. What you approved is byte-for-byte what ships, and it goes
live in about two minutes. The API watches the workflow and marks the recipe live, then notifies
the submitter.

**5. New fields:** `sharedBy?: string` on `Recipe`, shown as a "Shared by" line on the recipe card.

**6. Routes** are real paths, never `#`:

| Path | Screen |
|---|---|
| `/share` | start (screens 2 and 3) |
| `/share/<id>` | the submission's current step (4, 5, 6 or 8) |
| `/share/<id>/cook/<n>` | draft cook mode (7) |
| `/mine` | my recipes |
| `/admin` | recipe inbox (9) |
| `/admin/<id>` | review desk (10) |

## Build order (one PR each)

1. Move the recipe checks into `validateRecipe()`, add `sharedBy`, and let `RecipeCard`/`CookMode` render a draft object passed in directly.
2. API: submissions table, owner endpoints, photo upload, and the submitter screens through "Sent", with the stages advanced by hand.
3. Agent runbook and routine: transcribe, questions, draft, revise.
4. Admin inbox and review desk, approve/send-back/decline, push notifications.
5. The publish workflow and import script, plus marking the recipe live.
6. Change requests on live recipes: the Ask for a change button, the agent revising from the live recipe, the changed-screens review, and the What changed tab for you.

## Decided

- **Anyone with the link can submit** (decided 2026-12-07), as in Build My App: no accounts and
  no invite code, just a name and a browser token. Nothing reaches the site without your
  approval. The Build My App protections carry over: the word filter, rate limits on new
  submissions per address and on writes per user, and a cap of 3 recipes in progress and 20 in
  all per person. Photo uploads also get a size and count cap: 8 photos, each at most 2 MB after
  the phone shrinks it.

- **Card photos stay off the recipe unless you tick the box** (decided 2026-12-07). On the
  review desk, "Put the card photos on the recipe too" starts unticked. The photos are still
  kept with the submission, so you can compare them with the draft. The submitter's
  finished-dish photo, if they sent one, starts ticked.

- **Submitters can ask for changes to their own live recipes, through the same review**
  (decided 2026-12-07). Only the person who sent the recipe (matched by their browser token) sees
  the option. It works like this:
  - **Asking.** In "My recipes", a live recipe gets an **Ask for a change** button. The person
    says what's wrong in their own words ("It's 2 cans of soup, not 1"). They can also add
    photos, such as a better picture of the card or of the dish.
  - **Drafting.** The agent starts from the recipe as it is live in the repo, not from the old
    submission JSON, so any edits you made since publishing are kept. It may ask follow-up
    questions, then writes a new draft.
  - **The submitter's review.** Screen 6 shows only the changed screens, marked "Changed", and
    they can try the new version in cook mode as before.
  - **Your review.** The review desk gets a **What changed** tab: a side-by-side of the old and
    new recipe, screen by screen. **Make it live** replaces the recipe file. The slug stays the
    same, so old links keep working.
  - **Limits.** One open change per recipe. The agent turns down requests that are really a new
    recipe ("make it a slow-cooker version"); those go through **Add your family's recipe**.

## Open questions for you

None right now.
