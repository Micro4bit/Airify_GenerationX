// Repeatable localhost smoke check. Start a fresh demo instance on an ephemeral port.
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { endpoint, encode, prepare } from '../server.js'
import { areaCache } from '../services/area-cache.js'
import { build } from '../engine/core.js'
const current = prepare(
  build(JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))),
)
const v2 = process.argv.includes('--areas')
const areas = areaCache(encode)
areas.seed(JSON.parse(readFileSync('fixtures/hour.json', 'utf8')))
const expected = (
  v2 ? areas.get('simulation', 'user') : current.user
).body.toString()
const server = endpoint('user', () => current, {
  areas,
  auth: { mode: 'trial' },
}).listen(0, '127.0.0.1')
await once(server, 'listening')
const url =
  'http://127.0.0.1:' +
  server.address().port +
  (v2 ? '/api/v2/areas?source=simulation' : '/api/v1/snapshot')
let errors = 0
const start = performance.now()
try {
  await Promise.all(
    Array.from({ length: 50 }, async () => {
      for (let i = 0; i < 200; i++) {
        try {
          const response = await fetch(url, {
            signal: AbortSignal.timeout(5000),
          })
          const body = await response.text()
          if (response.status !== 200 || body !== expected) errors++
        } catch {
          errors++
        }
      }
    }),
  )
  console.log({
    requests: 10000,
    concurrency: 50,
    errors,
    elapsedMs: Math.round(performance.now() - start),
  })
  if (errors) process.exitCode = 1
} finally {
  server.close()
}
