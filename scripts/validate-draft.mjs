#!/usr/bin/env node
// Checks a recipe draft the way the site's tests and the publish step do, before the agent posts it.
//
//   node scripts/validate-draft.mjs <draft.json> [--replaces <slug>]
//
// <draft.json> is either the body for `agent/api.mjs draft` ({ recipe, ... }) or a bare Recipe.
// --replaces names the live recipe a change replaces, so its own slug doesn't count as a clash. It
// also checks the change against every recipe based on that one, with the draft's `alsoChange`.
//
//   node scripts/validate-draft.mjs <meal-draft.json> [--replaces <slug>] [--sent <slug>,<slug>]
//
// A body with { meal } is checked as a meal. --sent names recipes in it that aren't in the box yet.
// Prints each problem and exits 1, or prints "ok" and exits 0.
import { readFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const args = process.argv.slice(2)
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null)
const file = args.find((a, i) => !a.startsWith('--') && !['--replaces', '--sent'].includes(args[i - 1]))
const replaces = option('--replaces')
if (!file || (args.includes('--replaces') && !replaces)) {
  console.error('Usage: node scripts/validate-draft.mjs <draft.json> [--replaces <slug>]')
  process.exit(2)
}

let recipe
let meal
try {
  const body = JSON.parse(readFileSync(file, 'utf8'))
  meal = body?.meal
  recipe = body && typeof body === 'object' && 'recipe' in body ? body.recipe : body
} catch (error) {
  console.error(`Could not read ${file}: ${error.message}`)
  process.exit(1)
}

const root = new URL('..', import.meta.url)
const load = async (path) => (await runnerImport(new URL(path, root).pathname.replace(/^\/(\w:)/, '$1'), { configFile: false, logLevel: 'silent' })).module
const { allRecipes } = await load('src/api/recipes/index.ts')

const problems = meal ? mealShapeProblems(meal) : shapeProblems(recipe)
if (!problems.length && meal) {
  const { validateMeal } = await load('src/lib/validateMeal.ts')
  const { allMeals } = await load('src/api/meals/index.ts')
  const sent = (option('--sent') ?? '').split(',').filter(Boolean).map((slug) => ({ slug }))
  problems.push(...validateMeal(meal, allMeals.filter((m) => m.slug !== replaces), [...allRecipes, ...sent]))
} else if (!problems.length) {
  const { validateRecipe } = await load('src/lib/validate.ts')
  const box = allRecipes.filter((r) => r.slug !== replaces)
  problems.push(...validateRecipe(recipe, box))
  const first = allRecipes.find((r) => r.slug === recipe.basedOn)
  if (first && !recipe.baseThen) problems.push('"baseThen" is missing. Start from scripts/live-recipe.mjs, or put back the one the draft had.')
  else if (first) {
    const { basedOn, variationOf } = await load('src/api/basedOn.ts')
    try {
      basedOn(first, variationOf(recipe.baseThen, recipe))
    } catch (error) {
      problems.push(error.message)
    }
  }
  const before = allRecipes.find((r) => r.slug === replaces)
  if (before) {
    const { reachOf, variationsOf } = await load('src/lib/share/reach.ts')
    for (const r of reachOf(before, recipe, allRecipes)) problems.push(...r.problems.map((p) => `${r.recipe.slug}: ${p}`))
    const based = variationsOf(replaces, allRecipes).map((r) => r.slug)
    for (const slug of Object.keys(recipe.alsoChange ?? {})) if (!based.includes(slug)) problems.push(`"alsoChange" names "${slug}", which isn't based on ${replaces}.`)
  } else if (recipe.alsoChange) problems.push('"alsoChange" is only for a change to a live recipe (--replaces).')
}

if (problems.length) {
  for (const p of problems) console.log(`- ${p}`)
  process.exit(1)
}
console.log('ok')

function mealShapeProblems(m) {
  const out = []
  for (const key of ['slug', 'title', 'cuisine']) if (typeof m[key] !== 'string') out.push(`"${key}" must be a string.`)
  if (!Array.isArray(m.dishes)) out.push('"dishes" must be a list.')
  if (m.notes && !(Array.isArray(m.notes) && m.notes.every((n) => typeof n === 'string'))) out.push('"notes" must be a list of sentences.')
  return out
}

/** What validateRecipe assumes is there, so a malformed draft reports a problem instead of crashing. */
function shapeProblems(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['The draft is not a recipe object.']
  const out = []
  for (const key of ['slug', 'title', 'category']) if (typeof r[key] !== 'string') out.push(`"${key}" must be a string.`)
  for (const key of ['sections', 'ingredients', 'steps']) if (!Array.isArray(r[key])) out.push(`"${key}" must be a list.`)
  if (!r.yield || typeof r.yield.amount !== 'number' || typeof r.yield.unit !== 'string') out.push('"yield" needs a number "amount" and a "unit".')
  return out
}
