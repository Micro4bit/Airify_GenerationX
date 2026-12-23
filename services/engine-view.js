// Read-only CoreEngine viewer. This never grants access to the local operator server.
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { acceptsGzip } from './area-cache.js'
import { build } from '../engine/core.js'

export function engineView({ key, hostname, secure, areas, allowSample = false, now = Date.now }) {
  const enabled = typeof key === 'string' && /^[0-9a-f]{64}$/.test(key)
  const sessions = new Map()
  const cookieName = secure ? '__Host-afgx_view' : 'afgx_view'
  const lifetime = 1800
  const cookie = (id, ttl) =>
    cookieName +
    '=' +
    id +
    '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    ttl +
    (secure ? '; Secure' : '')
  // The public sample comes only from the repository fixture, never a private snapshot.
  const sample = allowSample ? JSON.stringify(
    build(JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))),
  ) : null
  const files = new Map([
    ['/engine/', ['text/html', 'apps/core/index.html']],
    ['/engine/app.js', ['text/javascript', 'apps/core/app.js']],
    ['/engine/view.css', ['text/css', 'apps/core/view.css']],
  ])
  let bad = 0,
    windowEnd = 0
  return async function view(req, res, path) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Vary', 'Cookie')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    const json = (status, body) =>
      res.writeHead(status).end(JSON.stringify(body))
    const fail = (status) => json(status, { ok: false })
    const time = now()
    for (const [sid, until] of sessions) if (until <= time) sessions.delete(sid)
    const id = (req.headers.cookie || '')
      .split(';')
      .map((v) => v.trim())
      .find((v) => v.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1)
    const until = sessions.get(id) || 0
    if (path === '/engine/unlock' || path === '/engine/logout') {
      if (req.method !== 'POST') return fail(405)
      if (
        !req.headers.host ||
        req.headers.origin !==
          (secure ? 'https://' : 'http://') + (hostname || req.headers.host) ||
        !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')
      )
        return fail(403)
      if (path === '/engine/logout') {
        sessions.delete(id)
        res.setHeader('Set-Cookie', cookie('', 0))
        return json(200, { ok: true })
      }
      if (!enabled) return fail(403)
      if (windowEnd <= time) {
        windowEnd = time + 60000
        bad = 0
      }
      if (bad >= 20 || sessions.size >= 50) {
        res.setHeader('Retry-After', '60')
        return fail(429)
      }
      let candidate
      try {
        let raw = ''
        for await (const chunk of req) {
          raw += chunk
          if (raw.length > 256) return fail(413)
        }
        candidate = JSON.parse(raw).key
      } catch {
        return fail(400)
      }
      if (
        typeof candidate !== 'string' ||
        !/^[a-f0-9]{64}$/.test(candidate) ||
        !timingSafeEqual(Buffer.from(candidate), Buffer.from(key))
      ) {
        bad++
        return fail(401)
      }
      sessions.delete(id)
      const sid = randomBytes(32).toString('hex')
      const expiresAt = now() + lifetime * 1000
      sessions.set(sid, expiresAt)
      res.setHeader('Set-Cookie', cookie(sid, lifetime))
      return json(200, { ok: true, expiresAt })
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405)
    if (path === '/engine')
      return res.writeHead(302, { Location: '/engine/' }).end()
    if (files.has(path)) {
      const [type, file] = files.get(path)
      return res
        .writeHead(200, { 'Content-Type': type + '; charset=utf-8' })
        .end(readFileSync(file))
    }
    if (path === '/engine/access')
      return json(200, { enabled, expiresAt: until })
    if (sample && path === '/engine/sample') return res.end(sample)
    if (path === '/engine/live') {
      if (!until) return fail(401)
      const observed = Date.parse(areas?.state()?.observedAt)
      if (
        !Number.isFinite(observed) ||
        observed > time ||
        time - observed >= 7200000
      )
        return fail(503)
      const data = areas.get('air4thai', 'core')
      if (!data) return fail(503)
      if (data.gzip) {
        res.setHeader('Vary','Cookie, Accept-Encoding')
        if (acceptsGzip(req.headers['accept-encoding'])) {
          res.setHeader('Content-Encoding','gzip')
          return res.end(data.gzip)
        }
      }
      return res.end(data.body)
    }
    return fail(404)
  }
}
