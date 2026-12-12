#!/usr/bin/env node
// Adds a recipe the admin approved through "Share a recipe" to the box, exactly as reviewed.
//
//   node scripts/import-submission.mjs <submission.json> [--root <dir>]
//
// <submission.json> is what the API serves at /api/recipes/publish/<id> while the recipe is
// publishing: { id, slug, replaces, sharedBy, recipe, photos: [{ url, role }] }.
//
// It writes src/api/recipes/<slug>.ts, adds it to allRecipes in src/api/recipes/index.ts, and
// downloads the chosen photos to public/photos/<slug>-dish.jpg and <slug>-card-<n>.jpg.
// A slug already in the box is refused unless `replaces` names it (a change to a live recipe),
// in which case the file and its imported photos are replaced and the index is left alone.
// A change drafted before recipes had quickSteps keeps the live recipe's quick steps; the
// recipe checks in npm test still have to pass on the result.
// Build My App's publish-recipe.yml runs this, then npm test and npm run build.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const args = process.argv.slice(2)
const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--root')
const root = resolve(args.includes('--root') ? args[args.indexOf('--root') + 1] : fileURLToPath(new URL('..', import.meta.url)))
if (!file) fail('Usage: node scripts/import-submission.mjs <submission.json> [--root <dir>]')

const submission = JSON.parse(readFileSync(file, 'utf8'))
const { slug, replaces, sharedBy, recipe: draft, photos = [] } = submission
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
if (typeof slug !== 'string' || !SLUG.test(slug)) fail(`Not a URL-safe slug: ${JSON.stringify(slug)}`)
if (replaces != null && replaces !== slug) fail(`A change must keep the live slug: ${replaces} → ${slug}`)
if (!draft || typeof draft !== 'object' || Array.isArray(draft)) fail('The submission has no recipe.')
if (typeof sharedBy !== 'string' || !sharedBy.trim()) fail('The submission has no sharedBy name.')
if (!Array.isArray(photos) || photos.some((p) => !p || typeof p.url !== 'string' || (p.role !== 'dish' && p.role !== 'card'))) fail('Bad photo list.')

const recipesDir = join(root, 'src', 'api', 'recipes')
const indexPath = join(recipesDir, 'index.ts')
const recipePath = join(recipesDir, `${slug}.ts`)
const photosDir = join(root, 'public', 'photos')
const index = readFileSync(indexPath, 'utf8')
const exists = existsSync(recipePath)

if (exists && !replaces) fail(`The box already has a recipe at ${slug}. Only a change to it can replace it.`)
if (!exists && replaces) fail(`${slug} isn't in the box, so there is nothing to change.`)
if (!exists && new RegExp(`slug:\\s*['"]${slug}['"]`).test(readAllRecipes())) fail(`Another recipe file already uses the slug ${slug}.`)

// A change keeps the export name the live file already has, so the index needs no edit.
const name = exists ? exportName(readFileSync(recipePath, 'utf8')) : uniqueName(camel(slug), index)

// Photos: the dish first, then the card pages, named after the slug. A change clears the old ones.
mkdirSync(photosDir, { recursive: true })
if (exists) {
  for (const f of readdirSync(photosDir)) if (new RegExp(`^${slug}-(dish|card-\\d+)\\.jpg$`).test(f)) rmSync(join(photosDir, f))
}
const ordered = [...photos.filter((p) => p.role === 'dish'), ...photos.filter((p) => p.role === 'card')]
const cards = ordered.filter((p) => p.role === 'card').length
const recipePhotos = []
let card = 0
for (const p of ordered) {
  const what = p.role === 'dish' ? 'dish' : `card-${++card}`
  const response = await fetch(p.url, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) fail(`Couldn't download a photo (${response.status}): ${p.url}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) fail(`Not a JPEG: ${p.url}`)
  writeFileSync(join(photosDir, `${slug}-${what}.jpg`), bytes)
  const caption = p.role === 'dish' ? 'The finished dish' : cards === 1 ? 'The original card' : `The original card, page ${card}`
  recipePhotos.push({ src: `photos/${slug}-${what}.jpg`, caption })
}

// Field order follows the hand-written recipes; anything else keeps the draft's order after them.
const ORDER = ['slug', 'title', 'from', 'sharedBy', 'story', 'category', 'tags', 'yield', 'prepMinutes', 'cookMinutes', 'waitTime', 'stamps', 'sections', 'equipment', 'choices', 'ingredients', 'steps', 'quickSteps', 'goesWith', 'notes', 'photos']
const { photos: _drop, ...rest } = draft
if (exists && !draft.quickSteps?.length) {
  const live = Object.values((await runnerImport(recipePath, { configFile: false, logLevel: 'silent' })).module).find((v) => v && typeof v === 'object' && v.slug === slug)
  if (live?.quickSteps?.length) rest.quickSteps = live.quickSteps
}
const merged = { ...rest, slug, sharedBy: sharedBy.trim(), ...(recipePhotos.length ? { photos: recipePhotos } : {}) }
const recipe = Object.fromEntries([...ORDER.filter((k) => k in merged).map((k) => [k, merged[k]]), ...Object.entries(merged).filter(([k]) => !ORDER.includes(k))])

writeFileSync(recipePath, `import type { Recipe } from '../types';\n\n/** Shared by ${oneLine(sharedBy)} through "Share a recipe". */\nexport const ${name}: Recipe = ${literal(recipe, 0)};\n`)

if (!exists) {
  const imports = index.match(/^import \{ \w+ \} from '\.\/[\w-]+';(?=\r?$)/gm) ?? []
  const line = `import { ${name} } from './${slug}';`
  const sorted = [...imports, line].sort((a, b) => a.split("'")[1].localeCompare(b.split("'")[1]))
  const after = sorted[sorted.indexOf(line) - 1]
  const eol = index.includes('\r\n') ? '\r\n' : '\n'
  let next = after ? index.replace(`${after}${eol}`, `${after}${eol}${line}${eol}`) : index.replace(/^(import type .*\r?\n)/m, `$1${line}${eol}`)
  next = next.replace(/(export const allRecipes: Recipe\[\] = \[)([\s\S]*?)(\];)/, (_, open, body, close) => `${open}${body.trimEnd().replace(/,$/, '')}, ${name}${close}`)
  if (!next.includes(line) || !new RegExp(`allRecipes: Recipe\\[\\] = \\[[^\\]]*\\b${name}\\b`).test(next)) fail('Could not add the recipe to src/api/recipes/index.ts.')
  writeFileSync(indexPath, next)
}

console.log(`${exists ? 'Updated' : 'Added'} ${slug} (${name}) with ${recipePhotos.length} photo${recipePhotos.length === 1 ? '' : 's'}.`)

/** A value as TypeScript source in the style of the hand-written recipes: short values on one line. */
function literal(value, indent, lead = 0) {
  const flat = inline(value)
  if (flat.length + indent + lead <= 110 || typeof value !== 'object' || value === null) return flat
  const pad = ' '.repeat(indent + 2)
  const end = ' '.repeat(indent)
  if (Array.isArray(value)) return `[\n${value.map((v) => `${pad}${literal(v, indent + 2)},`).join('\n')}\n${end}]`
  const entries = Object.entries(value).filter(([, v]) => v !== undefined)
  return `{\n${entries.map(([k, v]) => `${pad}${key(k)}: ${literal(v, indent + 2, key(k).length + 2)},`).join('\n')}\n${end}}`
}

function inline(value) {
  if (value === null) return 'null'
  if (typeof value === 'string') return quote(value)
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail(`Not a finite number: ${value}`)
    return String(value)
  }
  if (typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`
  if (typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined)
    return entries.length ? `{ ${entries.map(([k, v]) => `${key(k)}: ${inline(v)}`).join(', ')} }` : '{}'
  }
  fail(`Can't write a ${typeof value} into a recipe.`)
}

function key(k) {
  return /^[A-Za-z_$][\w$]*$/.test(k) ? k : quote(k)
}

function quote(s) {
  return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, '\\n').replace(/[\u0000-\u001f\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}'`
}

function oneLine(s) {
  return s.replace(/\s+/g, ' ').replace(/\*\//g, '* /').trim()
}

function camel(s) {
  const name = s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase())
  return /^[0-9]/.test(name) ? `recipe${name[0].toUpperCase()}${name.slice(1)}` : name
}

function uniqueName(base, source) {
  let name = base
  for (let n = 2; new RegExp(`\\b${name}\\b`).test(source); n++) name = `${base}${n}`
  return name
}

function exportName(source) {
  const match = source.match(/export const (\w+)\s*(?::\s*Recipe)?\s*=/)
  if (!match) fail(`Can't find the recipe export in ${slug}.ts.`)
  return match[1]
}

function readAllRecipes() {
  return readdirSync(recipesDir).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(join(recipesDir, f), 'utf8')).join('\n')
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
