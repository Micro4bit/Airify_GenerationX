import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { provinces } from '../apps/shared/thailand.js'
import { activeCodes, provinceAt } from '../apps/shared/metro.js'
import { areaView, calculateAreas } from '../engine/areas.js'
import { endpoint, resolveServerAuthConfig } from '../server.js'

test('77 distinct tiles and six enabled metro provinces', () => {
  assert.equal(provinces.length, 77)
  for (const field of ['code', 'name', 'short']) {
    assert.equal(new Set(provinces.map((p) => p[field])).size, 77)
  }
  assert.equal(new Set(provinces.map((p) => [p.x, p.y].join())).size, 77)
  assert.deepEqual(activeCodes, ['10', '11', '12', '13', '73', '74'])
  for (const [lat, lon, expected] of [
    [13.75, 100.5, '10'],
    [13.6, 100.6, '11'],
    [13.86, 100.5, '12'],
    [14.02, 100.53, '13'],
    [13.82, 100.06, '73'],
    [13.55, 100.27, '74'],
    [14.35, 100.57, null],
    [13.36, 100.98, null],
    [18.79, 98.98, null],
  ])
    assert.equal(provinceAt({ lat, lon }), expected)
})

test('no public readings beyond service boundaries, including within station hull', () => {
  const fixture = JSON.parse(readFileSync('fixtures/hour.json'))
  const extras = fixture.stations.map((s) => ({
    ...s,
    id: 'east-' + s.id,
    x: s.x + 52000,
    y: s.y - 36000,
  }))
  const snapshot = calculateAreas({
    ...fixture,
    source: 'air4thai',
    stations: [...fixture.stations, ...extras],
  })
  const data = areaView(snapshot)
  const counts = {}
  for (const point of data.results) {
    const code = provinceAt(point)
    if (code) counts[code] = (counts[code] || 0) + 1
    else {
      assert.equal(point.status, 'unavailable')
      assert.equal(point.pm25, null)
    }
  }
  assert.deepEqual(counts, {
    10: 1811,
    11: 1037,
    12: 680,
    13: 1707,
    73: 2433,
    74: 971,
  })
  assert.equal(data.stations.length, fixture.stations.length)
  assert.ok(data.results.some((r) => r.status === 'ok'))
})

test('production without Supabase or an Air4Thai batch never serves temporary accounts or samples', async (t) => {
  const auth = resolveServerAuthConfig(
    {
      SUPABASE_URL: 'https://airify.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_secret_rejected',
    },
    { envFile: null },
  )
  const server = endpoint('user', () => null, {
    production: true,
    auth,
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const get = (path) =>
    fetch('http://127.0.0.1:' + server.address().port + path)
  const version = JSON.parse(readFileSync('package.json', 'utf8')).version
  assert.equal((await (await get('/healthz')).json()).version, version)
  const config = await (await get('/api/v1/auth/config')).json()
  assert.deepEqual(config, {
    mode: 'supabase',
    configured: false,
    supabaseUrl: null,
    supabaseAnonKey: null,
  })
  for (const path of [
    '/api/trial/signup',
    '/api/trial/session',
    '/trial.js',
    '/api/v1/snapshot',
    '/engine/sample',
    '/api/v2/areas?source=simulation',
  ])
    assert.equal((await get(path)).status, 404, path)
  assert.equal((await get('/api/v2/areas?source=air4thai')).status, 503)
  assert.equal((await get('/engine/live')).status, 401)
  for (const path of [
    '/',
    '/login',
    '/signup',
    '/account',
    '/health',
    '/auth/callback',
    '/engine/',
    '/app.js',
    '/account.js',
    '/horizon.js',
    '/horizon.css',
    '/engine/app.js',
  ]) {
    const response = await get(path)
    assert.equal(response.status, 200)
    assert.doesNotMatch(
      await response.text(),
      /ทดลอง|บัญชีตัวอย่าง|เมนูทดสอบ|ต้นแบบ|sb_secret_rejected/i,
    )
  }
})
