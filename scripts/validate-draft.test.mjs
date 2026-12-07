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

  it('fails a slug already in the box, unless the draft replaces that recipe', async () => {
    const clash = structuredClone(good)
    clash.recipe.slug = 'breakfast-puffs'
    expect((await check(clash)).code).toBe(1)
    expect(await check(clash, '--replaces', 'breakfast-puffs')).toEqual({ code: 0, out: 'ok' })
  })
})
