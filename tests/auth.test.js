import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { endpoint, prepare, resolveServerAuthConfig } from '../server.js'
import { build } from '../engine/core.js'
import {
  createMemoryStorage,
  createWebStorage,
  createSecureStoreAdapter,
  SESSION_STORAGE_KEY,
} from '../apps/shared/auth-storage.js'
import {
  isAllowedRedirectUrl,
  parseAuthCallback,
} from '../apps/shared/auth-callback.js'
import {
  createAuthClient,
  isPublicClientKey,
  validateClientAuthConfig,
} from '../apps/shared/auth-client.js'

const sample = JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))

function makeJwt(payload) {
  const encode = (obj) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url')
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.sig`
}

test('resolveServerAuthConfig defaults to demo offline and detects missing auth config', () => {
  const demo = resolveServerAuthConfig({}, { envFile: null })
  assert.equal(demo.mode, 'demo')
  assert.equal(demo.configured, false)

  const missingAll = resolveServerAuthConfig(
    { AFGX_AUTH_MODE: 'supabase' },
    { envFile: null },
  )
  assert.equal(missingAll.mode, 'supabase')
  assert.equal(missingAll.configured, false)
  assert.deepEqual(missingAll.missing, ['SUPABASE_URL', 'SUPABASE_ANON_KEY'])

  const partial = resolveServerAuthConfig(
    { SUPABASE_URL: 'http://127.0.0.1:55321' },
    { envFile: null },
  )
  assert.equal(partial.mode, 'supabase')
  assert.equal(partial.configured, false)
  assert.deepEqual(partial.missing, ['SUPABASE_ANON_KEY'])

  const serviceJwt = makeJwt({ role: 'service_role' })
  assert.equal(isPublicClientKey(serviceJwt), false)
  assert.equal(isPublicClientKey('sb_secret_abc'), false)
  assert.equal(isPublicClientKey(makeJwt({ role: 'anon' })), true)

  const rejectedSecret = resolveServerAuthConfig(
    {
      AFGX_AUTH_MODE: 'supabase',
      SUPABASE_URL: 'http://127.0.0.1:55321',
      SUPABASE_ANON_KEY: serviceJwt,
    },
    { envFile: null },
  )
  assert.equal(rejectedSecret.configured, false)
  assert.match(rejectedSecret.missing[0], /SUPABASE_ANON_KEY/)
})

test('resolveServerAuthConfig loads .env without overriding explicit process env or --demo flag', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'afgx-env-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const envFile = join(dir, '.env')
  const anonJwt = makeJwt({ role: 'anon' })
  writeFileSync(
    envFile,
    `AFGX_AUTH_MODE=supabase\nSUPABASE_URL="http://127.0.0.1:55321"\nSUPABASE_ANON_KEY='${anonJwt}'\n`,
  )

  const loaded = resolveServerAuthConfig({}, { envFile })
  assert.equal(loaded.mode, 'supabase')
  assert.equal(loaded.configured, true)
  assert.equal(loaded.supabaseUrl, 'http://127.0.0.1:55321')

  const overriddenDemo = resolveServerAuthConfig({}, { envFile, argv: ['--demo'] })
  assert.equal(overriddenDemo.mode, 'demo')
  assert.equal(overriddenDemo.configured, false)
})

test('session storage adapters isolate auth state and sanitize corrupt entries', async () => {
  const map = new Map([['snapshot_cache', 'keep-me']])
  const fakeLocalStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  }
  const webStorage = createWebStorage(fakeLocalStorage)
  const session = {
    accessToken: 'acc-1',
    refreshToken: 'ref-1',
    expiresAt: Date.now() + 60_000,
    tokenType: 'bearer',
    user: {
      id: 'user-1',
      email: 'u@example.test',
      emailConfirmedAt: null,
      role: 'member',
      displayName: 'User One',
    },
  }
  await webStorage.save(session)
  assert.equal(map.get('snapshot_cache'), 'keep-me')
  assert.equal((await webStorage.load()).user.id, 'user-1')
  await webStorage.clear()
  assert.equal(await webStorage.load(), null)
  assert.equal(map.get('snapshot_cache'), 'keep-me')

  fakeLocalStorage.setItem(SESSION_STORAGE_KEY, '{corrupt')
  assert.equal(await webStorage.load(), null)
  assert.equal(fakeLocalStorage.getItem(SESSION_STORAGE_KEY), null)

  const secureMap = new Map()
  const secureStorage = createSecureStoreAdapter({
    getItemAsync: async (k) => secureMap.get(k) ?? null,
    setItemAsync: async (k, v) => {
      secureMap.set(k, v)
    },
    deleteItemAsync: async (k) => {
      secureMap.delete(k)
    },
  })
  await secureStorage.save(session)
  assert.equal((await secureStorage.load()).accessToken, 'acc-1')
  await secureStorage.clear()
  assert.equal(await secureStorage.load(), null)
  assert.throws(() => createSecureStoreAdapter({}))
})

test('callback parser enforces strict redirect allowlist and handles token_hash, session, and expired links', () => {
  assert.equal(isAllowedRedirectUrl('http://127.0.0.1:4200/auth/confirm'), true)
  assert.equal(isAllowedRedirectUrl('airify-generationx://auth/confirm'), true)
  assert.equal(isAllowedRedirectUrl('airify-generationx://auth/recovery'), true)
  assert.equal(isAllowedRedirectUrl('https://evil.example/steal'), false)
  assert.equal(isAllowedRedirectUrl('airify-generationx://other/path'), false)
  assert.equal(isAllowedRedirectUrl('javascript:alert(1)'), false)
  assert.equal(isAllowedRedirectUrl('http://127.0.0.1@evil.example/auth/confirm'), false)

  const disallowed = parseAuthCallback('https://evil.example/#access_token=a&refresh_token=b')
  assert.equal(disallowed.ok, false)
  assert.equal(disallowed.code, 'DISALLOWED_CALLBACK_URL')

  const expired = parseAuthCallback(
    'airify-generationx://auth/recovery#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
  )
  assert.equal(expired.ok, false)
  assert.equal(expired.code, 'OTP_EXPIRED')

  const tokenHash = parseAuthCallback(
    'http://127.0.0.1:4200/auth/confirm?token_hash=th_123&type=signup',
  )
  assert.equal(tokenHash.ok, true)
  assert.equal(tokenHash.mode, 'token_hash')
  assert.equal(tokenHash.tokenHash, 'th_123')

  const hashSession = parseAuthCallback(
    'airify-generationx://auth/recovery#access_token=at1&refresh_token=rt1&expires_in=3600&type=recovery',
  )
  assert.equal(hashSession.ok, true)
  assert.equal(hashSession.mode, 'session')
  assert.equal(hashSession.type, 'recovery')
  assert.equal(hashSession.session.accessToken, 'at1')
})

test('auth client refuses fake login in demo mode and handles offline/expired/error states cleanly', async () => {
  const demoClient = createAuthClient({ mode: 'demo' })
  assert.equal(demoClient.isConfigured(), false)
  const demoLogin = await demoClient.signIn({
    email: 'a@example.test',
    password: 'password123',
  })
  assert.equal(demoLogin.ok, false)
  assert.equal(demoLogin.code, 'DEMO_MODE_AUTH_DISABLED')

  const missingValidation = validateClientAuthConfig({
    mode: 'supabase',
    supabaseUrl: '',
    supabaseAnonKey: '',
  })
  assert.equal(missingValidation.configured, false)
  assert.deepEqual(missingValidation.missing, ['SUPABASE_URL', 'SUPABASE_ANON_KEY'])

  const storage = createMemoryStorage()
  let nowMs = 1_000_000
  const offlineClient = createAuthClient({
    mode: 'supabase',
    supabaseUrl: 'http://127.0.0.1:59999',
    supabaseAnonKey: makeJwt({ role: 'anon' }),
    storage,
    now: () => nowMs,
    fetchImpl: async () => {
      throw Error('ECONNREFUSED')
    },
  })
  const offlineSignIn = await offlineClient.signIn({
    email: 'a@example.test',
    password: 'password123',
  })
  assert.equal(offlineSignIn.ok, false)
  assert.equal(offlineSignIn.code, 'NETWORK_OFFLINE')

  await storage.save({
    accessToken: 'expired-token',
    refreshToken: 'expired-refresh',
    expiresAt: nowMs - 1000,
    tokenType: 'bearer',
    user: {
      id: 'u1',
      email: 'a@example.test',
      emailConfirmedAt: null,
      role: 'member',
      displayName: '',
    },
  })
  const expiredClient = createAuthClient({
    mode: 'supabase',
    supabaseUrl: 'http://127.0.0.1:55321',
    supabaseAnonKey: makeJwt({ role: 'anon' }),
    storage,
    now: () => nowMs,
    fetchImpl: async () =>
      new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 }),
  })
  const restored = await expiredClient.restoreSession()
  assert.equal(restored.ok, false)
  assert.equal(restored.code, 'SESSION_EXPIRED')
  assert.equal(await storage.load(), null)
})

test('server enforces Core auth separation while keeping public snapshot cache independent', async (t) => {
  const current = prepare(build(sample))
  const tokens = {
    'member-jwt': { id: 'u-member', email: 'm@example.test', role: 'member' },
    'core-jwt': { id: 'u-core', email: 'c@example.test', role: 'core_operator' },
  }
  const auth = {
    mode: 'supabase',
    configured: true,
    missing: [],
    supabaseUrl: 'http://127.0.0.1:55321',
    supabaseAnonKey: makeJwt({ role: 'anon' }),
    allowedRedirects: ['http://127.0.0.1:4200/auth/confirm'],
    mailCaptureUrl: 'http://127.0.0.1:55324',
    verifyToken: async (token) => {
      const hit = tokens[token]
      if (!hit) return { status: 401, code: 'INVALID_OR_EXPIRED_SESSION' }
      if (hit.role !== 'core_operator') {
        return { status: 403, code: 'CORE_ACCESS_DENIED', user: hit, role: hit.role }
      }
      return { status: 200, user: hit, role: hit.role }
    },
  }

  const userServer = endpoint('user', () => current, { auth }).listen(0, '127.0.0.1')
  const coreServer = endpoint('core', () => current, { auth }).listen(0, '127.0.0.1')
  await Promise.all([once(userServer, 'listening'), once(coreServer, 'listening')])
  t.after(() => {
    userServer.close()
    coreServer.close()
  })

  const userBase = `http://127.0.0.1:${userServer.address().port}`
  const coreBase = `http://127.0.0.1:${coreServer.address().port}`

  const userSnap = await fetch(`${userBase}/api/v1/snapshot`)
  assert.equal(userSnap.status, 200)
  assert.equal(
    userSnap.headers.get('cache-control'),
    'public, max-age=30, stale-if-error=300',
  )
  assert.equal(userSnap.headers.get('set-cookie'), null)

  const authCfg = await fetch(`${userBase}/api/v1/auth/config`)
  assert.equal(authCfg.status, 200)
  assert.equal(authCfg.headers.get('cache-control'), 'no-store')
  const cfgBody = await authCfg.json()
  assert.equal(cfgBody.mode, 'supabase')
  assert.equal(cfgBody.configured, true)
  assert.equal(cfgBody.supabaseAnonKey, auth.supabaseAnonKey)

  assert.equal((await fetch(`${userBase}/auth/confirm?token_hash=x`)).status, 200)
  assert.equal((await fetch(`${userBase}/../server.js`)).status, 404)

  const coreAnonPage = await fetch(`${coreBase}/`)
  assert.equal(coreAnonPage.status, 401)
  assert.equal(coreAnonPage.headers.get('cache-control'), 'no-store')
  assert.equal((await fetch(`${coreBase}/api/v1/snapshot`)).status, 401)

  const coreMemberApi = await fetch(`${coreBase}/api/v1/snapshot`, {
    headers: { Authorization: 'Bearer member-jwt' },
  })
  assert.equal(coreMemberApi.status, 403)
  const coreMemberPage = await fetch(`${coreBase}/`, {
    headers: { Authorization: 'Bearer member-jwt' },
  })
  assert.equal(coreMemberPage.status, 403)

  const coreOpApi = await fetch(`${coreBase}/api/v1/snapshot`, {
    headers: { Authorization: 'Bearer core-jwt' },
  })
  assert.equal(coreOpApi.status, 200)
  assert.equal(coreOpApi.headers.get('cache-control'), 'private, no-store')
  assert.match(coreOpApi.headers.get('vary'), /Authorization/)
  const coreJson = await coreOpApi.json()
  assert.ok(Array.isArray(coreJson.results[0].nodes))
})
