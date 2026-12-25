import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFileSync, watchFile, existsSync, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { validateSnapshot } from './apps/shared/snapshot.js'
import { DEFAULT_ALLOWED_REDIRECTS } from './apps/shared/auth-callback.js'
import { isPublicClientKey } from './apps/shared/auth-client.js'
import { publicView } from './engine/core.js'
import { publish } from './engine/publish.js'

import { engineView } from './services/engine-view.js'
import { trialAccounts } from './services/trial.js'
import { areaCache, acceptsGzip } from './services/area-cache.js'
const SHARED_ASSETS = new Map([
  ['/picker.html',['text/html; charset=utf-8',resolve('apps/dashboard/picker.html')]],
  ['/picker.js',['text/javascript',resolve('apps/dashboard/picker.js')]],
  ['/leaflet.js', ['text/javascript', resolve('node_modules/leaflet/dist/leaflet.js')]],
  ['/leaflet.css', ['text/css', resolve('node_modules/leaflet/dist/leaflet.css')]],
  ['/leaflet-LICENSE.txt', ['text/plain', resolve('node_modules/leaflet/LICENSE')]],
  ['/supabase.js', ['text/javascript; charset=utf-8',resolve('node_modules/@supabase/supabase-js/dist/umd/supabase.js')]],
  ['/thailand.js', ['text/javascript; charset=utf-8',resolve('apps/shared/thailand.js')]],
  ['/metro.js', ['text/javascript; charset=utf-8',resolve('apps/shared/metro.js')]],
  ['/basemap.js', ['text/javascript; charset=utf-8', resolve('apps/shared/basemap.js')]],
  ['/geographiclib.js', ['text/javascript; charset=utf-8', resolve('node_modules/geographiclib-geodesic/geographiclib-geodesic.min.js')]],
  ['/geographiclib-LICENSE.txt', ['text/plain; charset=utf-8', resolve('node_modules/geographiclib-geodesic/LICENSE.txt')]],
  [
    '/areas.js',
    ['text/javascript; charset=utf-8', resolve('apps/shared/areas.js')],
  ],
  ['/style.css', ['text/css; charset=utf-8', resolve('apps/shared/style.css')]],
  [
    '/snapshot.js',
    ['text/javascript; charset=utf-8', resolve('apps/shared/snapshot.js')],
  ],
  [
    '/destination.js', ['text/javascript; charset=utf-8', resolve('apps/shared/destination.js')],
  ],
  [
    '/dose.js',
    ['text/javascript; charset=utf-8', resolve('apps/shared/dose.js')],
  ],
  [
    '/auth-client.js',
    ['text/javascript; charset=utf-8', resolve('apps/shared/auth-client.js')],
  ],
  [
    '/auth-callback.js',
    ['text/javascript; charset=utf-8', resolve('apps/shared/auth-callback.js')],
  ],
  [
    '/auth-storage.js',
    ['text/javascript; charset=utf-8', resolve('apps/shared/auth-storage.js')],
  ],
])

const USER_SPA_ROUTES = new Set([
  '/',
  '/account',
  '/health',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/auth/callback',
  '/auth/confirm',
  '/auth/recovery',
])

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

const CORE_SESSION_COOKIE = 'afgx_core_session'
const MAX_AUTH_BODY_BYTES = 16 * 1024

export function parseEnvText(text) {
  const parsed = {}
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq <= 0) continue
    const key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    parsed[key] = val
  }
  return parsed
}

export function resolveServerAuthConfig(
  env = process.env,
  { envFile = '.env', argv = [] } = {},
) {
  const merged = { ...env }
  if (envFile && existsSync(envFile)) {
    const fileVars = parseEnvText(readFileSync(envFile, 'utf8'))
    for (const [key, val] of Object.entries(fileVars)) {
      if (merged[key] === undefined || merged[key] === '') {
        merged[key] = val
      }
    }
  }

  let cliMode = ''
  for (const arg of argv) {
    if (arg === '--demo' || arg === '--mode=demo') cliMode = 'demo'
    else if (
      arg === '--auth' ||
      arg === '--supabase' ||
      arg === '--mode=supabase'
    )
      cliMode = 'supabase'
  }

  const rawMode = (cliMode || merged.AFGX_AUTH_MODE || '').trim().toLowerCase()
  const supabaseUrl = (merged.SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const supabaseAnonKey = (merged.SUPABASE_PUBLISHABLE_KEY || merged.SUPABASE_ANON_KEY || '').trim()
  const mailCaptureUrl = (merged.SUPABASE_MAIL_CAPTURE_URL || '').trim() || null
  const extraRedirects = (merged.AFGX_ALLOWED_REDIRECTS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const allowedRedirects = [
    ...new Set([...DEFAULT_ALLOWED_REDIRECTS, ...extraRedirects]),
  ]

  if (rawMode === 'demo') {
    return {
      mode: 'demo',
      configured: false,
      missing: [],
      supabaseUrl: null,
      supabaseAnonKey: null,
      allowedRedirects,
      mailCaptureUrl: null,
    }
  }

  const hasPartialSupabase = Boolean(supabaseUrl || supabaseAnonKey)
  if (rawMode && rawMode !== 'supabase' && rawMode !== 'auth') {
    return {
      mode: 'invalid',
      configured: false,
      missing: [
        `AFGX_AUTH_MODE (${rawMode} is unsupported; use demo or supabase)`,
      ],
      supabaseUrl: null,
      supabaseAnonKey: null,
      allowedRedirects,
      mailCaptureUrl: null,
    }
  }

  if (rawMode === 'supabase' || rawMode === 'auth' || hasPartialSupabase) {
    const missing = []
    if (!supabaseUrl || !/^https?:\/\/[^/\s]+/i.test(supabaseUrl)) {
      missing.push('SUPABASE_URL')
    }
    if (!supabaseAnonKey) {
      missing.push('SUPABASE_ANON_KEY')
    } else if (!isPublicClientKey(supabaseAnonKey)) {
      missing.push('SUPABASE_ANON_KEY (public anon/publishable key only)')
    }
    return {
      mode: 'supabase',
      configured: missing.length === 0,
      missing,
      supabaseUrl: missing.includes('SUPABASE_URL') ? null : supabaseUrl,
      supabaseAnonKey: missing.some((m) => m.startsWith('SUPABASE_ANON_KEY'))
        ? null
        : supabaseAnonKey,
      allowedRedirects,
      mailCaptureUrl,
    }
  }

  return {
    mode: 'demo',
    configured: false,
    missing: [],
    supabaseUrl: null,
    supabaseAnonKey: null,
    allowedRedirects,
    mailCaptureUrl: null,
  }
}

function parseCookies(cookieHeader) {
  const cookies = {}
  if (typeof cookieHeader !== 'string' || !cookieHeader) return cookies
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=')
    if (eq <= 0) continue
    const name = part.slice(0, eq).trim()
    const val = part.slice(eq + 1).trim()
    try {
      cookies[name] = decodeURIComponent(val)
    } catch {
      cookies[name] = val
    }
  }
  return cookies
}

function extractToken(req) {
  const authHeader = req.headers.authorization
  if (typeof authHeader === 'string' && /^Bearer\s+\S+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, '').trim()
  }
  const cookies = parseCookies(req.headers.cookie)
  return cookies[CORE_SESSION_COOKIE] || null
}

async function verifyCoreAccess(token, auth, fetchImpl) {
  if (!token) return { status: 401, code: 'AUTH_REQUIRED' }
  if (!auth?.configured) return { status: 503, code: 'AUTH_CONFIG_MISSING' }
  if (typeof auth.verifyToken === 'function') {
    return auth.verifyToken(token)
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const userRes = await fetchImpl(`${auth.supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: auth.supabaseAnonKey,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    })
    if (userRes.status === 401 || userRes.status === 403) {
      return { status: 401, code: 'INVALID_OR_EXPIRED_SESSION' }
    }
    if (!userRes.ok) return { status: 503, code: 'AUTH_UPSTREAM_UNAVAILABLE' }
    const user = await userRes.json()
    if (!user?.id) return { status: 401, code: 'INVALID_OR_EXPIRED_SESSION' }

    let role =
      user.app_metadata?.role === 'core_operator' ? 'core_operator' : 'member'
    if (role !== 'core_operator') {
      const roleRes = await fetchImpl(
        `${auth.supabaseUrl}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=role`,
        {
          headers: {
            apikey: auth.supabaseAnonKey,
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
          signal: controller.signal,
        },
      )
      if (!roleRes.ok) return { status: 503, code: 'AUTH_UPSTREAM_UNAVAILABLE' }
      if (roleRes.ok) {
        const rows = await roleRes.json()
        if (Array.isArray(rows) && rows[0]?.role === 'core_operator') {
          role = 'core_operator'
        }
      }
    }

    if (role !== 'core_operator') {
      return { status: 403, code: 'CORE_ACCESS_DENIED', user, role }
    }
    return { status: 200, user, role }
  } catch {
    return { status: 503, code: 'AUTH_SERVICE_UNREACHABLE' }
  } finally {
    clearTimeout(timer)
  }
}

async function readRequestBody(req, limit = MAX_AUTH_BODY_BYTES) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Error('Payload too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res
    .writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ...extraHeaders,
    })
    .end(JSON.stringify(payload))
}

function renderCoreGateHtml(status) {
  const forbidden = status === 403
  return `<!doctype html>
<html lang="th">
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CoreEngine · Airify</title>
  <link rel="stylesheet" href="/style.css" />
  <header>
    <div class="brand">Airify / CoreEngine</div>
    <span class="badge">พื้นที่ภายใน</span>
  </header>
  <main class="user">
    <p class="kicker">01 / CORE ACCESS CONTROL</p>
    <h1>${forbidden ? 'ไม่มีสิทธิ์เข้าถึง CoreEngine' : 'ยืนยันสิทธิ์ผู้ดูแล CoreEngine'}</h1>
    <section class="tinted">
      ${
        forbidden
          ? `<p>บัญชีนี้เป็นสมาชิกทั่วไป จึงไม่สามารถเปิดหน้า CoreEngine หรือข้อมูลสถานีภายในได้</p>
             <p class="note meta">กรุณาออกจากระบบ Core หรือสลับไปบัญชีที่มีสิทธิ์ core_operator</p>
             <button id="core-logout" type="button">ออกจากเซสชัน Core</button>`
          : `<form id="core-login">
               <label>อีเมลผู้ดูแล Core<input type="email" id="email" required autocomplete="username" /></label>
               <label>รหัสผ่าน<input type="password" id="password" required autocomplete="current-password" /></label>
               <p id="core-error" class="meta" role="alert"></p>
               <button type="submit">เข้าสู่ระบบ CoreEngine</button>
             </form>`
      }
    </section>
  </main>
  <script>
    const loginForm = document.getElementById('core-login')
    if (loginForm) {
      loginForm.onsubmit = async (e) => {
        e.preventDefault()
        const err = document.getElementById('core-error')
        err.textContent = ''
        const res = await fetch('/api/v1/core/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: document.getElementById('email').value,
            password: document.getElementById('password').value,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (res.ok) {
          location.reload()
          return
        }
        err.textContent = data.message || 'ไม่สามารถยืนยันสิทธิ์ CoreEngine ได้'
      }
    }
    const logoutBtn = document.getElementById('core-logout')
    if (logoutBtn) {
      logoutBtn.onclick = async () => {
        await fetch('/api/v1/core/logout', { method: 'POST' })
        location.reload()
      }
    }
  </script>
</html>`
}

function readSafeAppAsset(app, pathname) {
  const shared = SHARED_ASSETS.get(pathname)
  if (shared) {
    const [mime, filePath] = shared
    return [mime, readFileSync(filePath)]
  }
  const baseDir = resolve('apps', app)
  const targetPath =
    pathname === '/' || (app === 'user' && USER_SPA_ROUTES.has(pathname))
      ? resolve(baseDir, 'index.html')
      : resolve(baseDir, '.' + pathname)
  if (!targetPath.startsWith(baseDir + sep) && targetPath !== baseDir) {
    return null
  }
  const ext = extname(targetPath).toLowerCase()
  const mime = MIME_TYPES[ext]
  if (!mime || !existsSync(targetPath)) return null
  if (!statSync(targetPath).isFile()) return null
  return [mime, readFileSync(targetPath)]
}

async function handleCoreLogin(req, res, auth, fetchImpl) {
  if (auth.mode !== 'supabase' || !auth.configured) {
    return sendJson(res, 503, {
      ok: false,
      code: 'AUTH_CONFIG_MISSING',
      message: 'ยังไม่ได้เปิดใช้งานระบบบัญชี Supabase',
    })
  }
  let bodyText
  try {
    bodyText = await readRequestBody(req)
  } catch {
    return sendJson(res, 413, {
      ok: false,
      code: 'PAYLOAD_TOO_LARGE',
      message: 'คำขอใหญ่เกินกำหนด',
    })
  }
  let payload = {}
  try {
    payload = JSON.parse(bodyText || '{}')
  } catch {
    return sendJson(res, 400, {
      ok: false,
      code: 'INVALID_JSON',
      message: 'รูปแบบคำขอไม่ถูกต้อง',
    })
  }
  const email =
    typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
  const password = typeof payload.password === 'string' ? payload.password : ''
  if (!email || !password) {
    return sendJson(res, 400, {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      message: 'กรุณากรอกอีเมลและรหัสผ่าน',
    })
  }

  let authRes
  try {
    authRes = await fetchImpl(
      `${auth.supabaseUrl}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          apikey: auth.supabaseAnonKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ email, password }),
      },
    )
  } catch {
    return sendJson(res, 503, {
      ok: false,
      code: 'AUTH_SERVICE_UNREACHABLE',
      message: 'ติดต่อบริการบัญชีไม่ได้',
    })
  }
  const authData = await authRes.json().catch(() => null)
  if (
    authRes.status === 429 ||
    authRes.status === 408 ||
    authRes.status >= 500
  ) {
    return sendJson(
      res,
      authRes.status === 429 ? 429 : 503,
      { ok: false, message: 'บริการบัญชีไม่พร้อม กรุณาลองใหม่ภายหลัง' },
      { 'Retry-After': '30' },
    )
  }
  if (!authRes.ok || !authData?.access_token) {
    return sendJson(res, 401, {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
    })
  }

  const verified = await verifyCoreAccess(
    authData.access_token,
    auth,
    fetchImpl,
  )
  if (verified.status !== 200) {
    return sendJson(res, verified.status, {
      ok: false,
      code: verified.code,
      message:
        verified.status === 403
          ? 'บัญชีนี้ไม่มีสิทธิ์เข้าถึง CoreEngine'
          : 'ไม่สามารถยืนยันสิทธิ์ CoreEngine ได้',
    })
  }

  const ttl = Math.max(60, Math.min(3600, Number(authData.expires_in) || 3600))
  return sendJson(
    res,
    200,
    {
      ok: true,
      user: {
        id: verified.user.id,
        email: verified.user.email || '',
        role: verified.role,
      },
    },
    {
      'Set-Cookie': `${CORE_SESSION_COOKIE}=${encodeURIComponent(authData.access_token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${ttl}`,
    },
  )
}

export function endpoint(app, getSnapshot, options = {}) {
  const auth = options.auth || {
    mode: 'demo',
    configured: false,
    missing: [],
    supabaseUrl: null,
    supabaseAnonKey: null,
    allowedRedirects: [...DEFAULT_ALLOWED_REDIRECTS],
    mailCaptureUrl: null,
  }
  const fetchImpl = options.fetchImpl || globalThis.fetch
  const trial =
    auth.mode === 'trial' && app === 'user'
      ? trialAccounts({
          hasArea: options.areas?.hasArea,
          secure: !!options.secure,
          hostname: options.hostname,
        })
      : null
  if ((app === 'core' || options.production) && auth.mode === 'trial')
    throw Error('Public trial cannot serve Core or production')
  const production = options.production === true && app === 'user'
  const viewer = production || trial
    ? engineView({
        allowSample: !production,
        key: options.viewKey,
        secure: options.secure,
        hostname: options.hostname,
        areas: options.areas,
        now: options.now,
      })
    : null
  const coreProtected = app === 'core' && auth.mode === 'supabase'

  return createServer(async (req, res) => {
    let url
    try {
      url = new URL(req.url || '/', 'http://127.0.0.1')
    } catch {
      return res.writeHead(400).end()
    }
    const pathname = url.pathname

    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', pathname === '/' || pathname === '/health' || pathname === '/engine/' ? 'strict-origin-when-cross-origin' : 'no-referrer')

    if (production) {
      const origin = auth.configured ? new URL(auth.supabaseUrl).origin : ''
      res.setHeader('Content-Security-Policy',
        "default-src 'self'; img-src 'self' https://tile.openstreetmap.org; connect-src 'self' " + origin + "; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
      if (pathname === '/engine/sample' || pathname === '/trial.js' || pathname.startsWith('/api/trial/') ||
          pathname === '/api/v1/snapshot' || (pathname === '/api/v2/areas' && url.searchParams.get('source') !== 'air4thai'))
        return res.writeHead(404).end()
      if (pathname === '/engine' || pathname.startsWith('/engine/'))
        return viewer(req, res, pathname)
    }
    if (trial) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      )
      if (pathname === '/engine' || pathname.startsWith('/engine/'))
        return viewer(req, res, pathname)
      if (pathname.startsWith('/api/trial/'))
        return trial(req, res, pathname.slice('/api/trial/'.length))
    }
    if (production && pathname === '/healthz') {
      const stamp=Date.parse(options.areas?.state()?.observedAt)
      const age=Date.now()-stamp
      return sendJson(res,200,{ok:true,version:'0.9.0',snapshotReady:age>=0 && age<7200000,authConfigured:auth.configured})
    }
    if (app === 'user' && pathname === '/healthz')
      return sendJson(res, getSnapshot() ? 200 : 503, {
        ok: true,
        snapshotReady: !!getSnapshot(),
        version: '0.3.0',
      })
    if (app === 'core' && pathname === '/api/v1/core/mode')
      return sendJson(res, 200, { protected: coreProtected })
    if (app === 'core' && pathname === '/api/v1/core/login') {
      if (req.method !== 'POST') {
        return res
          .writeHead(405, { Allow: 'POST', 'Cache-Control': 'no-store' })
          .end()
      }
      return handleCoreLogin(req, res, auth, fetchImpl)
    }
    if (app === 'core' && pathname === '/api/v1/core/logout') {
      if (req.method !== 'POST') {
        return res
          .writeHead(405, { Allow: 'POST', 'Cache-Control': 'no-store' })
          .end()
      }
      return sendJson(
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': `${CORE_SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`,
        },
      )
    }

    if (req.method !== 'GET') {
      return res.writeHead(405, { Allow: 'GET' }).end()
    }

    if (app === 'user' && pathname === '/api/v1/auth/config') {
      if (production) return sendJson(res, 200, {
        mode: 'supabase',
        configured: auth.configured,
        supabaseUrl: auth.configured ? auth.supabaseUrl : null,
        supabaseAnonKey: auth.configured ? auth.supabaseAnonKey : null,
      })
      return sendJson(res, 200, {
        mode: auth.mode,
        configured: auth.configured,
        missing: auth.missing || [],
        supabaseUrl: auth.configured ? auth.supabaseUrl : null,
        supabaseAnonKey: auth.configured ? auth.supabaseAnonKey : null,
        allowedRedirects: auth.allowedRedirects || [
          ...DEFAULT_ALLOWED_REDIRECTS,
        ],
        mailCaptureHint: auth.configured ? auth.mailCaptureUrl || null : null,
      })
    }

    if (coreProtected && pathname !== '/style.css') {
      const access = await verifyCoreAccess(extractToken(req), auth, fetchImpl)
      if (access.status !== 200) {
        const headers = { 'Cache-Control': 'no-store' }
        if (access.status === 401) headers['WWW-Authenticate'] = 'Bearer'
        if (pathname === '/') {
          return res
            .writeHead(access.status, {
              ...headers,
              'Content-Type': 'text/html; charset=utf-8',
            })
            .end(renderCoreGateHtml(access.status))
        }
        return sendJson(
          res,
          access.status,
          { ok: false, error: access.code },
          headers,
        )
      }
      res.setHeader('Vary', 'Authorization, Cookie')
    }

    if (pathname === '/api/v2/status')
      return sendJson(
        res,
        200,
        options.areas?.state() ?? { enabled: false, observedAt: null },
      )
    if (pathname === '/api/v2/areas') {
      const selected = options.areas?.get(
        url.searchParams.get('source') || 'simulation',
        app,
      )
      if (!selected)
        return sendJson(
          res,
          503,
          { error: 'NO_SNAPSHOT' },
          { 'Retry-After': '60' },
        )
      res.setHeader(
        'Cache-Control',
        app === 'user' ? 'public, max-age=30' : 'private, no-store',
      )
      const zip = selected.gzip && acceptsGzip(req.headers['accept-encoding'])
      const etag = zip ? selected.gzipEtag : selected.etag
      if (selected.gzip) res.setHeader('Vary', app==='user'?'Accept-Encoding':'Authorization, Cookie, Accept-Encoding')
      if (zip) res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('ETag', etag)
      if (app === 'user' && req.headers['if-none-match'] === etag)
        return res.writeHead(304).end()
      return res
        .writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(zip ? selected.gzip : selected.body)
    }
    if (pathname === '/api/v1/snapshot') {
      const current = getSnapshot()
      if (!current) {
        return res
          .writeHead(503, { 'Retry-After': '10', 'Cache-Control': 'no-store' })
          .end()
      }
      const { body, etag } = current[app]
      res.setHeader('ETag', etag)
      res.setHeader(
        'Cache-Control',
        app === 'user'
          ? 'public, max-age=30, stale-if-error=300'
          : coreProtected
            ? 'private, no-store'
            : 'no-cache',
      )
      if (req.headers['if-none-match'] === etag) return res.writeHead(304).end()
      return res
        .writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(body)
    }

    const asset = readSafeAppAsset(app, pathname)
    if (!asset) return res.writeHead(404).end()
    const [mime, body] = asset
    return res
      .writeHead(200, {
        'Content-Type': mime,
        ...(coreProtected && pathname !== '/style.css'
          ? { 'Cache-Control': 'private, no-store' }
          : {}),
      })
      .end(body)
  })
}

export function encode(value) {
  const body = Buffer.from(JSON.stringify(value))
  return {
    body,
    etag: '"' + createHash('sha256').update(body).digest('hex') + '"',
  }
}

export function prepare(snapshot) {
  return {
    user: encode(validateSnapshot(publicView(snapshot))),
    core: encode({
      source: snapshot.source,
      observedAt: snapshot.observedAt,
      method: snapshot.method,
      results: snapshot.results,
    }),
  }
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const production = process.env.RENDER === 'true' || !process.argv.slice(2).some(arg=>['--demo','--auth','--supabase','--mode=demo','--mode=supabase'].includes(arg))
  const auth=resolveServerAuthConfig(process.env,{
    envFile:'.env',argv:production?['--supabase']:process.argv.slice(2),
  })
  if (production) {
    const hosted=process.env.RENDER==='true'
    const port=Number(process.env.PORT||4200)
    const areas=areaCache(encode)
    if (process.env.AFGX_AIR4THAI!=='0') areas.start()
    if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(auth.supabaseUrl||'') ||
       !/^sb_publishable_[A-Za-z0-9_-]+$/.test(auth.supabaseAnonKey||'')) {
      auth.configured=false
      console.warn('Supabase public configuration missing. Accounts are disabled.')
    }
    endpoint('user',()=>null,{
      production:true,auth,areas,secure:hosted,viewKey:process.env.AFGX_CORE_VIEW_KEY,
      hostname:hosted?process.env.RENDER_EXTERNAL_HOSTNAME:null,
    }).listen(port,hosted?'0.0.0.0':'127.0.0.1',()=>console.log('Airify on port',port))
  } else {
  if (!auth.configured && auth.mode!=='demo') {
    console.error('Auth configuration incomplete')
    process.exit(1)
  }
  const file = 'data/snapshot.json'
  if (!existsSync(file))
    publish(JSON.parse(readFileSync('fixtures/hour.json', 'utf8')))
  const areas = areaCache(encode)
  const seed = JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))
  areas.seed(seed)
  if (process.env.AFGX_AIR4THAI === '1') areas.start()
  let current
  function refresh() {
    try {
      const snapshot = JSON.parse(readFileSync(file, 'utf8'))
      if (
        snapshot.source !== 'simulation' ||
        !snapshot.results.some((r) => r.status === 'ok')
      )
        throw Error('Invalid snapshot')
      const next = prepare(snapshot)
      if (snapshot.simulationInput) areas.seed(snapshot.simulationInput)
      current = next
    } catch (e) {
      console.error('Snapshot reload failed', e.message)
    }
  }
  refresh()
  watchFile(file, { interval: 1000 }, refresh)
    const coreUiEnabled = process.env.AFGX_CORE_UI_ENABLED === 'true'
    if (coreUiEnabled) {
      const corePort = Number(process.env.AFGX_CORE_PORT || 4100)
      endpoint('core', () => current, { auth, areas }).listen(
        corePort,
        '127.0.0.1',
        () =>
          console.log('core', 'http://127.0.0.1:' + corePort, `(mode=${auth.mode})`),
      )
    } else {
      console.log(
        'core UI disabled by owner directive (scheduled to open on 25 December; CoreEngine remains active)',
      )
    }
    const userPort = Number(process.env.AFGX_USER_PORT || 4200)
    endpoint('user', () => current, { auth, areas }).listen(
      userPort,
      '127.0.0.1',
      () =>
        console.log('user', 'http://127.0.0.1:' + userPort, `(mode=${auth.mode})`),
    )
}
}
