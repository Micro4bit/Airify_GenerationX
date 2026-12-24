import assert from 'node:assert/strict'
import test from 'node:test'
import { member, origin, MemberError } from './hostatom.ts'

const email = 'qa@example.test'
const profile = {
  id: '7',
  email,
  terms: '1',
  timeline: '0',
  nickname: 'Airify',
}
test('HostAtom uses the same cookie-backed contract for signup and login', async (t) => {
  const steps = [
    ['signup', { email, password: 'test-only' }],
    ['resend', { email }],
    ['verify', { email, token: '123456' }],
    ['session'],
    ['logout'],
    ['login', { email, password: 'test-only' }],
    ['accept', { nickname: 'Airify', confirmed: true, version: 1 }],
    ['allow', { confirmed: true, version: 1 }],
    ['withdraw', { confirmed: true, version: 1 }],
  ]
  assert.equal(origin, 'https://airify.micro4bit.com')
  for (const [action, body] of steps) {
    const request = t.mock.method(globalThis, 'fetch', async () =>
      Response.json(
        ['signup', 'logout', 'resend'].includes(action)
          ? { ok: true }
          : profile,
      ),
    )
    const result = await member(action, body)
    const [url, init] = request.mock.calls[0].arguments
    assert.equal(url, origin + '/api/member/' + action)
    assert.equal(init.credentials, 'include')
    assert.equal(init.method, 'POST')
    assert.deepEqual(init.headers, {
      Origin: origin,
      'Content-Type': 'application/json',
      'X-Airify': '1',
    })
    assert.deepEqual(
      JSON.parse(new TextDecoder().decode(init.body)),
      body ?? {},
    )
    if (result.id)
      assert.deepEqual(result, { ...profile, id: 7, terms: 1, timeline: 0 })
    request.mock.restore()
  }
})
test('OTP errors, throttling and malformed profiles never create a session', async (t) => {
  for (const [status, body] of [
    [401, {}],
    [429, {}],
    [200, { ok: true }],
    [200, { ...profile, timeline: null }],
  ]) {
    const request = t.mock.method(globalThis, 'fetch', async () =>
      Response.json(body, { status }),
    )
    await assert.rejects(
      member('verify', { email, token: '000000' }),
      (e) =>
        e instanceof MemberError && e.status === (status === 200 ? 0 : status),
    )
    request.mock.restore()
  }
})
