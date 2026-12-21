import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { endpoint, encode } from '../server.js'
const random = () => randomBytes(32).toString('hex')
async function server(t, viewKey) {
  let time = Date.now()
  const stamp = time
  const areas = {
    state: () => ({ enabled: true, observedAt: new Date(stamp).toISOString() }),
    get: (source, app) =>
      app === 'core'
        ? encode({ source, private: 'held-out' })
        : encode({ source, results: [] }),
  }
  const app = endpoint('user', () => null, {
    auth: { mode: 'trial' },
    areas,
    viewKey,
    secure: true,
    hostname: 'pilot.example',
    now: () => time,
  }).listen(0, '127.0.0.1')
  await once(app, 'listening')
  t.after(() => app.close())
  const request = (path, cookie = '', body, origin = 'https://pilot.example') =>
    fetch('http://127.0.0.1:' + app.address().port + '/engine/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { cookie, origin, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
  return { request, advance: (delta) => (time += delta) }
}
test('viewer remains simulation only without a key, even with trial cookies', async (t) => {
  const { request } = await server(t)
  assert.equal((await request('')).status, 200)
  assert.deepEqual(await (await request('access')).json(), {
    enabled: false,
    expiresAt: 0,
  })
  const sample = await (await request('sample')).json()
  assert.equal(sample.source, 'simulation')
  assert.equal(sample.results.length, 3)
  assert.doesNotMatch(JSON.stringify(sample), /held-out/)
  assert.equal(
    (await request('live', '__Host-afgx_trial=' + random())).status,
    401,
  )
  assert.equal((await request('unlock', '', { key: random() })).status, 403)
})
test('viewer checks same origin, read-only scope, revocation, expiry and freshness', async (t) => {
  const key = random(),
    { request, advance } = await server(t, key)
  assert.equal(
    (await request('unlock', '', { key }, 'https://unrelated.example')).status,
    403,
  )
  assert.equal((await request('unlock', '', { key: random() })).status, 401)
  const login = async () => {
    const ok = await request('unlock', '', { key })
    assert.equal(ok.status, 200)
    const header = ok.headers.get('set-cookie')
    assert.match(
      header,
      /^__Host-afgx_view=.*Path=\/; HttpOnly; SameSite=Strict; Max-Age=1800; Secure$/,
    )
    assert.ok(!(await ok.text()).includes(key))
    return header.split(';')[0]
  }
  let cookie = await login()
  const live = await request('live', cookie)
  assert.match(live.headers.get('cache-control'), /no-store/)
  assert.equal((await live.json()).private, 'held-out')
  assert.equal((await request('live', cookie, {})).status, 405)
  assert.equal((await request('logout', cookie, {})).status, 200)
  assert.equal((await request('live', cookie)).status, 401)
  cookie = await login()
  advance(1800000)
  assert.equal((await request('live', cookie)).status, 401)
  advance(5400000)
  assert.equal((await request('live', await login())).status, 503)
})
