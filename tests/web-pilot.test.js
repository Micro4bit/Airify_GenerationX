import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { endpoint, encode } from '../server.js'
import { trialAccounts } from '../services/trial.js'
import { areaCache } from '../services/area-cache.js'
import { fetchAreas, normalize } from '../engine/air4thai.js'
import { areaView, grid, unproject, project } from '../engine/areas.js'
import { inside } from '../engine/core.js'
import { REGION, REGION_COUNT, nearest, validateAreas, selectedIndex } from '../apps/shared/areas.js'

const input = JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))
const now = Date.parse(input.observedAt)
const stations = input.stations.map((s) => {
  const { lat, lon } = unproject(s)
  return {
    stationID: s.id,
    lat,
    long: lon,
    LastUpdate: {
      date: '2026-12-20',
      time: '08:00',
      PM25: { value: String(s.pm25), unit: 'µg/m³' },
    },
  }
})
const fake = async () => Response.json({ stations })
async function serve(t, server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}
test('fixed 1 km centre spacing, WGS84 round trip and selection by ID', () => {
  const rows = grid('air4thai')
  assert.equal(rows.length, REGION_COUNT)
  assert.equal(rows.length, 20300)
  assert.equal(new Set(rows.map(p=>p.id)).size, rows.length)
  assert.equal(rows[1].x - rows[0].x, 1000)
  const next = rows[REGION.maxCol-REGION.minCol+1]
  assert.ok(Math.abs(Math.hypot(next.x-rows[0].x,next.y-rows[0].y)-1000)<1e-7)
  const legacy=rows.find(p=>p.id==='bkk-E6')
  assert.equal(legacy.x,5000)
  assert.equal(legacy.y,4*500*Math.sqrt(3))
  for (const p of rows.filter((_,i)=>i%149===0)) {
    const q = project(p)
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-4)
    assert.equal(nearest(rows, p.lat, p.lon).id, p.id)
  }
  // Conservative rectangular envelope covers province extent/corner checks.
  // Centre/edge samples (lat, lon): Bangkok, Nonthaburi, Pathum Thani,
  // Nakhon Pathom, Samut Prakan and Samut Sakhon.
  for(const [lat,lon] of [[13.75,100.5],[14.14,100.26],[14.276,100.95],
      [14.177,99.8078],[13.4791,100.9639],[13.417,100.014]])
    assert.ok(nearest(rows,lat,lon), 'missing province extent '+lat+','+lon)
  assert.equal(nearest(rows, 0, 0), null)
  const id = rows.shift().id
  assert.equal(selectedIndex(rows, id), -1)
  assert.equal(selectedIndex(rows.toReversed(), rows[0].id), rows.length - 1)
})
test('hourly inputs reject duplicate, invalid, stale and future values without mixing hours', async () => {
  const row = stations[0],
    stamp = row.LastUpdate
  const raw = {
    stations: [
      ...stations,
      row,
      { ...row, stationID: 'extra', LastUpdate: { ...stamp, time: '07:00' } },
      { ...row, LastUpdate: { ...stamp, PM25: { value: '-1' } } },
    ],
  }
  const { batches, rejected } = normalize(raw, now)
  assert.deepEqual(
    batches.map((b) => b.stations.length),
    [4, 1],
  )
  assert.equal(rejected.duplicate, 1)
  assert.equal(rejected.pm25, 1)
  for (const at of [now - 1, now + 7200001])
    assert.equal(normalize(raw, at).batches.length, at < now ? 1 : 0)
  assert.equal(await fetchAreas({ fetchImpl: fake, now, last: now }), null)
  await assert.rejects(
    fetchAreas({
      fetchImpl: async () => new Response(null, { status: 503 }),
      now,
    }),
    /503/,
  )
})
test('regional ingestion accepts distant metropolitan stations and rejects far-away ones', () => {
  const sample=stations[0]
  const regional=[
    {...sample,stationID:'nakhon-pathom',nameTH:'นครปฐม',lat:13.8199,long:100.0622},
    {...sample,stationID:'pathum-thani',lat:14.1,long:100.7},
    {...sample,stationID:'samutsakhon',lat:13.54,long:100.1},
    {...sample,stationID:'outside',lat:18.7,long:98.9}
  ]
  const {batches,rejected}=normalize({stations:regional},now)
  assert.equal(batches[0].stations.length,3)
  assert.equal(batches[0].stations[0].name,'นครปฐม')
  assert.equal(rejected.outside_pilot,1)
})
test('each covered cell has D held out, nearest to its centre, both strictly inside ABC', async () => {
  const { snapshot } = await fetchAreas({ fetchImpl: fake, now })
  const result = validateAreas(areaView(snapshot))
  for (const r of snapshot.results.filter((r) => r.status === 'ok')) {
    assert.equal(r.nodes.length, 3)
    assert.ok(inside(r.nodes, r.point) && inside(r.nodes, r.anchor))
    assert.ok(!r.nodes.some((n) => n.id === r.anchor.id))
    assert.ok(
      input.stations.every(
        (s) =>
          Math.hypot(s.x - r.point.x, s.y - r.point.y) >= r.distanceM - 0.001,
      ),
    )
  }
  assert.equal(result.stations.length, stations.length)
  for (const station of result.stations)
    assert.deepEqual(Object.keys(station).sort(), ['id','lat','lon','name','pm25'])
  assert.ok(result.results.some(r=>r.status==='unavailable' && r.pm25===null))
  assert.doesNotMatch(JSON.stringify(result.results), /anchor|nodes|predicted|error/)
  assert.throws(()=>validateAreas({...result,stations:[...result.stations,{...result.stations[0]}]}))
  assert.throws(()=>validateAreas({...result,results:result.results.slice(1)}))
  assert.throws(()=>validateAreas({...result,stations:result.stations.map(s=>({...s,anchor:'private'}))}))
  result.results[0].nodes = []
  assert.throws(() => validateAreas(result))
})
test('cache preserves successful hour after a failed update, supports 304 and keeps Core internal', async (t) => {
  const areas = areaCache(encode)
  areas.seed(input)
  const opts = { areas, auth: { mode: 'trial' } }
  assert.throws(() => endpoint('core', () => null, opts))
  const base = await serve(
    t,
    endpoint('user', () => null, opts),
  )
  const url = base + '/api/v2/areas?source=air4thai'
  assert.equal((await fetch(url)).status, 503)
  await areas.update(() => fetchAreas({ fetchImpl: fake, now }))
  const good = await fetch(url)
  assert.equal(good.headers.get('content-encoding'),'gzip')
  const tag = good.headers.get('etag')
  assert.ok(tag)
  assert.equal(validateAreas(await good.json()).source, 'air4thai')
  await areas.update(() => Promise.reject(Error('test outage')))
  assert.equal(
    (await fetch(url, { headers: { 'If-None-Match': tag } })).status,
    304,
  )
  for (const path of [
    '/api/v1/core/mode',
    '/api/v1/core/login',
    '/core/',
    '/engine/core.js',
    '/data/snapshot.json',
    '/.env',
  ])
    assert.equal((await fetch(base + path)).status, 404)
})
test('trial sessions require same-origin POST, expire, and logout revokes the cookie', async (t) => {
  let clock = now
  const handle = trialAccounts({
    secure: true,
    hostname: 'pilot.example',
    now: () => clock,
  })
  const base = await serve(
    t,
    createServer((req, res) => handle(req, res, req.url.slice(1))),
  )
  const data = { name: 'test-pilot', password: randomBytes(16).toString('hex') }
  const post = (
    action,
    body = data,
    cookie = '',
    origin = 'https://pilot.example',
  ) =>
    fetch(base + '/' + action, {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json', cookie },
      body: JSON.stringify(body),
    })
  const cookie = (r) => r.headers.get('set-cookie').split(';')[0]
  const user = async (cookie) =>
    (await (await fetch(base + '/session', { headers: { cookie } })).json())
      .user
  assert.equal(
    (await post('signup', data, '', 'https://unrelated.example')).status,
    403,
  )
  const first = await post('signup')
  assert.equal(first.status, 200)
  assert.match(
    first.headers.get('set-cookie'),
    /__Host-afgx_trial=.*HttpOnly; SameSite=Strict; Max-Age=7200; Secure/,
  )
  assert.equal((await user(cookie(first))).displayName, data.name)
  assert.equal((await post('signup')).status, 409)
  assert.equal((await post('logout', {}, cookie(first))).status, 200)
  assert.equal(await user(cookie(first)), null)
  assert.equal(
    (await post('login', { ...data, password: data.password + 'a' })).status,
    401,
  )
  const login = await post('login')
  assert.equal(login.status, 200)
  clock += 7200001
  assert.equal(await user(cookie(login)), null)
  assert.equal((await post('login')).status, 200)
  clock += 24 * 3600000
  assert.equal((await post('login')).status, 401)
})
test('trial favorites belong to a verified owner and are limited to known area IDs', async (t) => {
  const areas = areaCache(encode)
  areas.seed(input)
  const base = await serve(
    t,
    endpoint('user', () => null, { areas, auth: { mode: 'trial' } }),
  )
  const post = (action, body, cookie = '') =>
    fetch(base + '/api/trial/' + action, {
      method: 'POST',
      headers: { origin: base, 'Content-Type': 'application/json', cookie },
      body: JSON.stringify(body),
    })
  const account = (name) => ({
    name,
    password: randomBytes(16).toString('hex'),
  })
  const a = account('member_a'),
    b = account('member_b')
  const first = await post('signup', a)
  const cookie = first.headers.get('set-cookie').split(';')[0]
  const owner = (await first.json()).user.id
  const payload = { owner, id: 'park', source: 'simulation' }
  assert.equal((await post('favorite', payload)).status, 401)
  assert.equal(
    (await post('favorite', { ...payload, id: 'unknown' }, cookie)).status,
    400,
  )
  assert.equal(
    (await post('favorite', { ...payload, source: 'air4thai' }, cookie)).status,
    400,
  )
  assert.equal((await post('favorite', payload, cookie)).status, 200)
  const second = await post('signup', b)
  assert.deepEqual((await second.json()).user.favorites, {})
  assert.equal(
    (
      await post(
        'favorite',
        payload,
        second.headers.get('set-cookie').split(';')[0],
      )
    ).status,
    401,
  )
  await post('logout', {}, cookie)
  const again = await post('login', a)
  assert.deepEqual((await again.json()).user.favorites, { simulation: 'park' })
  const removed = await post(
    'favorite',
    { ...payload, id: null },
    again.headers.get('set-cookie').split(';')[0],
  )
  assert.deepEqual((await removed.json()).user.favorites, {})
})
