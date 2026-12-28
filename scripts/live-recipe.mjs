#!/usr/bin/env node
// Prints a recipe in the box as JSON, the starting point for a change to a live recipe:
//
//   node scripts/live-recipe.mjs <slug> > live.json
//
//   node scripts/live-recipe.mjs <slug> --new-version > draft-recipe.json
//
// starts a new recipe based on that one: everything they share, with "slug" and "title" to fill in.
// A recipe based on another comes with `baseThen`, the first recipe as it is now. Keep it on the draft.
//
// It reads src/api/recipes on this checkout, so edits made to the file after it first went live
// are kept. Photos are left out: the publish step puts back the ones the admin chooses.
import { runnerImport } from 'vite'

const slug = process.argv[2]
if (!slug) {
  console.error('Usage: node scripts/live-recipe.mjs <slug> [--new-version]')
  process.exit(2)
}
const load = async (file) => (await runnerImport(new URL(`../src/api/${file}`, import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), { configFile: false, logLevel: 'silent' })).module
const { allRecipes } = await load('recipes/index.ts')
const recipe = allRecipes.find((r) => r.slug === slug)
if (!recipe) {
  console.error(`No recipe in the box has the slug ${slug}.`)
  process.exit(1)
}
const { versionOf } = await load('basedOn.ts')
if (process.argv.includes('--new-version')) {
  if (recipe.basedOn) {
    console.error(`${slug} is itself based on ${recipe.basedOn}. Base the new recipe on ${recipe.basedOn}.`)
    process.exit(1)
  }
  console.log(JSON.stringify(versionOf(recipe), null, 2))
} else {
  const { photos: _photos, ...rest } = recipe
  const first = allRecipes.find((r) => r.slug === recipe.basedOn)
  console.log(JSON.stringify(first ? { ...rest, baseThen: versionOf(first).baseThen } : rest, null, 2))
}
