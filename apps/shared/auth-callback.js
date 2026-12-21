// Strict redirect allowlist validation and callback/deep-link parsing across Web and Expo.

export const DEFAULT_ALLOWED_REDIRECTS = Object.freeze([
  'http://127.0.0.1:4200',
  'http://127.0.0.1:4200/',
  'http://127.0.0.1:4200/auth/callback',
  'http://127.0.0.1:4200/auth/confirm',
  'http://127.0.0.1:4200/auth/recovery',
  'http://localhost:4200',
  'http://localhost:4200/',
  'http://localhost:4200/auth/callback',
  'http://localhost:4200/auth/confirm',
  'http://localhost:4200/auth/recovery',
  'airify-generationx://auth/confirm',
  'airify-generationx://auth/recovery',
])

const ALLOWED_SCHEMES = new Set(['http', 'https', 'airify-generationx'])

function splitRawUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (!trimmed || /[\u0000-\u001f\u007f\s\\]/.test(trimmed)) return null

  const hashIndex = trimmed.indexOf('#')
  const beforeHash = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed
  const hash = hashIndex >= 0 ? trimmed.slice(hashIndex + 1) : ''

  const queryIndex = beforeHash.indexOf('?')
  const base = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : ''

  const match = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\/([^/]+)(\/.*)?$/.exec(base)
  if (!match) return null

  const scheme = match[1].toLowerCase()
  const authority = match[2]
  const path = match[3] || '/'

  if (!ALLOWED_SCHEMES.has(scheme)) return null
  if (!authority || authority.includes('@')) return null
  if (path.includes('..')) return null

  return {
    scheme,
    authority: authority.toLowerCase(),
    path,
    query,
    hash,
  }
}

function normalizeTarget(parts) {
  const cleanPath =
    parts.path.length > 1 && parts.path.endsWith('/')
      ? parts.path.slice(0, -1)
      : parts.path === '/'
        ? ''
        : parts.path
  return `${parts.scheme}://${parts.authority}${cleanPath}`
}

function parseParams(raw) {
  const params = {}
  if (!raw) return params
  for (const pair of raw.split('&')) {
    if (!pair) continue
    const idx = pair.indexOf('=')
    const k = idx >= 0 ? pair.slice(0, idx) : pair
    const v = idx >= 0 ? pair.slice(idx + 1) : ''
    try {
      const key = decodeURIComponent(k.replace(/\+/g, ' '))
      const val = decodeURIComponent(v.replace(/\+/g, ' '))
      if (key) params[key] = val
    } catch {
      // Ignore malformed percent-encoding.
    }
  }
  return params
}

export function isAllowedRedirectUrl(
  rawUrl,
  allowlist = DEFAULT_ALLOWED_REDIRECTS,
) {
  const parsed = splitRawUrl(rawUrl)
  if (!parsed) return false
  const target = normalizeTarget(parsed)
  for (const entry of allowlist || []) {
    const allowed = splitRawUrl(entry)
    if (allowed && normalizeTarget(allowed) === target) return true
  }
  return false
}

export function sanitizeRedirectTo(
  rawUrl,
  allowlist = DEFAULT_ALLOWED_REDIRECTS,
) {
  if (!isAllowedRedirectUrl(rawUrl, allowlist)) {
    throw Error('Disallowed redirect URL')
  }
  const parsed = splitRawUrl(rawUrl)
  return normalizeTarget(parsed)
}

export function parseAuthCallback(
  rawUrl,
  { allowlist = DEFAULT_ALLOWED_REDIRECTS, validateTarget = true } = {},
) {
  const parsed = splitRawUrl(rawUrl)
  if (!parsed) {
    return {
      ok: false,
      kind: 'rejected',
      code: 'DISALLOWED_CALLBACK_URL',
      message: 'ลิงก์ยืนยันหรือกู้คืนไม่ถูกต้อง',
    }
  }
  if (validateTarget && !isAllowedRedirectUrl(rawUrl, allowlist)) {
    return {
      ok: false,
      kind: 'rejected',
      code: 'DISALLOWED_CALLBACK_URL',
      message: 'ปลายทาง callback ไม่ได้รับอนุญาต',
    }
  }

  const queryParams = parseParams(parsed.query)
  const hashParams = parseParams(parsed.hash)
  const params = { ...queryParams, ...hashParams }

  if (params.error || params.error_code) {
    const errText = `${params.error_code || ''} ${params.error_description || ''} ${params.error || ''}`.toLowerCase()
    const expired = errText.includes('expired') || errText.includes('otp_expired')
    return {
      ok: false,
      kind: expired ? 'expired_link' : 'error',
      code: expired ? 'OTP_EXPIRED' : 'AUTH_CALLBACK_ERROR',
      message: expired
        ? 'ลิงก์หมดอายุหรือถูกใช้งานไปแล้ว กรุณาขอลิงก์ใหม่'
        : 'ไม่สามารถยืนยันลิงก์ได้ กรุณาลองใหม่อีกครั้ง',
    }
  }

  if (params.token_hash) {
    const type = params.type || 'signup'
    return {
      ok: true,
      mode: 'token_hash',
      type,
      tokenHash: params.token_hash,
      target: normalizeTarget(parsed),
    }
  }

  if (params.access_token && params.refresh_token) {
    const expiresIn = Number(params.expires_in)
    const expiresAtParam = Number(params.expires_at)
    const expiresAt = Number.isFinite(expiresAtParam)
      ? expiresAtParam * 1000
      : Date.now() + (Number.isFinite(expiresIn) ? expiresIn : 3600) * 1000
    return {
      ok: true,
      mode: 'session',
      type: params.type || 'signup',
      target: normalizeTarget(parsed),
      session: {
        accessToken: params.access_token,
        refreshToken: params.refresh_token,
        expiresAt,
        tokenType: params.token_type || 'bearer',
      },
    }
  }

  if (params.code) {
    return {
      ok: true,
      mode: 'pkce_code',
      code: params.code,
      type: params.type || 'signup',
      target: normalizeTarget(parsed),
    }
  }

  return {
    ok: false,
    kind: 'empty',
    code: 'NO_CALLBACK_PARAMS',
    message: 'ไม่พบข้อมูลยืนยันในลิงก์',
  }
}
