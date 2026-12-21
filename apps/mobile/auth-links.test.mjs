import assert from 'node:assert/strict'
import test from 'node:test'
import { confirmUrl, inspectLink, recoveryUrl } from './auth-links.ts'

test('native confirmation and recovery accept only their matching callback types', () => {
  assert.deepEqual(inspectLink(`${confirmUrl}?token_hash=fake&type=signup`), {
    ok: true,
    recovery: false,
  })
  assert.deepEqual(
    inspectLink(`${recoveryUrl}?token_hash=fake&type=recovery`),
    { ok: true, recovery: true },
  )
  assert.equal(
    inspectLink(`${confirmUrl}?token_hash=fake&type=recovery`).ok,
    false,
  )
  assert.equal(
    inspectLink(`${recoveryUrl}?token_hash=fake&type=signup`).ok,
    false,
  )
  assert.equal(
    inspectLink(`${recoveryUrl}#error_code=otp_expired`).code,
    'OTP_EXPIRED',
  )
})

test('native callbacks refuse web, untrusted hosts, and unrelated routes', () => {
  for (const target of [
    'http://127.0.0.1:4200/auth/confirm',
    'airify-generationx://auth.evil/confirm',
    'airify-generationx://auth@other/confirm',
    'airify-generationx://auth/other',
  ]) {
    assert.equal(
      inspectLink(`${target}?token_hash=fake&type=signup`).code,
      'DISALLOWED_CALLBACK_URL',
    )
  }
})
