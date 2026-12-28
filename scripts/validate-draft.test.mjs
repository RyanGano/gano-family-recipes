import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const run = promisify(execFile)
const script = new URL('./validate-draft.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
const good = JSON.parse(readFileSync(new URL('./fixtures/good-draft.json', import.meta.url), 'utf8'))
const dir = mkdtempSync(join(tmpdir(), 'validate-draft-'))

async function check(body, ...args) {
  const file = join(dir, `${Math.random().toString(36).slice(2)}.json`)
  writeFileSync(file, JSON.stringify(body))
  try {
    const { stdout } = await run(process.execPath, [script, file, ...args])
    return { code: 0, out: stdout.trim() }
  } catch (error) {
    return { code: error.code, out: error.stdout.trim() }
  }
}

describe('validate-draft', { timeout: 60_000 }, () => {
  it('passes a good draft', async () => {
    expect(await check(good)).toEqual({ code: 0, out: 'ok' })
  })

  it('fails a step that uses an ingredient the recipe does not have', async () => {
    const broken = structuredClone(good)
    broken.recipe.steps[1].uses = [{ ref: 'lard' }]
    const { code, out } = await check(broken)
    expect(code).toBe(1)
    expect(out).toContain('lard')
  })

  it('fails something that is not a recipe at all', async () => {
    expect(await check({ recipe: { slug: 'x' } })).toMatchObject({ code: 1 })
  })

  it('checks a change against the recipes based on it', async () => {
    const { stdout } = await run(process.execPath, [new URL('./live-recipe.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), 'buttery-rolls'])
    const rolls = JSON.parse(stdout)
    expect(await check({ recipe: rolls }, '--replaces', 'buttery-rolls')).toEqual({ code: 0, out: 'ok' })
    const without = { ...rolls, steps: rolls.steps.filter((s) => s.id !== 'rise-1') }
    expect((await check({ recipe: without }, '--replaces', 'buttery-rolls')).out).toContain('garlic-parmesan-butter-rolls')
    const wrong = { ...rolls, alsoChange: { 'cinnamon-rolls': {} } }
    expect((await check({ recipe: wrong }, '--replaces', 'buttery-rolls')).out).toContain('"cinnamon-rolls", which isn\'t based on buttery-rolls')
  })

  it('checks a new version of a recipe, started from the first one', async () => {
    const { stdout } = await run(process.execPath, [new URL('./live-recipe.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), 'buttery-rolls', '--new-version'])
    const recipe = { ...JSON.parse(stdout), slug: 'honey-rolls', title: 'Honey Rolls' }
    expect(await check({ recipe })).toEqual({ code: 0, out: 'ok' })
    const { baseThen: _baseThen, ...without } = recipe
    expect((await check({ recipe: without })).out).toContain('"baseThen" is missing')
  })

  it('fails a slug already in the box, unless the draft replaces that recipe', async () => {
    const clash = structuredClone(good)
    clash.recipe.slug = 'breakfast-puffs'
    expect((await check(clash)).code).toBe(1)
    expect(await check(clash, '--replaces', 'breakfast-puffs')).toEqual({ code: 0, out: 'ok' })
  })
})
