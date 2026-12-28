import { execFile } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { runnerImport } from 'vite'
import { describe, expect, it } from 'vitest'

const run = promisify(execFile)
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const script = here('./import-submission.mjs')
const submission = JSON.parse(readFileSync(here('./fixtures/submission.json'), 'utf8'))

/** A copy of the repo's recipe folder to import into. */
function sandbox() {
  const root = mkdtempSync(join(tmpdir(), 'import-submission-'))
  cpSync(here('../src/api'), join(root, 'src', 'api'), { recursive: true })
  cpSync(here('../src/lib/validate.ts'), join(root, 'src', 'lib', 'validate.ts'))
  return root
}

async function importInto(root, body) {
  const file = join(root, `submission-${Math.random().toString(36).slice(2)}.json`)
  writeFileSync(file, JSON.stringify(body))
  try {
    const { stdout } = await run(process.execPath, [script, file, '--root', root])
    return { code: 0, out: stdout.trim() }
  } catch (error) {
    return { code: error.code, out: error.stderr.trim() }
  }
}

const load = async (path) => (await runnerImport(path, { configFile: false, logLevel: 'silent' })).module

describe('import-submission', { timeout: 60_000 }, () => {
  it('writes the recipe file, adds it to the box, and saves the photos dish first', async () => {
    const root = sandbox()
    expect(await importInto(root, submission)).toEqual({ code: 0, out: 'Added sunday-pot-roast (sundayPotRoast) with 3 photos.' })

    const source = readFileSync(join(root, 'src/api/recipes/sunday-pot-roast.ts'), 'utf8')
    await expect(source).toMatchFileSnapshot('./fixtures/imported-recipe.ts.snap')
    for (const f of ['sunday-pot-roast-dish.jpg', 'sunday-pot-roast-card-1.jpg', 'sunday-pot-roast-card-2.jpg']) {
      expect(existsSync(join(root, 'public/photos', f))).toBe(true)
    }

    // Loaded back, it is the approved draft plus who shared it and its photos.
    const { allRecipes } = await load(join(root, 'src/api/recipes/index.ts'))
    const added = allRecipes.find((r) => r.slug === 'sunday-pot-roast')
    expect(added).toEqual({
      ...submission.recipe,
      sharedBy: 'Jenny',
      photos: [
        { src: 'photos/sunday-pot-roast-dish.jpg', caption: 'The finished dish' },
        { src: 'photos/sunday-pot-roast-card-1.jpg', caption: 'The original card, page 1' },
        { src: 'photos/sunday-pot-roast-card-2.jpg', caption: 'The original card, page 2' },
      ],
    })
    const { validateRecipe } = await load(join(root, 'src/lib/validate.ts'))
    expect(validateRecipe(added, allRecipes)).toEqual([])
  })

  it('adds a meal beside its recipes, and replaces it on a change', async () => {
    const root = sandbox()
    const meal = {
      slug: 'taco-night',
      title: 'Taco Night',
      cuisine: 'Mexican',
      dishes: [
        { id: 'tortillas', name: 'Tortillas', recipe: 'breakfast-puffs', storeBought: { buy: '12 small flour tortillas' } },
        { id: 'chips', name: 'Tortilla chips', storeBought: { buy: '1 big bag' } },
      ],
      notes: ["Make Grandma's salsa first."],
    }
    const dish = submission.photos.find((p) => p.role === 'dish')
    const body = { id: 'abcdefghij', slug: 'taco-night', replaces: null, sharedBy: 'Jenny', meal, photos: [dish, dish] }
    expect(await importInto(root, body)).toEqual({ code: 0, out: 'Added taco-night (tacoNight) with 2 photos.' })
    const { allMeals } = await load(join(root, 'src/api/meals/index.ts'))
    expect(allMeals.at(-1)).toEqual({
      ...meal,
      sharedBy: 'Jenny',
      photos: [
        { src: 'photos/taco-night-meal.jpg', caption: 'The whole meal' },
        { src: 'photos/taco-night-meal-2.jpg', caption: 'The whole meal' },
      ],
    })
    expect(existsSync(join(root, 'public/photos/taco-night-meal-2.jpg'))).toBe(true)

    expect((await importInto(root, body)).out).toContain('already has a meal at taco-night')
    expect(await importInto(root, { ...body, replaces: 'taco-night', photos: [] })).toEqual({ code: 0, out: 'Updated taco-night (tacoNight) with 0 photos.' })
    expect(existsSync(join(root, 'public/photos/taco-night-meal.jpg'))).toBe(false)
  })

  it('refuses a slug already in the box', async () => {
    const root = sandbox()
    const { code, out } = await importInto(root, { ...submission, slug: 'breakfast-puffs' })
    expect(code).toBe(1)
    expect(out).toContain('already has a recipe at breakfast-puffs')
  })

  it('replaces a live recipe on a change, keeping its export and dropping photos no longer chosen', async () => {
    const root = sandbox()
    await importInto(root, submission)
    const index = readFileSync(join(root, 'src/api/recipes/index.ts'), 'utf8')
    const changed = { ...submission, replaces: 'sunday-pot-roast', recipe: { ...submission.recipe, title: 'Sunday Pot Roast (fixed)' }, photos: [submission.photos[1]] }
    expect(await importInto(root, changed)).toEqual({ code: 0, out: 'Updated sunday-pot-roast (sundayPotRoast) with 1 photo.' })
    expect(readFileSync(join(root, 'src/api/recipes/index.ts'), 'utf8')).toBe(index)
    expect(readFileSync(join(root, 'src/api/recipes/sunday-pot-roast.ts'), 'utf8')).toContain("title: 'Sunday Pot Roast (fixed)'")
    expect(existsSync(join(root, 'public/photos/sunday-pot-roast-card-1.jpg'))).toBe(false)
  })

  it('keeps the live quick steps when a change comes without any', async () => {
    const root = sandbox()
    // Gingersnap Cookies: an update drafted before recipes had quick steps, halving the shortening.
    const live = (await load(join(root, 'src/api/recipes/gingersnap-cookies.ts'))).gingersnapCookies
    const { quickSteps: _quick, photos: _photos, ...draft } = live
    const halved = { ...draft, ingredients: draft.ingredients.map((i) => (i.id === 'shortening' ? { ...i, quantity: 0.75 } : i)) }
    const change = { ...submission, slug: 'gingersnap-cookies', replaces: 'gingersnap-cookies', recipe: halved, photos: [] }
    expect(await importInto(root, change)).toEqual({ code: 0, out: 'Updated gingersnap-cookies (gingersnapCookies) with 0 photos.' })

    const { allRecipes } = await load(join(root, 'src/api/recipes/index.ts'))
    const updated = allRecipes.find((r) => r.slug === 'gingersnap-cookies')
    expect(updated.quickSteps.map((s) => s.id)).toEqual(['quick-wet', 'quick-dry', 'quick-bake', 'quick-cool'])
    expect(updated.ingredients.find((i) => i.id === 'shortening').quantity).toBe(0.75)
    const { validateRecipe } = await load(join(root, 'src/lib/validate.ts'))
    expect(validateRecipe(updated, allRecipes)).toEqual([])
  })

  it('keeps a based-on recipe linked on a change, and passes a change to the first recipe on to it', async () => {
    const root = sandbox()
    const { allRecipes: before } = await load(join(root, 'src/api/recipes/index.ts'))
    const body = (slug, edit) => {
      const { photos: _photos, basedOn: _basedOn, ...recipe } = structuredClone(before.find((r) => r.slug === slug))
      edit(recipe)
      return { ...submission, slug, replaces: slug, recipe, photos: [] }
    }
    const text = (r, id) => r.steps.find((s) => s.id === id)
    expect((await importInto(root, body('garlic-parmesan-butter-rolls', (r) => (text(r, 'flavor').text = 'Add the garlic.')))).code).toBe(0)
    expect((await importInto(root, body('buttery-rolls', (r) => (text(r, 'shape').text = 'Roll them tight.')))).code).toBe(0)

    const source = readFileSync(join(root, 'src/api/recipes/garlic-parmesan-butter-rolls.ts'), 'utf8')
    expect(source).toContain('basedOn(butteryRolls, {')
    expect(source).not.toContain("id: 'shape'")
    const { allRecipes } = await load(join(root, 'src/api/recipes/index.ts'))
    const garlic = allRecipes.find((r) => r.slug === 'garlic-parmesan-butter-rolls')
    expect(text(garlic, 'flavor').text).toBe('Add the garlic.')
    expect(text(garlic, 'shape').text).toBe('Roll them tight.')
  })

  it('adds a version of a recipe, without undoing an update made since it was drafted', async () => {
    const root = sandbox()
    const { allRecipes: before } = await load(join(root, 'src/api/recipes/index.ts'))
    const { versionOf } = await load(join(root, 'src/api/basedOn.ts'))
    const draft = versionOf(before.find((r) => r.slug === 'buttery-rolls'))
    // Drafted when the shaping step still had its old words.
    const then = draft.baseThen.steps.find((s) => s.id === 'shape')
    const now = then.text
    for (const r of [draft, draft.baseThen]) r.steps = r.steps.map((s) => (s.id === 'shape' ? { ...s, text: 'The old way to shape them.' } : s))
    Object.assign(draft, { slug: 'honey-rolls', title: 'Honey Rolls' })
    draft.steps = draft.steps.map((s) => (s.id === 'rise-1' ? { ...s, text: 'Let it rise for 2 hours.' } : s))
    const body = { ...submission, slug: 'honey-rolls', sharedBy: 'Kristen', recipe: draft, photos: [] }
    expect(await importInto(root, body)).toEqual({ code: 0, out: 'Added honey-rolls (honeyRolls) with 0 photos.' })

    const { allRecipes } = await load(join(root, 'src/api/recipes/index.ts'))
    const added = allRecipes.find((r) => r.slug === 'honey-rolls')
    expect([added.basedOn, added.sharedBy, added.baseThen]).toEqual(['buttery-rolls', 'Kristen', undefined])
    expect(added.steps.find((s) => s.id === 'shape').text).toBe(now)
    expect(added.steps.find((s) => s.id === 'rise-1').text).toBe('Let it rise for 2 hours.')
    expect(readFileSync(join(root, 'src/api/recipes/honey-rolls.ts'), 'utf8')).not.toContain('old way')
  })

  it('changes both recipes at once: one step worked in, one made the same', async () => {
    const root = sandbox()
    const { allRecipes: before } = await load(join(root, 'src/api/recipes/index.ts'))
    const [rolls, garlic] = ['buttery-rolls', 'garlic-parmesan-butter-rolls'].map((slug) => before.find((r) => r.slug === slug))
    const { photos: _photos, ...recipe } = structuredClone(rolls)
    const step = (r, id) => r.steps.find((s) => s.id === id)
    step(recipe, 'rise-1').text = 'Cover with plastic wrap for about 1 hour.'
    step(recipe, 'rise-2').text = 'Cover with plastic wrap for 45 minutes.'
    const words = { steps: [{ ...step(garlic, 'rise-1'), text: 'Cover with plastic wrap for 1 to 1½ hours.' }, step(recipe, 'rise-2')] }
    const body = { ...submission, slug: 'buttery-rolls', replaces: 'buttery-rolls', sharedBy: 'Lisa', recipe: { ...recipe, alsoChange: { 'garlic-parmesan-butter-rolls': words } }, photos: [] }
    expect(await importInto(root, body)).toEqual({ code: 0, out: 'Updated buttery-rolls (butteryRolls) with 0 photos.' })

    const { allRecipes } = await load(join(root, 'src/api/recipes/index.ts'))
    const [first, after] = ['buttery-rolls', 'garlic-parmesan-butter-rolls'].map((slug) => allRecipes.find((r) => r.slug === slug))
    expect(first.alsoChange).toBeUndefined()
    // Only those two steps differ from before; its photo, sharer and notes are as they were.
    const expected = structuredClone(garlic)
    step(expected, 'rise-1').text = 'Cover with plastic wrap for 1 to 1½ hours.'
    expected.steps = expected.steps.map((s) => (s.id === 'rise-2' ? step(recipe, 'rise-2') : s))
    expect(after).toEqual(expected)
    const source = readFileSync(join(root, 'src/api/recipes/garlic-parmesan-butter-rolls.ts'), 'utf8')
    expect(source).toContain('Shared by Kristen')
    // The step made the same follows Buttery Rolls again.
    expect(source).not.toContain("id: 'rise-2'")

    const wrong = { ...body, recipe: { ...recipe, alsoChange: { 'cinnamon-rolls': words } } }
    expect((await importInto(root, wrong)).out).toContain("cinnamon-rolls, which isn't based on buttery-rolls")
  })

  it('refuses a change to a recipe that is not in the box', async () => {
    const root = sandbox()
    expect((await importInto(root, { ...submission, replaces: 'sunday-pot-roast' })).code).toBe(1)
  })
})
