# Gano Family Recipe Box

Family recipes, made easy to cook from a phone.

**Live site:** https://recipes.ryangano.com/

## What it does

- **Recipe box**: index cards in a wooden box, with category tabs and search by name or ingredient.
- **Recipe card**: the classic ingredients and directions. It has a ½× / 1× / 2× / 3× batch scaler and checkboxes you can tick as you go.
- **Cook mode**: one big step per screen, with that step's ingredient amounts.
  - **Changing steps**: tap the big Next / Back buttons, swipe, use the arrow keys, tap the progress bar, or use the step list.
  - **Voice control (🎤)**: say "next", "back", "repeat", "ingredients", "start timer" or "stop".
    - Works in Chrome on Android and Safari on iPhone. The first tap on 🎤 asks for the microphone. If that fails, a help panel explains how to fix it on that phone, with a Try again button. In Edge or Samsung Internet on Android, the panel offers to open the same step in Chrome.
    - **Listen when I start cooking**, at `/settings` (off by default), turns the 🎤 on by itself in cook mode. It stops when the page is hidden, on the "All done" screen, or when the 🎤 is tapped off, which lasts until the cook leaves the recipe. While it's on, "next", "back", "repeat" and "ingredients" only count when said on their own, so "be right back" doesn't turn the page. If the phone won't start the mic without a tap, the next tap anywhere starts it.
  - **Read aloud (🔊)**: reads each step out as you reach it.
  - **Timers**: start one from a step. Timers keep running as you move between steps and survive a page reload. A range like "20–25 min" chimes at 20 to check and rings at 25. The "time's up" alert lets you add 1 or 5 more minutes.
  - **Checklists**: you can tap off things that must be added in order, such as the milk added in thirds.
  - **Notices for long waits**: a running timer of an hour or more (a bulk rise, an overnight proof) offers "Also send a notice to this phone". The sharing API sends a push when it's time to check and when time's up, so the page can be closed. Cancel or pause the timer and the notice goes with it.
  - **Recipes over days**: the Sourdough Starter counts its days, logs each feeding ("how much did it rise?"), sends a daily reminder at the cook's time (or adds one to their calendar), and from day 7 asks whether it's ready, then points to the First Sourdough Loaf. The log lives on the phone. Reminders ride on the browser's push subscription through `/api/reminders` on the sharing API, so no name is needed. On iPhone, pushes need the site on the Home Screen; the calendar file works anywhere.
  - **What do you see?**: a step can ask what the food looks or smells like (`Step.check`). The cook taps what matches and gets what it means and what to do next. The Sourdough Starter asks about its look, rise, smell and texture every day; the same answer can mean something else on day 3 than on day 12, and mold stops the feeding and offers to start over. It also says what to expect each day.
  - **"While you wait"**: steps marked this way, like making the coating, are done while something bakes.
  - **Pick up where you left off**: the site remembers which step you were on.
  - **Text size (Aa)**: switches between three sizes.
- **Family photos**: under every recipe, and on the "All done" screen in cook mode, "Made this? Share a photo" lets anyone send a photo of how theirs turned out. It goes to Ryan at `/admin` first and shows on the recipe (and its box card) once approved. The photos live on the sharing API, not in this repo. Before Ryan sees a photo, the API turns away adult content, pictures that are mostly words, and photos already sent. The sender is told why, and `/admin` lists each one turned away with its reason, never the image.
- **New recipe notices**: at `/settings` (⚙︎ Settings on the lid), anyone can turn on a push for new recipes on that phone or browser. No name is needed. When a deploy finishes, `deploy.yml` asks the sharing API to look at the live `/recipes.json`; it pushes any recipe it hasn't seen before, however it was added. Several added at once share one notice, and changes to a recipe send none. On iPhone, pushes need the site on the Home Screen.
- **Pre-approved people**: on a recipe's review page or a photo at `/admin`, Ryan can tick "Pre-approve" for the person who sent it. Their next recipes, changes and photos go up without waiting for him: they still review their own draft, photos are still screened, and the recipe checks still have to pass. A recipe the agent flagged for food safety still waits for him. The review screen tells them when it goes straight to the site, and when this one goes to him first. He gets a notice each time. `/admin` lists who is pre-approved, with a way to stop, and the photos that are up, with a way to take one down. It covers the phone or browser they sent from, not the name.
- **Link previews**: a shared recipe link shows that recipe's name, its first photo, and its story (or who it's from and what it makes) in texts and chat apps. The build writes a page per recipe at `recipe/<slug>.html` for this (`src/lib/linkPreview.ts`).
- **Use another device**: at `/settings` or on My recipes, "Show a code" gives a QR code and a typed code that work once, for 10 minutes. The other phone opens `/move/<code>` (or types it at `/move`), sees whose recipes they are, and adds them. Both devices then have the same recipes, meals and pre-approval; favorites and starter logs are copied once. A phone that already sent something in has its recipes combined with the others. Each device has its own key, so one can be signed out. An iPhone Home Screen app keeps its own storage, so type the code there. If the old phone is gone, Ryan makes a 24-hour code under "Someone lost their phone?" at `/admin`.
- **Screen stays on**: the site keeps the phone screen awake whenever it is open. Turn this off at `/settings`.

## Meals

A meal is several dishes served together ("Taco Night"). The **Meals** tab lists each one by name and cuisine, and appears once there is a meal in the box. A meal's page lists its dishes. A dish with a recipe in the box and a store-bought stand-in lets the cook pick "Make your own" or "Store-bought", and the phone remembers the pick.

Anyone can add a meal at `/share`, next to adding a recipe. They name its dishes, then sort out each one in any order: a recipe in the box, a new recipe, something to buy, or either. New recipes go through the usual questions and review. Once every dish is ready they add the cuisine, what to start first and up to 3 photos of the whole meal, check the draft, and send it to Ryan. The meal goes in after its last recipe does. A meal's page also takes family photos, like a recipe's. The plan is in [docs/add-a-meal](docs/add-a-meal/PROPOSAL.md).

To add one in Claude Code, run `/add-meal`. It works through every new recipe in the meal the way `/add-recipe` does, then adds the meal. Meals live in `src/api/meals/` and are served from `/meals.json`, the same way as recipes.

## Adding a recipe

In Claude Code, run `/add-recipe` (or just say "add a recipe") and give it a photo or the text. It asks about anything unclear, proposes the step-by-step breakdown and any new cook-mode features, and adds the recipe after you approve.

The recipes live in `src/api/recipes/`, but they aren't bundled into the app: the build writes them to `/recipes.json`, and the page fetches that file. A page that's already open picks up a new or changed recipe the next time it comes back into view, with no refresh. `/version.json` names the live app code, so the refresh prompt only appears when the code changes. Everything else gets recipes through `src/api/index.ts`, so swapping in a real database later means changing only that file.

### A recipe based on another

Anyone can add one from "Make your own version" on a recipe's card, or at `/share/version`: they pick the recipe, tap or write what's different, and the agent drafts it (`src/components/share/VersionStart.tsx`, `src/lib/share/version.ts`).

Garlic Parmesan Butter Rolls is Buttery Rolls with a few changes, so its file holds only the changes: `basedOn(butteryRolls, { ... })` (`src/api/basedOn.ts`). A fix to a shared step in Buttery Rolls shows in both. Where the variation has its own words, it keeps them. Each card links to the other, and the variation's card marks what's different. When someone asks for a change to the first recipe, their review and Ryan's both show what it does to each variation: what changes there too, and what stays in its own words (`src/lib/share/reach.ts`). The sender can have the change worked into those parts as well; the agent drafts it (`alsoChange`), they check it, and both recipes are published together. A change that removes something a variation needs fails the review's checks and the tests.

## Development

```
npm install
npm run dev      # http://localhost:5173/
npm test         # recipe consistency checks + unit tests
npm run build
```

Every push to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.
