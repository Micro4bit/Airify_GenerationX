import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build, publicView } from '../engine/core.js'
import { annualScenario } from '../apps/shared/dose.js'
import { validateSnapshot } from '../apps/shared/snapshot.js'
import worker from '../services/public-api/worker.js'
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const sample = read('apps/mobile/demo.json')
const core = build(read('fixtures/hour.json'))
test('bundled native demo matches public API at all three targets', () => {
  assert.deepEqual(validateSnapshot(sample), publicView(core))
  assert.deepEqual(
    sample.results.map((r) => annualScenario(r.pm25, 0.5, 1, 70).toFixed(3)),
    ['0.239', '0.206', '0.255'],
  )
})
test('simulation contract rejects private, invalid and mixed payloads', () => {
  assert.throws(() => validateSnapshot(core))
  for (const fields of [
    { anchor: 'D' },
    { pm25: -1 },
    { pm25: null },
    { status: 'unavailable' },
  ]) {
    assert.throws(() =>
      validateSnapshot({
        ...sample,
        results: [{ ...sample.results[0], ...fields }],
      }),
    )
  }
  assert.throws(() => validateSnapshot({ ...sample, source: 'live' }))
})
const url = 'https://example.invalid/api/v1/snapshot'
function binding(payload) {
  return {
    PUBLIC_SNAPSHOTS: {
      get: async (key) =>
        key === 'simulation/latest.json'
          ? { httpEtag: '"v1"', json: async () => payload }
          : null,
    },
  }
}
test('public worker returns one version with conditional GET and rejects writes', async () => {
  const env = binding(sample)
  const res = await worker.fetch(new Request(url), env)
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), sample)
  assert.equal(
    (
      await worker.fetch(
        new Request(url, {
          headers: { 'If-None-Match': res.headers.get('etag') },
        }),
        env,
      )
    ).status,
    304,
  )
  assert.equal(
    (await worker.fetch(new Request(url, { method: 'POST' }), env)).status,
    405,
  )
  assert.equal(
    (await worker.fetch(new Request(url + '/core'), env)).status,
    404,
  )
})
test('public worker fails closed on absent storage or internal payload', async () => {
  for (const env of [{}, binding(core), binding(null)]) {
    const res = await worker.fetch(new Request(url), env)
    assert.equal(res.status, 503)
    assert.equal(res.headers.get('Cache-Control'), 'no-store')
  }
})
