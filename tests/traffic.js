// Repeatable localhost smoke check. Start a fresh demo instance on an ephemeral port.
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { endpoint, prepare } from '../server.js'
import { build } from '../engine/core.js'
const current = prepare(
  build(JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))),
)
const server = endpoint('user', () => current).listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/api/v1/snapshot'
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
          if (response.status !== 200 || body !== current.user.body.toString())
            errors++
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
