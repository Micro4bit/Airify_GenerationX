import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { build, inside, idw } from '../engine/core.js'
import { publish } from '../engine/publish.js'
import { add } from '../apps/shared/dose.js'
import { endpoint, prepare } from '../server.js'
const sample = JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))

test('closest station is held out and both points are strictly inside', () => {
  for (const r of build(sample).results) {
    assert.equal(r.nodes.length, 3)
    assert.ok(!r.nodes.includes(r.anchor))
    assert.ok(inside(r.nodes, r.anchor) && inside(r.nodes, r.point))
    assert.equal(
      r.distanceM,
      Math.min(
        ...sample.stations.map((s) =>
          Math.hypot(s.x - r.point.x, s.y - r.point.y),
        ),
      ),
    )
    assert.ok(r.cells.length && r.cells.every((c) => inside(r.nodes, c)))
  }
})
test('changing D measurement changes error only for its own prediction', () => {
  const copy = structuredClone(sample)
  const a = build(copy).results[0]
  copy.stations.find((s) => s.id === a.anchor.id).pm25 += 50
  const b = build(copy).results[0]
  assert.equal(a.pm25, b.pm25)
  assert.equal(a.predicted, b.predicted)
  assert.deepEqual(a.cells, b.cells)
  assert.notEqual(a.error, b.error)
})
test('edge, exterior and degenerate triangles excluded', () => {
  const a = { x: 0, y: 0 },
    b = { x: 1, y: 0 },
    c = { x: 0, y: 1 }
  for (const p of [a, { x: 0.5, y: 0.5 }, { x: 2, y: 2 }])
    assert.ok(!inside([a, b, c], p))
  assert.ok(!inside([a, b, b], c))
})
test('no extrapolation and no fourth source', () => {
  const short = { ...sample, stations: sample.stations.slice(0, 3) }
  assert.equal(build(short).results[0].status, 'unavailable')
  assert.equal(
    build({ ...sample, targets: [{ id: 't', name: 'corner', x: 0, y: 0 }] })
      .results[0].status,
    'unavailable',
  )
})
test('IDW snap and equal distance', () => {
  const nodes = [
    { x: 0, y: 0, pm25: 10 },
    { x: 10, y: 0, pm25: 20 },
  ]
  assert.equal(idw(nodes, { x: 1, y: 0 }), 10)
  assert.ok(Math.abs(idw(nodes, { x: 5, y: 0 }) - 15) < 1e-12)
})
test('invalid station values and duplicate station IDs rejected', () => {
  const copy = structuredClone(sample)
  copy.stations[0].pm25 = -1
  assert.throws(() => build(copy))
  assert.throws(() =>
    build({ ...sample, stations: [...sample.stations, sample.stations[0]] }),
  )
})
test('single writer keeps good snapshot on duplicate, older or unusable input', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'afgx-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const read = () => readFileSync(join(dir, 'snapshot.json'), 'utf8')
  assert.ok(publish(sample, dir))
  const first = read()
  assert.equal(publish(sample, dir), false)
  assert.equal(
    publish({ ...sample, observedAt: '2025-01-01T00:00:00Z' }, dir),
    false,
  )
  const next = { ...sample, observedAt: '2027-01-01T00:00:00Z' }
  assert.throws(() => publish({ ...next, stations: [] }, dir))
  assert.equal(read(), first)
  assert.ok(publish(next, dir))
  assert.equal(JSON.parse(read()).observedAt, next.observedAt)
})
test('public read model omits engine details, supports 304 and cold start 503', async (t) => {
  let current
  const server = endpoint('user', () => current).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port + '/api/v1/snapshot'
  assert.equal((await fetch(url)).status, 503)
  current = prepare(build(sample))
  const res = await fetch(url)
  assert.equal(res.status, 200)
  assert.deepEqual(Object.keys((await res.json()).results[0]), [
    'id',
    'name',
    'status',
    'pm25',
  ])
  assert.equal(
    (
      await fetch(url, {
        headers: { 'If-None-Match': res.headers.get('etag') },
      })
    ).status,
    304,
  )
  assert.equal((await fetch(url, { method: 'POST' })).status, 405)
})
test('example ADD in micrograms/kg/day', () => {
  assert.equal(add(40, 0.5, 2, 365, 1, 365, 80), 0.5)
  assert.throws(() => add(40, 0.5, 2, 365, 1, 365, 0))
})
