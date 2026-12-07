#!/usr/bin/env node
// Checks a recipe draft the way the site's tests and the publish step do, before the agent posts it.
//
//   node scripts/validate-draft.mjs <draft.json> [--replaces <slug>]
//
// <draft.json> is either the body for `agent/api.mjs draft` ({ recipe, ... }) or a bare Recipe.
// --replaces names the live recipe a change replaces, so its own slug doesn't count as a clash.
// Prints each problem and exits 1, or prints "ok" and exits 0.
import { readFileSync } from 'node:fs'
import { runnerImport } from 'vite'

const args = process.argv.slice(2)
const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--replaces')
const replaces = args[args.indexOf('--replaces') + 1] ?? null
if (!file || (args.includes('--replaces') && !replaces)) {
  console.error('Usage: node scripts/validate-draft.mjs <draft.json> [--replaces <slug>]')
  process.exit(2)
}

let recipe
try {
  const body = JSON.parse(readFileSync(file, 'utf8'))
  recipe = body && typeof body === 'object' && 'recipe' in body ? body.recipe : body
} catch (error) {
  console.error(`Could not read ${file}: ${error.message}`)
  process.exit(1)
}

const root = new URL('..', import.meta.url)
const load = async (path) => (await runnerImport(new URL(path, root).pathname.replace(/^\/(\w:)/, '$1'), { configFile: false, logLevel: 'silent' })).module
const { validateRecipe } = await load('src/lib/validate.ts')
const { allRecipes } = await load('src/api/recipes/index.ts')

const problems = shapeProblems(recipe)
if (!problems.length) {
  const box = allRecipes.filter((r) => r.slug !== replaces)
  problems.push(...validateRecipe(recipe, box))
}

if (problems.length) {
  for (const p of problems) console.log(`- ${p}`)
  process.exit(1)
}
console.log('ok')

/** What validateRecipe assumes is there, so a malformed draft reports a problem instead of crashing. */
function shapeProblems(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['The draft is not a recipe object.']
  const out = []
  for (const key of ['slug', 'title', 'category']) if (typeof r[key] !== 'string') out.push(`"${key}" must be a string.`)
  for (const key of ['sections', 'ingredients', 'steps']) if (!Array.isArray(r[key])) out.push(`"${key}" must be a list.`)
  if (!r.yield || typeof r.yield.amount !== 'number' || typeof r.yield.unit !== 'string') out.push('"yield" needs a number "amount" and a "unit".')
  return out
}
