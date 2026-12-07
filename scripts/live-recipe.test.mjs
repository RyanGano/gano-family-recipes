import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, expect, it } from 'vitest'

const run = promisify(execFile)
const script = fileURLToPath(new URL('./live-recipe.mjs', import.meta.url))

describe('live-recipe', { timeout: 60_000 }, () => {
  it('prints a recipe in the box without its photos', async () => {
    const { stdout } = await run(process.execPath, [script, 'chocolate-chip-cookies'])
    const recipe = JSON.parse(stdout)
    expect(recipe.slug).toBe('chocolate-chip-cookies')
    expect(recipe.title).toBe('Chocolate Chip Cookies')
    expect(recipe.photos).toBeUndefined()
  })

  it('fails for a slug that is not in the box', async () => {
    await expect(run(process.execPath, [script, 'not-a-recipe'])).rejects.toMatchObject({ code: 1 })
  })
})
