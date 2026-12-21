// Single-process, short-lived pilot. No email, health data or disk persistence.
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
const derive = promisify(scrypt)
const hash = (password, salt) =>
  derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 })
const hour = 3600000
export function trialAccounts({
  secure = true,
  now = Date.now,
  hostname,
  hasArea = () => false,
} = {}) {
  const accounts = new Map(),
    sessions = new Map(),
    attempts = new Map()
  let active = 0
  const key = secure ? '__Host-afgx_trial' : 'afgx_trial'
  const cookie = (id, age) =>
    key +
    '=' +
    id +
    '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    age +
    (secure ? '; Secure' : '')
  function purge() {
    for (const [k, a] of accounts) if (a.until <= now()) accounts.delete(k)
    for (const [k, s] of sessions)
      if (s.until <= now() || accounts.get(s.user.name) !== s.user)
        sessions.delete(k)
    for (const [k, a] of attempts) if (a.until <= now()) attempts.delete(k)
  }
  return async function handle(req, res, action) {
    const send = (status, body, extra = {}) =>
      res
        .writeHead(status, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...extra,
        })
        .end(JSON.stringify(body))
    const fail = (status, message) => send(status, { ok: false, message })
    purge()
    const id = (req.headers.cookie || '')
      .split(';')
      .map((v) => v.trim())
      .find((v) => v.startsWith(key + '='))
      ?.slice(key.length + 1)
    const session = sessions.get(id)
    const view = (s) => ({
      ok: true,
      user: {
        id: s.user.uid,
        displayName: s.user.name,
        favorites: s.user.favorites,
      },
      session: { expiresAt: s.until },
      message: 'เข้าสู่ระบบทดลองแล้ว',
    })
    if (req.method === 'GET' && action === 'session')
      return send(200, session ? view(session) : { ok: true, user: null })
    if (
      req.method !== 'POST' ||
      !['signup', 'login', 'logout', 'favorite'].includes(action)
    )
      return fail(405, 'ไม่รองรับคำขอนี้')
    if (
      req.headers.origin !==
        (secure ? 'https://' : 'http://') + (hostname || req.headers.host) ||
      !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')
    )
      return fail(403, 'กรุณาเปิดจากหน้า Airify')
    if (action === 'logout') {
      sessions.delete(id)
      return send(
        200,
        { ok: true, message: 'ออกจากระบบแล้ว' },
        { 'Set-Cookie': cookie('', 0) },
      )
    }
    let data
    try {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 2048) return fail(413, 'ข้อมูลยาวเกินไป')
      }
      data = JSON.parse(body)
    } catch {
      return fail(400, 'ข้อมูลไม่ครบ')
    }
    if (action === 'favorite') {
      // The signed-in owner might have changed in a different tab.
      if (
        !session ||
        sessions.get(id) !== session ||
        session.until <= now() ||
        session.user.uid !== data?.owner
      )
        return fail(401, 'บัญชีเปลี่ยนหรือหมดเวลา กรุณาตรวจสอบบัญชีอีกครั้ง')
      if (!['simulation', 'air4thai'].includes(data.source))
        return fail(400, 'ไม่รู้จักแหล่งข้อมูล')
      if (data.id === null) delete session.user.favorites[data.source]
      else if (typeof data.id === 'string' && hasArea(data.source, data.id))
        session.user.favorites[data.source] = data.id
      else return fail(400, 'ไม่มีพื้นที่นี้ในรอบปัจจุบัน')
      return send(200, {
        ...view(session),
        message: data.id === null ? 'ลบพื้นที่โปรดแล้ว' : 'บันทึกรหัสพื้นที่ในบัญชีทดลองแล้ว',
      })
    }
    const name =
      typeof data?.name === 'string' ? data.name.trim().toLowerCase() : ''
    const password = data?.password
    if (
      !/^[a-z0-9_-]{3,32}$/.test(name) ||
      typeof password !== 'string' ||
      password.length < 10 ||
      password.length > 128
    )
      return fail(400, 'ใช้ชื่อทดสอบภาษาอังกฤษ 3–32 ตัว และรหัสผ่าน 10–128 ตัว')
    const busy = () =>
      send(
        429,
        { ok: false, message: 'กรุณารอสักครู่แล้วลองใหม่' },
        { 'Retry-After': '60' },
      )
    const addr = secure
      ? req.headers['x-forwarded-for']?.split(',').at(-1).trim()
      : req.socket.remoteAddress
    const counter = attempts.get(addr) || { count: 0, until: now() + 60000 }
    if (
      attempts.size > 5000 ||
      active >= 3 ||
      ++counter.count > 20 ||
      sessions.size >= 2000
    )
      return busy()
    attempts.set(addr, counter)
    let user = accounts.get(name)
    if (action === 'signup' && accounts.size >= 1000) return busy()
    active++
    try {
      const salt = user?.salt ?? randomBytes(16)
      const digest = await hash(password, salt)
      if (
        sessions.size >= 2000 ||
        (action === 'signup' && accounts.size >= 1000)
      )
        return busy()
      if (action === 'signup') {
        if (accounts.has(name))
          return fail(409, 'ชื่อนี้ถูกใช้แล้ว ลองชื่อใหม่หรือเข้าสู่ระบบ')
        user = {
          favorites: {},
          uid: randomBytes(16).toString('hex'),
          name,
          salt,
          digest,
          until: now() + 24 * hour,
        }
        accounts.set(name, user)
      } else if (!user || !timingSafeEqual(user.digest, digest))
        return fail(401, 'ชื่อหรือรหัสผ่านไม่ตรงกัน หรือบัญชีทดลองหมดอายุ')
      sessions.delete(id)
      const sid = randomBytes(32).toString('hex')
      const next = { user, until: Math.min(user.until, now() + 2 * hour) }
      sessions.set(sid, next)
      return send(200, view(next), {
        'Set-Cookie': cookie(sid, Math.floor((next.until - now()) / 1000)),
      })
    } catch {
      return fail(503, 'บริการบัญชีไม่พร้อม')
    } finally {
      active--
    }
  }
}
