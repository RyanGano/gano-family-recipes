#!/usr/bin/env node
// The recipe agent's side of the recipe API, so a run never hand-writes curl calls.
//
//   node agent/api.mjs queue                   recipes waiting on the agent, oldest first (JSON)
//   node agent/api.mjs get <id>                one recipe sent in, with every message (private ones too)
//   node agent/api.mjs photos <id> <dir>       saves its photos as <dir>/<n>-<role>.jpg and lists them
//   node agent/api.mjs transcript <id> <file>  { text, unclear?: [{ text, guesses: [..] }] }
//   node agent/api.mjs ask <id> <file>         { message, questions: [{ text, choices?: [..] }] }
//   node agent/api.mjs draft <id> <file>       { recipe, filled?: [{ text, where }], changed?: [stepId], notes?, flags?: [..] }
//   node agent/api.mjs decline <id> <file>     { reason, notes? }
//
// Meals (several dishes served together) have the same moves with "meal-" in front:
//
//   node agent/api.mjs meal-queue               meals waiting on the agent, oldest first (JSON)
//   node agent/api.mjs meal-get <id>
//   node agent/api.mjs meal-photos <id> <dir>
//   node agent/api.mjs meal-ask <id> <file>     { message, questions: [{ text, choices?: [..] }] }
//   node agent/api.mjs meal-draft <id> <file>   { meal, notes? }
//   node agent/api.mjs meal-decline <id> <file> { reason, notes? }
//
// Needs RECIPE_API_URL (like https://<app>.azurewebsites.net) and RECIPE_AGENT_KEY in the environment.
// The server may be asleep, so calls retry for up to two minutes while it wakes.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const api = process.env.RECIPE_API_URL?.replace(/\/$/, '')
const key = process.env.RECIPE_AGENT_KEY
if (!api || !key) fail('Set RECIPE_API_URL and RECIPE_AGENT_KEY first.')

const [full, id, file] = process.argv.slice(2)
const meals = full?.startsWith('meal-')
const command = meals ? full.slice(5) : full
const moves = new Set(meals ? ['ask', 'draft', 'decline'] : ['transcript', 'ask', 'draft', 'decline'])
const at = (id) => `/api/recipe-agent/${meals ? 'meals' : 'submissions'}/${encodeURIComponent(id)}`

if (command === 'queue') print(await call('GET', `/api/recipe-agent/${meals ? 'meals/' : ''}queue`))
else if (command === 'get' && id) print(await call('GET', at(id)))
else if (command === 'photos' && id && file) {
  const submission = await call('GET', at(id))
  mkdirSync(file, { recursive: true })
  const saved = []
  for (const [i, photo] of submission.photos.entries()) {
    const response = await fetch(`${api}${photo.url}`, { signal: AbortSignal.timeout(60_000) })
    if (!response.ok) fail(`GET ${photo.url} → ${response.status}`)
    const path = join(file, `${i + 1}-${photo.role}.jpg`)
    writeFileSync(path, Buffer.from(await response.arrayBuffer()))
    saved.push({ path, role: photo.role })
  }
  print(saved)
} else if (moves.has(command) && id && file) {
  const body = JSON.parse(readFileSync(file, 'utf8'))
  await call('POST', `${at(id)}/${command}`, body)
  console.log(`${full}: done for ${id}`)
} else fail('Usage: node agent/api.mjs queue | get <id> | photos <id> <dir> | transcript|ask|draft|decline <id> <file.json>, or the same with meal- in front')

async function call(method, path, body) {
  const deadline = Date.now() + 120_000
  let retried = false
  for (;;) {
    let response
    try {
      response = await fetch(`${api}${path}`, {
        method,
        headers: { 'X-Agent-Key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(60_000),
      })
    } catch (error) {
      if (Date.now() < deadline) {
        retried = true
        await wait(10_000)
        continue
      }
      fail(`Could not reach the API: ${error.message}`)
    }

    // A waking App Service answers 502/503 for a while.
    if ((response.status === 502 || response.status === 503) && Date.now() < deadline) {
      retried = true
      await wait(10_000)
      continue
    }

    // A move whose first try got through before the connection dropped comes back as
    // wrong-stage on the retry. Say so rather than calling it a failure.
    const text = await response.text()
    if (retried && method === 'POST' && response.status === 409 && text.includes('"wrong-stage"')) {
      console.error(`${method} ${path}: wrong-stage after a retry. The first try probably went through; check with "get".`)
      return null
    }

    if (!response.ok) fail(`${method} ${path} → ${response.status}: ${text}`)
    return text ? JSON.parse(text) : null
  }
}

function print(value) {
  console.log(JSON.stringify(value, null, 2))
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function fail(message) {
  console.error(message)
  process.exit(1)
}
