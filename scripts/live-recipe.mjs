#!/usr/bin/env node
// Prints a recipe in the box as JSON, the starting point for a change to a live recipe:
//
//   node scripts/live-recipe.mjs <slug> > live.json
//
// It reads src/api/recipes on this checkout, so edits made to the file after it first went live
// are kept. Photos are left out: the publish step puts back the ones the admin chooses.
import { runnerImport } from 'vite'

const slug = process.argv[2]
if (!slug) {
  console.error('Usage: node scripts/live-recipe.mjs <slug>')
  process.exit(2)
}
const path = new URL('../src/api/recipes/index.ts', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
const { allRecipes } = (await runnerImport(path, { configFile: false, logLevel: 'silent' })).module
const recipe = allRecipes.find((r) => r.slug === slug)
if (!recipe) {
  console.error(`No recipe in the box has the slug ${slug}.`)
  process.exit(1)
}
const { photos: _photos, ...rest } = recipe
console.log(JSON.stringify(rest, null, 2))
