#!/usr/bin/env node
// Adds a recipe or meal the admin approved through "Add to the box", exactly as reviewed.
//
//   node scripts/import-submission.mjs <submission.json> [--root <dir>]
//
// <submission.json> is what the API serves at /api/recipes/publish/<id> while the recipe is
// publishing: { id, slug, replaces, sharedBy, recipe, photos: [{ url, role }] }.
//
// A meal has `meal` in place of `recipe`. It goes to src/api/meals/<slug>.ts and allMeals the same
// way, with its photos at public/photos/<slug>-meal.jpg, <slug>-meal-2.jpg and so on.
//
// It writes src/api/recipes/<slug>.ts, adds it to allRecipes in src/api/recipes/index.ts, and
// downloads the chosen photos to public/photos/<slug>-dish.jpg and <slug>-card-<n>.jpg.
// A slug already in the box is refused unless `replaces` names it (a change to a live recipe),
// in which case the file and its imported photos are replaced and the index is left alone.
// A change drafted before recipes had quickSteps keeps the live recipe's quick steps; the
// recipe checks in npm test still have to pass on the result.
// A recipe based on another (src/api/basedOn.ts) is written as only what differs from it. A change
// to one stays based on the same recipe, even if the draft lost its `basedOn`.
// `baseThen` on its draft is the first recipe as it was when the draft was written: the differences are
// counted from that, so an update to the first recipe since then isn't undone.
// A change can also rewrite what such a recipe words its own way (`alsoChange` on the draft): that
// recipe's file is written again beside this one, with its photos and sharer as they were.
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
const isMeal = submission.meal != null
const kind = isMeal ? 'meal' : 'recipe'
const type = isMeal ? 'Meal' : 'Recipe'
const list = isMeal ? 'allMeals' : 'allRecipes'
const { slug, replaces, sharedBy, photos = [] } = submission
const draft = isMeal ? submission.meal : submission.recipe
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
if (typeof slug !== 'string' || !SLUG.test(slug)) fail(`Not a URL-safe slug: ${JSON.stringify(slug)}`)
if (replaces != null && replaces !== slug) fail(`A change must keep the live slug: ${replaces} → ${slug}`)
if (!draft || typeof draft !== 'object' || Array.isArray(draft)) fail(`The submission has no ${kind}.`)
if (typeof sharedBy !== 'string' || !sharedBy.trim()) fail('The submission has no sharedBy name.')
if (!Array.isArray(photos) || photos.some((p) => !p || typeof p.url !== 'string' || (p.role !== 'dish' && p.role !== 'card'))) fail('Bad photo list.')

const dir = join(root, 'src', 'api', `${kind}s`)
const indexPath = join(dir, 'index.ts')
const filePath = join(dir, `${slug}.ts`)
const photosDir = join(root, 'public', 'photos')
const index = readFileSync(indexPath, 'utf8')
const exists = existsSync(filePath)

if (exists && !replaces) fail(`The box already has a ${kind} at ${slug}. Only a change to it can replace it.`)
if (!exists && replaces) fail(`${slug} isn't in the box, so there is nothing to change.`)
if (!exists && new RegExp(`slug:\\s*['"]${slug}['"]`).test(readAll())) fail(`Another ${kind} file already uses the slug ${slug}.`)

// A change keeps the export name the live file already has, so the index needs no edit.
const name = exists ? exportName(readFileSync(filePath, 'utf8')) : uniqueName(camel(slug), index)

// Photos: the dish first, then the card pages, named after the slug. A change clears the old ones.
mkdirSync(photosDir, { recursive: true })
if (exists) {
  for (const f of readdirSync(photosDir)) if (new RegExp(`^${slug}-(${isMeal ? 'meal(-\\d+)?' : 'dish|card-\\d+'})\\.jpg$`).test(f)) rmSync(join(photosDir, f))
}
const ordered = [...photos.filter((p) => p.role === 'dish'), ...photos.filter((p) => p.role === 'card')]
const cards = ordered.filter((p) => p.role === 'card').length
const saved = []
let card = 0
for (const p of ordered) {
  const what = isMeal ? (saved.length ? `meal-${saved.length + 1}` : 'meal') : p.role === 'dish' ? 'dish' : `card-${++card}`
  const response = await fetch(p.url, { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) fail(`Couldn't download a photo (${response.status}): ${p.url}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) fail(`Not a JPEG: ${p.url}`)
  writeFileSync(join(photosDir, `${slug}-${what}.jpg`), bytes)
  const caption = isMeal ? 'The whole meal' : p.role === 'dish' ? 'The finished dish' : cards === 1 ? 'The original card' : `The original card, page ${card}`
  saved.push({ src: `photos/${slug}-${what}.jpg`, caption })
}

// Field order follows the hand-written recipes; anything else keeps the draft's order after them.
const ORDER = ['slug', 'title', 'from', 'sharedBy', 'story', 'category', 'tags', 'yield', 'prepMinutes', 'cookMinutes', 'waitTime', 'stamps', 'sections', 'equipment', 'choices', 'ingredients', 'steps', 'quickSteps', 'goesWith', 'notes', 'photos']
const MEAL_ORDER = ['slug', 'title', 'cuisine', 'from', 'sharedBy', 'story', 'dishes', 'notes', 'photos']
const order = isMeal ? MEAL_ORDER : ORDER
const { photos: _drop, alsoChange, baseThen, ...rest } = draft
const load = async (path) => (await runnerImport(path, { configFile: false, logLevel: 'silent' })).module
let live
if (!isMeal && exists) {
  live = Object.values(await load(filePath)).find((v) => v && typeof v === 'object' && v.slug === slug)
  if (!draft.quickSteps?.length && live?.quickSteps?.length) rest.quickSteps = live.quickSteps
  if (live?.basedOn) rest.basedOn = live.basedOn
}
const merged = { ...rest, slug, sharedBy: sharedBy.trim(), ...(saved.length ? { photos: saved } : {}) }
const first = isMeal ? undefined : merged.basedOn
if (first != null && (typeof first !== 'string' || !SLUG.test(first) || !existsSync(join(dir, `${first}.ts`)))) fail(`It is based on ${JSON.stringify(first)}, which isn't in the box.`)
const page = Object.fromEntries([...order.filter((k) => k in merged).map((k) => [k, merged[k]]), ...Object.entries(merged).filter(([k]) => !order.includes(k))])

const header = (by) => `/** Shared by ${oneLine(by)} through "Share a recipe". */`
// Worked out before anything is written, from the recipes as they are now.
const others = []
for (const [other, words] of Object.entries(alsoChange ?? {})) {
  const path = join(dir, `${other}.ts`)
  if (!live || !SLUG.test(other) || !existsSync(path)) fail(`The change can't also change ${JSON.stringify(other)}.`)
  const source = readFileSync(path, 'utf8')
  const recipe = (await load(path))[exportName(source)]
  if (recipe.basedOn !== slug) fail(`The change can't also change ${other}, which isn't based on ${slug}.`)
  const { variationAfter } = await load(join(root, 'src', 'api', 'basedOn.ts'))
  try {
    others.push({ path, name: exportName(source), by: recipe.sharedBy, variation: variationAfter(live, page, recipe, words) })
  } catch (error) {
    fail(error.message)
  }
}
if (first) {
  const firstPath = join(dir, `${first}.ts`)
  const firstName = exportName(readFileSync(firstPath, 'utf8'))
  const base = (await load(firstPath))[firstName]
  if (base.basedOn) fail(`It is based on ${first}, which is itself based on ${base.basedOn}.`)
  const { basedOn, variationOf } = await load(join(root, 'src', 'api', 'basedOn.ts'))
  if (baseThen && baseThen.slug !== first) fail(`It is based on ${first}, but was drafted from ${baseThen.slug}.`)
  const variation = variationOf(baseThen ?? base, page)
  try {
    basedOn(base, variation)
  } catch (error) {
    fail(error.message)
  }
  writeVariation({ path: filePath, name, by: sharedBy, variation }, first, firstName)
} else {
  writeFileSync(filePath, `import type { ${type} } from '../types';\n\n${header(sharedBy)}\nexport const ${name}: ${type} = ${literal(page, 0)};\n`)
}
for (const other of others) writeVariation(other, slug, name)

if (!exists) {
  const imports = index.match(/^import \{ \w+ \} from '\.\/[\w-]+';(?=\r?$)/gm) ?? []
  const line = `import { ${name} } from './${slug}';`
  const sorted = [...imports, line].sort((a, b) => a.split("'")[1].localeCompare(b.split("'")[1]))
  const after = sorted[sorted.indexOf(line) - 1]
  const eol = index.includes('\r\n') ? '\r\n' : '\n'
  let next = after ? index.replace(`${after}${eol}`, `${after}${eol}${line}${eol}`) : index.replace(/^(import type .*\r?\n)/m, `$1${line}${eol}`)
  next = next.replace(new RegExp(`(export const ${list}: ${type}\\[\\] = \\[)([\\s\\S]*?)(\\];)`), (_, open, body, close) => `${open}${body.trimEnd().replace(/,$/, '')}, ${name}${close}`)
  if (!next.includes(line) || !new RegExp(`${list}: ${type}\\[\\] = \\[[^\\]]*\\b${name}\\b`).test(next)) fail(`Could not add the ${kind} to src/api/${kind}s/index.ts.`)
  writeFileSync(indexPath, next)
}

console.log(`${exists ? 'Updated' : 'Added'} ${slug} (${name}) with ${saved.length} photo${saved.length === 1 ? '' : 's'}.`)

/** The file of a recipe based on another: only what differs. */
function writeVariation({ path, name, by, variation }, baseSlug, baseName) {
  const imports = [`import { basedOn } from '../basedOn';`, `import type { Recipe } from '../types';`, `import { ${baseName} } from './${baseSlug}';`]
  const top = by ? `${header(by)}\n` : ''
  writeFileSync(path, `${imports.join('\n')}\n\n${top}export const ${name}: Recipe = basedOn(${baseName}, ${literal(variation, 0)});\n`)
}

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
  const match = source.match(/export const (\w+)\s*(?::\s*(?:Recipe|Meal))?\s*=/)
  if (!match) fail(`Can't find the ${kind} export in ${slug}.ts.`)
  return match[1]
}

function readAll() {
  return readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
