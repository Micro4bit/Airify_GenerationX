// Shared Supabase Auth + Profile/Role interface for Web, Expo Mobile, and Node.
// Uses standard fetch without CDN scripts or server secrets.

import {
  DEFAULT_ALLOWED_REDIRECTS,
  parseAuthCallback,
  sanitizeRedirectTo,
} from './auth-callback.js'
import { createMemoryStorage } from './auth-storage.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_LENGTH = 8
const REFRESH_BUFFER_MS = 30_000

function decodeJwtPayload(token) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    if (typeof atob === 'function') {
      return JSON.parse(atob(pad))
    }
    if (typeof Buffer !== 'undefined') {
      return JSON.parse(Buffer.from(pad, 'base64').toString('utf8'))
    }
  } catch {
    return null
  }
  return null
}

export function isPublicClientKey(key) {
  if (typeof key !== 'string' || !key.trim()) return false
  const trimmed = key.trim()
  if (trimmed.startsWith('sb_secret_')) return false
  const payload = decodeJwtPayload(trimmed)
  if (payload && payload.role === 'service_role') return false
  return true
}

export function validateClientAuthConfig(config = {}) {
  const mode = config.mode === 'supabase' ? 'supabase' : 'demo'
  if (mode === 'demo') {
    return { mode: 'demo', configured: false, missing: [] }
  }
  const missing = []
  const url =
    typeof config.supabaseUrl === 'string' ? config.supabaseUrl.trim() : ''
  const key =
    typeof config.supabaseAnonKey === 'string'
      ? config.supabaseAnonKey.trim()
      : ''
  if (!url || !/^https?:\/\/[^/\s]+/i.test(url)) missing.push('SUPABASE_URL')
  if (!key) missing.push('SUPABASE_ANON_KEY')
  else if (!isPublicClientKey(key))
    missing.push('SUPABASE_ANON_KEY (public key only)')
  return {
    mode: 'supabase',
    configured: missing.length === 0,
    missing,
  }
}

export async function loadWebAuthConfig(fetchImpl = globalThis.fetch) {
  try {
    const res = await fetchImpl('/api/v1/auth/config', { cache: 'no-store' })
    if (!res.ok) throw Error('Config fetch failed')
    return await res.json()
  } catch {
    return {
      mode: 'demo',
      configured: false,
      missing: [],
      supabaseUrl: null,
      supabaseAnonKey: null,
      allowedRedirects: [...DEFAULT_ALLOWED_REDIRECTS],
      mailCaptureHint: null,
    }
  }
}

function mapSupabaseError(status, payload) {
  const rawCode = String(
    payload?.error_code || payload?.code || payload?.error || '',
  ).toLowerCase()
  const rawMsg = String(
    payload?.msg || payload?.message || payload?.error_description || '',
  ).toLowerCase()
  const combined = `${rawCode} ${rawMsg}`

  if (
    status === 429 ||
    combined.includes('rate_limit') ||
    combined.includes('over_email')
  ) {
    return {
      code: 'RATE_LIMITED',
      message: 'ส่งคำขอถี่เกินไป กรุณารอสักครู่แล้วลองใหม่',
    }
  }
  if (combined.includes('email_not_confirmed')) {
    return {
      code: 'EMAIL_NOT_CONFIRMED',
      message: 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ',
    }
  }
  if (
    combined.includes('invalid_credentials') ||
    combined.includes('invalid login credentials') ||
    combined.includes('invalid_grant')
  ) {
    return {
      code: 'INVALID_CREDENTIALS',
      message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
    }
  }
  if (
    combined.includes('user_already_exists') ||
    combined.includes('already been registered')
  ) {
    return {
      code: 'USER_ALREADY_EXISTS',
      message: 'อีเมลนี้ลงทะเบียนไว้แล้ว',
    }
  }
  if (combined.includes('otp_expired') || combined.includes('expired')) {
    return {
      code: 'OTP_EXPIRED',
      message: 'รหัสหรือลิงก์หมดอายุแล้ว กรุณาขอใหม่',
    }
  }
  if (
    combined.includes('weak_password') ||
    combined.includes('password should be at least')
  ) {
    return {
      code: 'WEAK_PASSWORD',
      message: `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`,
    }
  }
  if (combined.includes('same_password')) {
    return {
      code: 'WEAK_PASSWORD',
      message: 'รหัสผ่านใหม่ต้องต่างจากรหัสผ่านเดิม',
    }
  }
  if (
    status === 401 ||
    status === 403 ||
    combined.includes('bad_jwt') ||
    combined.includes('invalid_token')
  ) {
    return {
      code: 'SESSION_EXPIRED',
      message: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่',
    }
  }
  return {
    code: 'AUTH_ERROR',
    message: 'ดำเนินการบัญชีไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองใหม่',
  }
}

export function createAuthClient(options = {}) {
  const validation = validateClientAuthConfig(options)
  const mode = validation.mode
  const baseUrl =
    typeof options.supabaseUrl === 'string'
      ? options.supabaseUrl.trim().replace(/\/+$/, '')
      : ''
  const anonKey =
    typeof options.supabaseAnonKey === 'string'
      ? options.supabaseAnonKey.trim()
      : ''
  const storage = options.storage || createMemoryStorage()
  const fetchImpl = options.fetchImpl || globalThis.fetch
  const allowedRedirects = options.allowedRedirects || DEFAULT_ALLOWED_REDIRECTS
  const defaultRedirectTo = options.defaultRedirectTo || null
  const now = typeof options.now === 'function' ? options.now : () => Date.now()
  const timeoutMs = Number.isFinite(options.timeoutMs)
    ? options.timeoutMs
    : 8000
  const listeners = new Set()
  let restoring = null
  let revision = 0
  function transient(res) {
    if (
      !res.offline &&
      res.status !== 429 &&
      res.status !== 408 &&
      res.status < 500
    )
      return null
    const code = res.offline
      ? 'NETWORK_OFFLINE'
      : res.status === 429
        ? 'RATE_LIMITED'
        : 'SERVICE_UNAVAILABLE'
    return fail(code, 'ยังยืนยันบัญชีไม่ได้ กรุณาลองใหม่ภายหลัง', {
      retryAfterMs: res.retryAfterMs || 15000,
    })
  }
  async function stillCurrent(previous, version) {
    const current = await storage.load()
    return (
      version === revision && current?.refreshToken === previous.refreshToken
    )
  }

  function notify(state) {
    for (const listener of listeners) {
      try {
        listener(state)
      } catch {
        // Ignore UI subscriber errors.
      }
    }
  }

  function fail(code, message, extra = {}) {
    return { ok: false, mode, code, message, ...extra }
  }

  function ensureReady() {
    if (mode === 'demo') {
      return fail(
        'DEMO_MODE_AUTH_DISABLED',
        'กำลังทำงานในโหมดออฟไลน์จำลอง ยังไม่ได้เปิดใช้งานระบบบัญชี',
      )
    }
    if (!validation.configured) {
      return fail(
        'AUTH_CONFIG_MISSING',
        `การตั้งค่าบัญชีไม่ครบ: ${validation.missing.join(', ')}`,
        { missing: [...validation.missing] },
      )
    }
    if (typeof fetchImpl !== 'function') {
      return fail('NETWORK_OFFLINE', 'ไม่พบตัวเชื่อมต่อเครือข่ายสำหรับบัญชี')
    }
    return null
  }

  async function requestJson(path, { method = 'GET', body, token } = {}) {
    const controller =
      typeof AbortController === 'function' ? new AbortController() : null
    const timer = controller
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null
    try {
      const headers = {
        apikey: anonKey,
        Accept: 'application/json',
      }
      if (token) headers.Authorization = `Bearer ${token}`
      if (body !== undefined) headers['Content-Type'] = 'application/json'

      const res = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller ? controller.signal : undefined,
      })
      const text = await res.text()
      let data = null
      if (text) {
        try {
          data = JSON.parse(text)
        } catch {
          data = null
        }
      }
      const delay = res.headers?.get?.('Retry-After')
      const retryAfterMs = !delay
        ? 0
        : /^\d+$/.test(delay)
          ? +delay * 1000
          : Math.max(0, Date.parse(delay) - now())
      return { ok: res.ok, status: res.status, data, retryAfterMs }
    } catch {
      return { ok: false, status: 0, offline: true, data: null }
    } finally {
      if (timer) clearTimeout(timer)
    }
  }

  async function fetchRoleAndProfile(
    accessToken,
    userId,
    fallbackDisplayName = '',
  ) {
    let role = 'member'
    let displayName = fallbackDisplayName
    const roleRes = await requestJson(
      `/rest/v1/user_roles?user_id=eq.${encodeURIComponent(userId)}&select=role`,
      { token: accessToken },
    )
    if (
      roleRes.ok &&
      Array.isArray(roleRes.data) &&
      roleRes.data[0]?.role === 'core_operator'
    ) {
      role = 'core_operator'
    }
    const profileRes = await requestJson(
      `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=display_name`,
      { token: accessToken },
    )
    if (
      profileRes.ok &&
      Array.isArray(profileRes.data) &&
      typeof profileRes.data[0]?.display_name === 'string'
    ) {
      displayName = profileRes.data[0].display_name
    }
    return { role, displayName }
  }

  async function buildAndSaveSession(
    rawSession,
    rawUser,
    previous,
    version = revision,
  ) {
    const userPayload = rawUser || rawSession?.user
    if (
      !rawSession?.access_token ||
      !rawSession?.refresh_token ||
      !userPayload?.id
    ) {
      return null
    }
    const expiresAt = Number.isFinite(rawSession.expires_at)
      ? rawSession.expires_at * 1000
      : now() + (Number(rawSession.expires_in) || 3600) * 1000
    const metaName =
      typeof userPayload.user_metadata?.display_name === 'string'
        ? userPayload.user_metadata.display_name
        : ''
    const { role, displayName } = await fetchRoleAndProfile(
      rawSession.access_token,
      userPayload.id,
      metaName,
    )
    const session = {
      accessToken: rawSession.access_token,
      refreshToken: rawSession.refresh_token,
      expiresAt,
      tokenType: rawSession.token_type || 'bearer',
      user: {
        id: userPayload.id,
        email: userPayload.email || '',
        emailConfirmedAt: userPayload.email_confirmed_at || null,
        role,
        displayName,
      },
    }
    if (
      version !== revision ||
      (previous && !(await stillCurrent(previous, version)))
    )
      return null
    await storage.save(session)
    notify({ mode, session, user: session.user })
    return session
  }

  function resolveRedirect(redirectTo) {
    const candidate = redirectTo ?? defaultRedirectTo
    if (!candidate) return { ok: true, redirectTo: null }
    try {
      return {
        ok: true,
        redirectTo: sanitizeRedirectTo(candidate, allowedRedirects),
      }
    } catch {
      return fail('DISALLOWED_REDIRECT', 'ปลายทางลิงก์ยืนยันไม่ได้รับอนุญาต')
    }
  }

  function normalizeEmail(email) {
    const value = typeof email === 'string' ? email.trim().toLowerCase() : ''
    return EMAIL_RE.test(value) ? value : null
  }

  async function refreshWithToken(previous, version) {
    const { refreshToken } = previous
    const res = await requestJson('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    })
    if (!(await stillCurrent(previous, version)))
      return fail('SESSION_CHANGED', 'บัญชีเปลี่ยนแล้ว')
    const temporary = transient(res)
    if (temporary) return temporary
    if (!res.ok) {
      if (![400, 401, 403].includes(res.status))
        return fail('AUTH_ERROR', 'ไม่สามารถตรวจสอบบัญชีได้')
      await storage.clear()
      notify({ mode, session: null, user: null })
      return fail('SESSION_EXPIRED', 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่')
    }
    const session = await buildAndSaveSession(
      res.data,
      res.data?.user,
      previous,
      version,
    )
    if (!session) return fail('SESSION_CHANGED', 'ไม่สามารถคืนเซสชันเดิมได้')
    return {
      ok: true,
      mode,
      code: 'SESSION_ACTIVE',
      session,
      user: session.user,
      needsEmailConfirmation: false,
      message: 'กู้คืนเซสชันสำเร็จ',
    }
  }

  async function restore(version) {
    if (mode === 'demo') {
      return {
        ok: true,
        mode: 'demo',
        code: 'DEMO_MODE',
        session: null,
        user: null,
        needsEmailConfirmation: false,
        message: 'โหมดออฟไลน์จำลอง',
      }
    }
    const blocked = ensureReady()
    if (blocked) return blocked

    const stored = await storage.load()
    if (!stored) {
      return {
        ok: true,
        mode,
        code: 'SESSION_NONE',
        session: null,
        user: null,
        needsEmailConfirmation: false,
        message: 'ยังไม่มีการเข้าสู่ระบบ',
      }
    }

    if (stored.expiresAt <= now() + REFRESH_BUFFER_MS) {
      return refreshWithToken(stored, version)
    }

    const userRes = await requestJson('/auth/v1/user', {
      token: stored.accessToken,
    })
    const temporary = transient(userRes)
    if (temporary) return temporary
    if (userRes.offline) {
      return fail('NETWORK_OFFLINE', 'ไม่สามารถยืนยันเซสชันได้ (เครือข่ายออฟไลน์)')
    }
    if (!userRes.ok) {
      return refreshWithToken(stored, version)
    }

    const metaName =
      typeof userRes.data?.user_metadata?.display_name === 'string'
        ? userRes.data.user_metadata.display_name
        : stored.user.displayName
    const { role, displayName } = await fetchRoleAndProfile(
      stored.accessToken,
      userRes.data.id,
      metaName,
    )
    const verifiedSession = {
      ...stored,
      user: {
        id: userRes.data.id,
        email: userRes.data.email || stored.user.email,
        emailConfirmedAt: userRes.data.email_confirmed_at || null,
        role,
        displayName,
      },
    }
    if (!(await stillCurrent(stored, version)))
      return fail('SESSION_CHANGED', 'บัญชีเปลี่ยนแล้ว')
    notify({ mode, session: verifiedSession, user: verifiedSession.user })
    return {
      ok: true,
      mode,
      code: 'SESSION_ACTIVE',
      session: verifiedSession,
      user: verifiedSession.user,
      needsEmailConfirmation: false,
      message: 'เซสชันพร้อมใช้งาน',
    }
  }

  return {
    getMode: () => mode,
    isConfigured: () => validation.configured,
    getMissingConfig: () => [...validation.missing],
    onAuthStateChange(listener) {
      if (typeof listener !== 'function') return () => {}
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    async signUp({ email, password, displayName = '', redirectTo } = {}) {
      const blocked = ensureReady()
      if (blocked) return blocked
      const cleanEmail = normalizeEmail(email)
      if (!cleanEmail) return fail('INVALID_EMAIL', 'รูปแบบอีเมลไม่ถูกต้อง')
      if (
        typeof password !== 'string' ||
        password.length < MIN_PASSWORD_LENGTH
      ) {
        return fail(
          'WEAK_PASSWORD',
          `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`,
        )
      }
      const redirect = resolveRedirect(redirectTo)
      if (!redirect.ok) return redirect

      const query = redirect.redirectTo
        ? `?redirect_to=${encodeURIComponent(redirect.redirectTo)}`
        : ''
      const cleanName =
        typeof displayName === 'string' ? displayName.trim().slice(0, 120) : ''
      const res = await requestJson(`/auth/v1/signup${query}`, {
        method: 'POST',
        body: {
          email: cleanEmail,
          password,
          data: cleanName ? { display_name: cleanName } : {},
        },
      })
      if (res.offline) {
        return fail(
          'NETWORK_OFFLINE',
          'ไม่สามารถเชื่อมต่อระบบบัญชีได้ (เครือข่ายออฟไลน์)',
        )
      }
      if (!res.ok) {
        const mapped = mapSupabaseError(res.status, res.data)
        return fail(mapped.code, mapped.message)
      }

      if (res.data?.access_token && res.data?.refresh_token) {
        const session = await buildAndSaveSession(res.data, res.data.user)
        return {
          ok: true,
          mode,
          code: 'SIGNED_UP',
          session,
          user: session?.user || null,
          needsEmailConfirmation: false,
          message: 'สมัครสมาชิกสำเร็จ',
        }
      }

      const rawUser = res.data?.user || res.data
      if (
        Array.isArray(rawUser?.identities) &&
        rawUser.identities.length === 0
      ) {
        return fail('USER_ALREADY_EXISTS', 'อีเมลนี้ลงทะเบียนไว้แล้ว')
      }

      return {
        ok: true,
        mode,
        code: 'SIGNUP_CONFIRMATION_REQUIRED',
        session: null,
        user: rawUser?.id
          ? {
              id: rawUser.id,
              email: rawUser.email || cleanEmail,
              emailConfirmedAt: rawUser.email_confirmed_at || null,
              role: 'member',
              displayName: cleanName,
            }
          : null,
        needsEmailConfirmation: true,
        message: 'ส่งลิงก์ยืนยันไปที่อีเมลแล้ว กรุณายืนยันก่อนเข้าสู่ระบบ',
      }
    },

    async resendConfirmation({ email, redirectTo } = {}) {
      const blocked = ensureReady()
      if (blocked) return blocked
      const cleanEmail = normalizeEmail(email)
      if (!cleanEmail) return fail('INVALID_EMAIL', 'รูปแบบอีเมลไม่ถูกต้อง')
      const redirect = resolveRedirect(redirectTo)
      if (!redirect.ok) return redirect

      const query = redirect.redirectTo
        ? `?redirect_to=${encodeURIComponent(redirect.redirectTo)}`
        : ''
      const res = await requestJson(`/auth/v1/resend${query}`, {
        method: 'POST',
        body: { type: 'signup', email: cleanEmail },
      })
      if (res.offline) {
        return fail(
          'NETWORK_OFFLINE',
          'ไม่สามารถเชื่อมต่อระบบบัญชีได้ (เครือข่ายออฟไลน์)',
        )
      }
      if (!res.ok) {
        const mapped = mapSupabaseError(res.status, res.data)
        return fail(mapped.code, mapped.message)
      }
      return {
        ok: true,
        mode,
        code: 'CONFIRMATION_RESENT',
        session: null,
        user: null,
        needsEmailConfirmation: true,
        message: 'ส่งอีเมลยืนยันซ้ำเรียบร้อยแล้ว',
      }
    },

    async verifyEmail({ tokenHash, email, token, type = 'signup' } = {}) {
      const blocked = ensureReady()
      if (blocked) return blocked
      let body
      if (typeof tokenHash === 'string' && tokenHash.trim()) {
        body = { type, token_hash: tokenHash.trim() }
      } else {
        const cleanEmail = normalizeEmail(email)
        const cleanToken = typeof token === 'string' ? token.trim() : ''
        if (!cleanEmail || !cleanToken) {
          return fail('INVALID_EMAIL', 'กรุณาระบุอีเมลและรหัสยืนยันให้ครบ')
        }
        body = { type, email: cleanEmail, token: cleanToken }
      }

      const res = await requestJson('/auth/v1/verify', { method: 'POST', body })
      if (res.offline) {
        return fail(
          'NETWORK_OFFLINE',
          'ไม่สามารถเชื่อมต่อระบบบัญชีได้ (เครือข่ายออฟไลน์)',
        )
      }
      if (!res.ok) {
        const mapped = mapSupabaseError(res.status, res.data)
        return fail(mapped.code, mapped.message)
      }
      const session = await buildAndSaveSession(res.data, res.data?.user)
      return {
        ok: true,
        mode,
        code:
          type === 'recovery' ? 'RECOVERY_SESSION_ACTIVE' : 'EMAIL_VERIFIED',
        recovery: type === 'recovery',
        session,
        user: session?.user || null,
        needsEmailConfirmation: false,
        message:
          type === 'recovery'
            ? 'ยืนยันการกู้คืนรหัสผ่านสำเร็จ กรุณาตั้งรหัสผ่านใหม่'
            : 'ยืนยันอีเมลสำเร็จ',
      }
    },

    async signIn({ email, password } = {}) {
      const blocked = ensureReady()
      if (blocked) return blocked
      const cleanEmail = normalizeEmail(email)
      if (!cleanEmail) return fail('INVALID_EMAIL', 'รูปแบบอีเมลไม่ถูกต้อง')
      if (typeof password !== 'string' || !password) {
        return fail('INVALID_CREDENTIALS', 'กรุณากรอกรหัสผ่าน')
      }

      const res = await requestJson('/auth/v1/token?grant_type=password', {
        method: 'POST',
        body: { email: cleanEmail, password },
      })
      if (res.offline) {
        return fail(
          'NETWORK_OFFLINE',
          'ไม่สามารถเชื่อมต่อระบบบัญชีได้ (เครือข่ายออฟไลน์)',
        )
      }
      if (!res.ok) {
        const mapped = mapSupabaseError(res.status, res.data)
        return fail(mapped.code, mapped.message)
      }
      const session = await buildAndSaveSession(res.data, res.data?.user)
      if (!session) {
        return fail('AUTH_ERROR', 'ไม่พบข้อมูลเซสชันจากระบบบัญชี')
      }
      return {
        ok: true,
        mode,
        code: 'SIGNED_IN',
        session,
        user: session.user,
        needsEmailConfirmation: false,
        message: 'เข้าสู่ระบบสำเร็จ',
      }
    },

    restoreSession() {
      if (restoring) return restoring
      const run = restore(revision).finally(() => {
        if (restoring === run) restoring = null
      })
      restoring = run
      return run
    },

    async getSession() {
      return this.restoreSession()
    },

    async requestPasswordReset({ email, redirectTo } = {}) {
      const blocked = ensureReady()
      if (blocked) return blocked
      const cleanEmail = normalizeEmail(email)
      if (!cleanEmail) return fail('INVALID_EMAIL', 'รูปแบบอีเมลไม่ถูกต้อง')
      const redirect = resolveRedirect(redirectTo)
      if (!redirect.ok) return redirect

      const query = redirect.redirectTo
        ? `?redirect_to=${encodeURIComponent(redirect.redirectTo)}`
        : ''
      const res = await requestJson(`/auth/v1/recover${query}`, {
        method: 'POST',
        body: { email: cleanEmail },
      })
      if (res.offline) {
        return fail(
          'NETWORK_OFFLINE',
          'ไม่สามารถเชื่อมต่อระบบบัญชีได้ (เครือข่ายออฟไลน์)',
        )
      }
      if (!res.ok) {
        const mapped = mapSupabaseError(res.status, res.data)
        return fail(mapped.code, mapped.message)
      }
      return {
        ok: true,
        mode,
        code: 'PASSWORD_RESET_SENT',
        session: null,
        user: null,
        needsEmailConfirmation: false,
        message: 'หากอีเมลนี้มีบัญชีอยู่ ระบบได้ส่งลิงก์ตั้งรหัสผ่านใหม่แล้ว',
      }
    },

    async handleCallback(rawUrl) {
      const blocked = ensureReady()
      if (blocked) return blocked
      const parsed = parseAuthCallback(rawUrl, { allowlist: allowedRedirects })
      if (!parsed.ok) {
        return fail(parsed.code, parsed.message)
      }
      if (parsed.mode === 'token_hash') {
        return this.verifyEmail({
          tokenHash: parsed.tokenHash,
          type: parsed.type,
        })
      }
      if (parsed.mode === 'pkce_code') {
        return fail(
          'AUTH_ERROR',
          'ไม่รองรับรูปแบบ callback PKCE โดยไม่มี code_verifier กรุณาเปิดลิงก์จากเมลหรือกรอกรหัสยืนยัน',
        )
      }

      const userRes = await requestJson('/auth/v1/user', {
        token: parsed.session.accessToken,
      })
      if (userRes.offline) {
        return fail('NETWORK_OFFLINE', 'ไม่สามารถยืนยันลิงก์ได้ (เครือข่ายออฟไลน์)')
      }
      if (!userRes.ok) {
        const mapped = mapSupabaseError(userRes.status, userRes.data)
        return fail(mapped.code, mapped.message)
      }
      const session = await buildAndSaveSession(
        {
          access_token: parsed.session.accessToken,
          refresh_token: parsed.session.refreshToken,
          expires_at: Math.floor(parsed.session.expiresAt / 1000),
          token_type: parsed.session.tokenType,
        },
        userRes.data,
      )
      return {
        ok: true,
        mode,
        code:
          parsed.type === 'recovery'
            ? 'RECOVERY_SESSION_ACTIVE'
            : 'EMAIL_VERIFIED',
        recovery: parsed.type === 'recovery',
        session,
        user: session?.user || null,
        needsEmailConfirmation: false,
        message:
          parsed.type === 'recovery'
            ? 'พร้อมตั้งรหัสผ่านใหม่'
            : 'ยืนยันอีเมลและเข้าสู่ระบบสำเร็จ',
      }
    },

    async updatePassword({ newPassword } = {}) {
      const blocked = ensureReady()
      if (blocked) return blocked
      if (
        typeof newPassword !== 'string' ||
        newPassword.length < MIN_PASSWORD_LENGTH
      ) {
        return fail(
          'WEAK_PASSWORD',
          `รหัสผ่านใหม่ต้องมีอย่างน้อย ${MIN_PASSWORD_LENGTH} ตัวอักษร`,
        )
      }
      const restored = await this.restoreSession()
      if (!restored.ok || !restored.session) {
        return fail(
          restored.code === 'NETWORK_OFFLINE'
            ? 'NETWORK_OFFLINE'
            : 'UNAUTHENTICATED',
          restored.code === 'NETWORK_OFFLINE'
            ? restored.message
            : 'กรุณาเข้าสู่ระบบหรือเปิดลิงก์ตั้งรหัสผ่านใหม่ก่อน',
        )
      }
      const res = await requestJson('/auth/v1/user', {
        method: 'PUT',
        token: restored.session.accessToken,
        body: { password: newPassword },
      })
      if (res.offline) {
        return fail('NETWORK_OFFLINE', 'ไม่สามารถอัปเดตรหัสผ่านได้ (เครือข่ายออฟไลน์)')
      }
      if (!res.ok) {
        const mapped = mapSupabaseError(res.status, res.data)
        return fail(mapped.code, mapped.message)
      }
      return {
        ok: true,
        mode,
        code: 'PASSWORD_UPDATED',
        session: restored.session,
        user: restored.user,
        needsEmailConfirmation: false,
        message: 'ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว',
      }
    },

    async getProfile() {
      const blocked = ensureReady()
      if (blocked) return blocked
      const restored = await this.restoreSession()
      if (!restored.ok || !restored.session) {
        return fail('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบก่อน')
      }
      return {
        ok: true,
        mode,
        code: 'PROFILE_LOADED',
        session: restored.session,
        user: restored.user,
        needsEmailConfirmation: false,
        message: 'โหลดข้อมูลบัญชีสำเร็จ',
      }
    },

    async updateProfile({ displayName } = {}) {
      const blocked = ensureReady()
      if (blocked) return blocked
      const restored = await this.restoreSession()
      if (!restored.ok || !restored.session) {
        return fail('UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบก่อน')
      }
      const cleanName =
        typeof displayName === 'string' ? displayName.trim().slice(0, 120) : ''
      const res = await requestJson(
        `/rest/v1/profiles?id=eq.${encodeURIComponent(restored.user.id)}`,
        {
          method: 'PATCH',
          token: restored.session.accessToken,
          body: { display_name: cleanName },
        },
      )
      if (res.offline) {
        return fail('NETWORK_OFFLINE', 'ไม่สามารถบันทึกโปรไฟล์ได้ (เครือข่ายออฟไลน์)')
      }
      if (!res.ok) {
        return fail('AUTH_ERROR', 'อัปเดตโปรไฟล์ไม่สำเร็จ')
      }
      const nextSession = {
        ...restored.session,
        user: { ...restored.user, displayName: cleanName },
      }
      await storage.save(nextSession)
      notify({ mode, session: nextSession, user: nextSession.user })
      return {
        ok: true,
        mode,
        code: 'PROFILE_UPDATED',
        session: nextSession,
        user: nextSession.user,
        needsEmailConfirmation: false,
        message: 'บันทึกข้อมูลบัญชีเรียบร้อยแล้ว',
      }
    },

    async signOut() {
      revision++
      restoring = null
      const stored = await storage.load()
      await storage.clear()
      if (
        mode === 'supabase' &&
        validation.configured &&
        stored?.accessToken &&
        typeof fetchImpl === 'function'
      ) {
        await requestJson('/auth/v1/logout?scope=local', {
          method: 'POST',
          token: stored.accessToken,
        })
      }
      notify({ mode, session: null, user: null })
      return {
        ok: true,
        mode,
        code: 'SIGNED_OUT',
        session: null,
        user: null,
        needsEmailConfirmation: false,
        message: 'ออกจากระบบแล้ว',
      }
    },
  }
}
