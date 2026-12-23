import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { endpoint, prepare, resolveServerAuthConfig } from '../server.js'
import { build } from '../engine/core.js'
import { annualScenario } from '../apps/shared/dose.js'
import { createAuthClient } from '../apps/shared/auth-client.js'
import {
  createSecureStoreAdapter,
  createWebStorage,
} from '../apps/shared/auth-storage.js'

function loadLocalServiceRoleKey() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return process.env.SUPABASE_SERVICE_ROLE_KEY
  }
  try {
    const out = execFileSync('supabase', ['status', '-o', 'env'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const match = /^SERVICE_ROLE_KEY="?(.*?)"?$/m.exec(out)
    if (match) return match[1]
  } catch {
    // The CLI may be absent or the local stack may be stopped.
  }
  throw Error('Start Supabase Local and put its CLI on PATH or set its local SUPABASE_SERVICE_ROLE_KEY')
}

async function waitForMail(mailpitUrl, recipientEmail, afterCount = 0) {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${mailpitUrl}/api/v1/messages`)
    assert.equal(res.ok, true)
    const list = await res.json()
    const matches = (list.messages || []).filter((m) =>
      (m.To || []).some((t) => t.Address?.toLowerCase() === recipientEmail.toLowerCase()),
    )
    if (matches.length > afterCount) {
      const detailRes = await fetch(`${mailpitUrl}/api/v1/message/${matches[0].ID}`)
      assert.equal(detailRes.ok, true)
      return await detailRes.json()
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw Error(`Timed out waiting for Mailpit message to ${recipientEmail}`)
}

function extractVerifyLink(mail) {
  const text = `${mail.Text || ''} ${mail.HTML || ''}`
  const match = /https?:\/\/127\.0\.0\.1:\d+\/auth\/v1\/verify\?[^\s)"<>]+/.exec(
    text,
  )
  assert.ok(match, 'Expected verification URL in captured email')
  return match[0].replace(/&amp;/g, '&')
}

function extractSixDigitCode(mail) {
  const match = /enter the code:\s*(\d{6})/i.exec(mail.Text || '')
  assert.ok(match, 'Expected 6-digit OTP code in captured email')
  return match[1]
}

test('local Supabase Auth, Mailpit capture, cross-platform session, RLS isolation, and Core RBAC', async (t) => {
  const auth = resolveServerAuthConfig(process.env, { envFile: '.env' })
  assert.equal(auth.mode, 'supabase')
  assert.equal(auth.configured, true)
  const mailpitUrl = auth.mailCaptureUrl || 'http://127.0.0.1:55324'
  for (const address of [auth.supabaseUrl, mailpitUrl]) {
    assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(address).hostname),
      'Integration tests require loopback Supabase and Mailpit endpoints')
  }
  const serviceKey = loadLocalServiceRoleKey()

  const createdUserIds = []
  const capturedMailIds = []

  t.after(async () => {
    for (const uid of createdUserIds) {
      await fetch(`${auth.supabaseUrl}/auth/v1/admin/users/${uid}`, {
        method: 'DELETE',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      }).catch(() => {})
    }
    if (capturedMailIds.length) {
      await fetch(`${mailpitUrl}/api/v1/messages`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: capturedMailIds }),
      }).catch(() => {})
    }
  })

  const runTag = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
  const emailA = `afgx-a-${runTag}@example.test`
  const emailB = `afgx-b-${runTag}@example.test`
  const emailCore = `afgx-core-${runTag}@example.test`
  const passA1 = 'AfGxPass!111'
  const passA2 = 'AfGxPass!222'
  const passB = 'AfGxPass!333'
  const passCore = 'AfGxCore!999'

  const webStorageMap = new Map()
  const webClient = createAuthClient({
    mode: 'supabase',
    supabaseUrl: auth.supabaseUrl,
    supabaseAnonKey: auth.supabaseAnonKey,
    storage: createWebStorage({
      getItem: (k) => webStorageMap.get(k) ?? null,
      setItem: (k, v) => webStorageMap.set(k, v),
      removeItem: (k) => webStorageMap.delete(k),
    }),
    defaultRedirectTo: 'http://127.0.0.1:4200/auth/confirm',
  })

  const secureMap = new Map()
  const mobileClient = createAuthClient({
    mode: 'supabase',
    supabaseUrl: auth.supabaseUrl,
    supabaseAnonKey: auth.supabaseAnonKey,
    storage: createSecureStoreAdapter({
      getItemAsync: async (k) => secureMap.get(k) ?? null,
      setItemAsync: async (k, v) => {
        secureMap.set(k, v)
      },
      deleteItemAsync: async (k) => {
        secureMap.delete(k)
      },
    }),
    defaultRedirectTo: 'airify-generationx://auth/confirm',
  })

  // 1. Signup requires email confirmation; sign-in before confirmation fails closed.
  const signUpA = await webClient.signUp({
    email: emailA,
    password: passA1,
    displayName: 'Tester A',
  })
  assert.equal(signUpA.ok, true)
  assert.equal(signUpA.code, 'SIGNUP_CONFIRMATION_REQUIRED')
  assert.equal(signUpA.needsEmailConfirmation, true)
  assert.equal(signUpA.session, null)
  createdUserIds.push(signUpA.user.id)

  const prematureSignIn = await webClient.signIn({ email: emailA, password: passA1 })
  assert.equal(prematureSignIn.ok, false)
  assert.equal(prematureSignIn.code, 'EMAIL_NOT_CONFIRMED')

  // 2. Capture confirmation email from Mailpit and process Web callback URL.
  const confirmMailA = await waitForMail(mailpitUrl, emailA)
  capturedMailIds.push(confirmMailA.ID)
  const verifyLinkA = extractVerifyLink(confirmMailA)
  const verifyResA = await fetch(verifyLinkA, { redirect: 'manual' })
  assert.equal(verifyResA.status, 303)
  const callbackUrlA = verifyResA.headers.get('location')
  assert.ok(callbackUrlA.startsWith('http://127.0.0.1:4200/auth/confirm'))

  const verifiedA = await webClient.handleCallback(callbackUrlA)
  assert.equal(verifiedA.ok, true)
  assert.equal(verifiedA.code, 'EMAIL_VERIFIED')
  assert.equal(verifiedA.user.id, signUpA.user.id)
  assert.equal(verifiedA.user.role, 'member')

  // 3. Wrong password fails; Mobile signs into the exact same account ID.
  const wrongPass = await mobileClient.signIn({ email: emailA, password: 'WrongPassword1!' })
  assert.equal(wrongPass.ok, false)
  assert.equal(wrongPass.code, 'INVALID_CREDENTIALS')

  const mobileSignInA = await mobileClient.signIn({ email: emailA, password: passA1 })
  assert.equal(mobileSignInA.ok, true)
  assert.equal(mobileSignInA.user.id, verifiedA.user.id)
  assert.equal(mobileSignInA.user.role, 'member')

  // 4. Signup User B and verify via 6-digit OTP code from Mailpit.
  const signUpB = await createAuthClient({
    mode: 'supabase',
    supabaseUrl: auth.supabaseUrl,
    supabaseAnonKey: auth.supabaseAnonKey,
  }).signUp({ email: emailB, password: passB, displayName: 'Tester B' })
  assert.equal(signUpB.ok, true)
  createdUserIds.push(signUpB.user.id)

  const confirmMailB = await waitForMail(mailpitUrl, emailB)
  capturedMailIds.push(confirmMailB.ID)
  const otpB = extractSixDigitCode(confirmMailB)
  const clientB = createAuthClient({
    mode: 'supabase',
    supabaseUrl: auth.supabaseUrl,
    supabaseAnonKey: auth.supabaseAnonKey,
  })
  const verifiedB = await clientB.verifyEmail({
    email: emailB,
    token: otpB,
    type: 'signup',
  })
  assert.equal(verifiedB.ok, true)
  assert.equal(verifiedB.user.id, signUpB.user.id)

  // 5. RLS isolation: User A cannot read or mutate User B, nor escalate role.
  const tokenA = (await webClient.restoreSession()).session.accessToken
  const choice = async (token, action, version = 1) => {
    const response = await fetch(auth.supabaseUrl + '/rest/v1/rpc/airify_choices', {
      method: 'POST',
      headers: { apikey: auth.supabaseAnonKey, Authorization: 'Bearer ' + token, 'Content-Type':'application/json' },
      body: JSON.stringify({ action, policy_version: version }),
    })
    if (!response.ok) return response.status
    return response.json()
  }
  assert.equal(await choice(tokenA, 'allow'), 400)
  assert.equal(await choice(tokenA, 'accept', 0), 400)
  assert.equal((await choice(tokenA, 'accept')).terms, true)
  assert.equal((await choice(tokenA, 'allow')).timeline, true)
  assert.equal((await choice(tokenA, 'read')).timeline, true)
  assert.equal((await choice(verifiedB.session.accessToken, 'read')).terms, false)
  assert.equal((await choice(tokenA, 'withdraw')).timeline, false)
  const readOwnProfile = await webClient.updateProfile({ displayName: 'Updated A' })
  assert.equal(readOwnProfile.ok, true)
  assert.equal(readOwnProfile.user.displayName, 'Updated A')

  const readBProfile = await fetch(
    `${auth.supabaseUrl}/rest/v1/profiles?id=eq.${signUpB.user.id}&select=*`,
    {
      headers: {
        apikey: auth.supabaseAnonKey,
        Authorization: `Bearer ${tokenA}`,
      },
    },
  )
  assert.equal(readBProfile.status, 200)
  assert.deepEqual(await readBProfile.json(), [])

  const writeBProfile = await fetch(
    `${auth.supabaseUrl}/rest/v1/profiles?id=eq.${signUpB.user.id}`,
    {
      method: 'PATCH',
      headers: {
        apikey: auth.supabaseAnonKey,
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({ display_name: 'Hacked B' }),
    },
  )
  assert.equal(writeBProfile.status, 200)
  assert.deepEqual(await writeBProfile.json(), [])

  const escalateRole = await fetch(
    `${auth.supabaseUrl}/rest/v1/user_roles?user_id=eq.${signUpA.user.id}`,
    {
      method: 'PATCH',
      headers: {
        apikey: auth.supabaseAnonKey,
        Authorization: `Bearer ${tokenA}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'core_operator' }),
    },
  )
  assert.equal(escalateRole.ok, false)

  // 6. Password recovery via Mailpit -> Expo deep link -> update password -> reused link expired.
  const resetReq = await mobileClient.requestPasswordReset({
    email: emailA,
    redirectTo: 'airify-generationx://auth/recovery',
  })
  assert.equal(resetReq.ok, true)
  const recoveryMail = await waitForMail(mailpitUrl, emailA, 1)
  capturedMailIds.push(recoveryMail.ID)
  extractSixDigitCode(recoveryMail)
  const recoveryVerifyLink = extractVerifyLink(recoveryMail)

  const recoveryRedirectRes = await fetch(recoveryVerifyLink, { redirect: 'manual' })
  assert.equal(recoveryRedirectRes.status, 303)
  const deepLinkUrl = recoveryRedirectRes.headers.get('location')
  assert.ok(deepLinkUrl.startsWith('airify-generationx://auth/recovery#'))

  const recoveryCallback = await mobileClient.handleCallback(deepLinkUrl)
  assert.equal(recoveryCallback.ok, true)
  assert.equal(recoveryCallback.code, 'RECOVERY_SESSION_ACTIVE')

  const updatedPass = await mobileClient.updatePassword({ newPassword: passA2 })
  assert.equal(updatedPass.ok, true)

  // Reusing consumed recovery link fails with OTP_EXPIRED.
  const reuseRes = await fetch(recoveryVerifyLink, { redirect: 'manual' })
  const reuseLoc = reuseRes.headers.get('location')
  const reuseHandled = await mobileClient.handleCallback(reuseLoc)
  assert.equal(reuseHandled.ok, false)
  assert.equal(reuseHandled.code, 'OTP_EXPIRED')

  await mobileClient.signOut()
  assert.equal(secureMap.size, 0)
  assert.equal((await mobileClient.signIn({ email: emailA, password: passA1 })).ok, false)
  assert.equal((await mobileClient.signIn({ email: emailA, password: passA2 })).ok, true)

  // 7. Real CoreEngine (4100) vs User (4200) access control with live Supabase tokens.
  const createCoreUser = await fetch(`${auth.supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: emailCore,
      password: passCore,
      email_confirm: true,
      user_metadata: { display_name: 'Core Operator' },
    }),
  })
  assert.equal(createCoreUser.ok, true)
  const coreUserData = await createCoreUser.json()
  createdUserIds.push(coreUserData.id)

  const grantCoreRole = await fetch(
    `${auth.supabaseUrl}/rest/v1/user_roles?user_id=eq.${coreUserData.id}`,
    {
      method: 'PATCH',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'core_operator' }),
    },
  )
  assert.equal(grantCoreRole.ok, true)

  const snapshot = prepare(build(JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))))
  const userSrv = endpoint('user', () => snapshot, { auth }).listen(0, '127.0.0.1')
  const coreSrv = endpoint('core', () => snapshot, { auth }).listen(0, '127.0.0.1')
  await Promise.all([once(userSrv, 'listening'), once(coreSrv, 'listening')])
  t.after(() => {
    userSrv.close()
    coreSrv.close()
  })

  const userUrl = `http://127.0.0.1:${userSrv.address().port}`
  const coreUrl = `http://127.0.0.1:${coreSrv.address().port}`

  const snapRes = await fetch(`${userUrl}/api/v1/snapshot`)
  assert.equal(snapRes.status, 200)
  const snapJson = await snapRes.json()
  assert.deepEqual(
    snapJson.results.map((r) => annualScenario(r.pm25, 0.5, 1, 70).toFixed(3)),
    ['0.239', '0.206', '0.255'],
  )

  // Member A denied on Core.
  const freshMemberLogin = await webClient.signIn({ email: emailA, password: passA2 })
  assert.equal(freshMemberLogin.ok, true)
  assert.equal(
    (
      await fetch(`${coreUrl}/api/v1/snapshot`, {
        headers: { Authorization: `Bearer ${freshMemberLogin.session.accessToken}` },
      })
    ).status,
    403,
  )
  const memberCoreFormLogin = await fetch(`${coreUrl}/api/v1/core/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: emailA, password: passA2 }),
  })
  assert.equal(memberCoreFormLogin.status, 403)
  assert.equal(memberCoreFormLogin.headers.get('set-cookie'), null)

  // Core operator allowed via login cookie and Bearer token.
  const opCoreFormLogin = await fetch(`${coreUrl}/api/v1/core/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: emailCore, password: passCore }),
  })
  assert.equal(opCoreFormLogin.status, 200)
  const setCookie = opCoreFormLogin.headers.get('set-cookie')
  assert.match(setCookie, /afgx_core_session=/)
  assert.match(setCookie, /HttpOnly/)
  const cookiePair = setCookie.split(';')[0]

  const opCorePage = await fetch(`${coreUrl}/`, {
    headers: { Cookie: cookiePair },
  })
  assert.equal(opCorePage.status, 200)
  const opCoreSnap = await fetch(`${coreUrl}/api/v1/snapshot`, {
    headers: { Cookie: cookiePair },
  })
  assert.equal(opCoreSnap.status, 200)
  assert.equal(opCoreSnap.headers.get('cache-control'), 'private, no-store')
  const coreSnapJson = await opCoreSnap.json()
  assert.ok(Array.isArray(coreSnapJson.results[0].nodes))
})
