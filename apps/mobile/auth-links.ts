import { parseAuthCallback } from '../shared/auth-callback.js'

export const confirmUrl = 'airify-generationx://auth/confirm'
export const recoveryUrl = 'airify-generationx://auth/recovery'
export const allowedRedirects = [confirmUrl, recoveryUrl]

export function inspectLink(url: string) {
  const parsed = parseAuthCallback(url, { allowlist: allowedRedirects })
  if (!parsed.ok) return parsed
  const expectedType = parsed.target === recoveryUrl ? 'recovery' : 'signup'
  if (parsed.type !== expectedType) {
    return { ok: false as const, message: 'ประเภทลิงก์ไม่ตรงกับปลายทาง' }
  }
  return { ok: true as const, recovery: expectedType === 'recovery' }
}
