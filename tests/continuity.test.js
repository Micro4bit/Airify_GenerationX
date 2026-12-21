import test from 'node:test'
import assert from 'node:assert/strict'
import { createAuthClient } from '../apps/shared/auth-client.js'
import { createMemoryStorage } from '../apps/shared/auth-storage.js'
import { endpoint } from '../server.js'
import { once } from 'node:events'

const config = {
  mode: 'supabase',
  configured: true,
  supabaseUrl: 'http://localhost',
  supabaseAnonKey: 'demo-key',
}
const response = {
  access_token: 'new',
  refresh_token: 'next',
  expires_in: 3600,
  user: { id: 'one' },
}
async function setup(fetchImpl, expiresAt = 1) {
  const storage = createMemoryStorage()
  await storage.save({
    accessToken: 'sample',
    refreshToken: 'test',
    expiresAt,
    user: { id: 'one' },
  })
  return { storage, auth: createAuthClient({ ...config, storage, fetchImpl }) }
}
for (const status of [429, 503, 408]) {
  test(
    'retryable ' +
      status +
      ' preserves the refresh credential without authenticating',
    async () => {
      let first = true
      const { auth, storage } = await setup(async (url) => {
        if (first) {
          first = false
          return Response.json({}, { status, headers: { 'Retry-After': '30' } })
        }
        return Response.json(url.includes('token?') ? response : [])
      })
      const result = await auth.restoreSession()
      assert.equal(result.ok, false)
      assert.equal(result.retryAfterMs, 30000)
      assert.equal((await storage.load()).refreshToken, 'test')
      assert.equal((await auth.restoreSession()).session.user.id, 'one')
    },
  )
}
test('concurrent refreshes join and logout cancels delayed writes', async () => {
  let release,
    called,
    requests = 0
  const started = new Promise((resolve) => {
    called = resolve
  })
  const wait = new Promise((resolve) => {
    release = resolve
  })
  const { auth, storage } = await setup(async (url) => {
    if (url.includes('token?')) {
      requests++
      called()
      await wait
      return Response.json(response)
    }
    return Response.json([])
  })
  const pending = [auth.restoreSession(), auth.restoreSession()]
  await started
  await auth.signOut()
  release()
  for (const r of await Promise.all(pending)) assert.ok(!r.session)
  assert.equal(await storage.load(), null)
  assert.equal(requests, 1)
})
test('core returns temporary failure if role provider is unavailable', async (t) => {
  const server = endpoint('core', () => null, {
    auth: config,
    fetchImpl: async (url) =>
      url.endsWith('/user')
        ? Response.json({ id: '1' })
        : Response.json({}, { status: 503 }),
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const response = await fetch(
    'http://127.0.0.1:' + server.address().port + '/api/v1/snapshot',
    { headers: { Authorization: 'Bearer sample' } },
  )
  assert.equal(response.status, 503)
})
