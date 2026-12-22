import { createTrialClient } from '/trial.js'
import { createAuthClient, loadWebAuthConfig } from '/auth-client.js'
import { parseAuthCallback } from '/auth-callback.js'
import {
  createMemoryStorage,
  createWebStorage,
  SESSION_STORAGE_KEY,
} from '/auth-storage.js'

const byId = (id) => document.getElementById(id)
const account = byId('account')
const assessment = byId('assessment')
const title = byId('account-title')
const description = byId('account-description')
const controls = byId('account-controls')
const feedback = byId('account-status')
const error = byId('account-error')
const flash = byId('account-flash')
const redirect = (path) => new URL(path, location.origin).href
const callbackPaths = ['/auth/callback', '/auth/confirm', '/auth/recovery']
const callbackUrl =
  callbackPaths.includes(location.pathname) &&
  (location.search || location.hash)
    ? location.href
    : null
if (callbackUrl) history.replaceState(null, '', location.pathname)

const email =
  '<label>อีเมล<input type="email" name="email" autocomplete="email" required></label>'
const password = (label, name, autocomplete, minimum = '') =>
  `<label>${label}<input type="password" name="${name}" autocomplete="${autocomplete}" ${minimum} required></label>`
const newPassword = password(
  'รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)',
  'password',
  'new-password',
  'minlength="8"',
)
const links = {
  login: '<a class="account-link" href="/login">เข้าสู่ระบบ</a>',
  signup: '<a class="account-link" href="/signup">สร้างบัญชี</a>',
  forgot: '<a class="account-link" href="/forgot-password">ลืมรหัสผ่าน</a>',
  confirm: '<a class="account-link" href="/auth/confirm">ยืนยันอีเมล</a>',
}
const forms = {
  '/login': [
    'เข้าสู่ระบบ',
    'ใช้บัญชี Airify เดียวกับแอป',
    'login',
    email + password('รหัสผ่าน', 'password', 'current-password'),
    links.signup + links.forgot + links.confirm,
  ],
  '/signup': [
    'สร้างบัญชี',
    'ยืนยันอีเมลเพื่อเริ่มใช้บัญชีบนเว็บและแอป',
    'signup',
    email + newPassword,
    links.login,
  ],
  '/auth/confirm': [
    'ยืนยันอีเมล',
    'เปิดลิงก์ในอีเมล หรือกรอกรหัสยืนยัน 6 หลัก',
    'confirm',
    email +
      '<label>รหัสยืนยัน 6 หลัก<input name="token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>',
    links.login,
  ],
  '/forgot-password': [
    'ลืมรหัสผ่าน',
    'ขอลิงก์ตั้งรหัสผ่านใหม่ทางอีเมล',
    'forgot',
    email,
    links.login,
  ],
  '/reset-password': [
    'ตั้งรหัสผ่านใหม่',
    'กรอกรหัสผ่านใหม่สำหรับบัญชี Airify',
    'reset',
    newPassword +
      password(
        'ยืนยันรหัสผ่านใหม่',
        'confirmPassword',
        'new-password',
        'minlength="8"',
      ),
    links.forgot,
  ],
}
const trialName =
  '<label>ชื่อบัญชีทดลอง<input name="name" autocomplete="username" required pattern="[a-zA-Z0-9_\\-]{3,32}" maxlength="32" placeholder="เช่น airify_01"></label>'
const trialWarning =
  'บัญชีชั่วคราว ใช้ชื่อสมมติและรหัสทดสอบเท่านั้น ข้อมูลจะหายเมื่อเซิร์ฟเวอร์พัก รีสตาร์ต หรือครบ 24 ชั่วโมง'
const trialForms = {
  '/signup': [
    'สร้างบัญชีทดลอง',
    trialWarning,
    'signup',
    trialName +
      password(
        'รหัสทดลอง 10–128 ตัว',
        'password',
        'new-password',
        'minlength="10" maxlength="128"',
      ) +
      password(
        'ยืนยันรหัสทดลอง',
        'confirmPassword',
        'new-password',
        'minlength="10" maxlength="128"',
      ),
    links.login,
  ],
  '/login': [
    'เข้าสู่ระบบทดลอง',
    trialWarning,
    'login',
    trialName + password('รหัสทดลอง', 'password', 'current-password'),
    links.signup,
  ],
}
const captions = {
  login: 'เข้าสู่ระบบ',
  signup: 'สมัครบัญชี',
  confirm: 'ยืนยันรหัส',
  forgot: 'ส่งลิงก์ตั้งรหัสผ่าน',
  reset: 'บันทึกรหัสผ่าน',
  logout: 'ออกจากระบบ',
}
const formMarkup = (action, fields = '') =>
  `<form data-action="${action}">${fields}<button type="submit">${captions[action]}</button>${
    action === 'confirm'
      ? '<button type="button" data-resend>ส่งอีเมลยืนยันอีกครั้ง</button>'
      : ''
  }</form>`

let config
let client
let recoveryClient
let user
let pendingEmail = ''
let busy = false
let startupError = ''
let accessReady = false

function notify(message = '', failure = '') {
  feedback.textContent = message
  error.textContent = failure
}

const place = byId('place')
const save = byId('save-area')
const openSaved = byId('open-area')
const savedNotice = byId('saved-notice')
let saving = false
function displayFavorite() {
  const area = place.value
  const source = place.dataset.source
  const group = byId('favorites')
  group.hidden = location.pathname !== '/health' || config?.mode !== 'trial' || !user || !source
  if (group.hidden) {
    savedNotice.textContent = save.textContent = openSaved.textContent = ''
    return
  }
  const saved = user.favorites?.[source]
  const item = [...place.options].find((item) => item.value === saved)
  const remove = saved && (area === saved || !item)
  save.disabled = saving || (!area && !remove)
  save.textContent = remove
    ? 'ลบพื้นที่โปรด'
    : saved
      ? 'เปลี่ยนพื้นที่โปรดเป็นจุดนี้'
      : 'บันทึกเป็นพื้นที่โปรด'
  openSaved.hidden = !item || area === saved
  openSaved.textContent = item ? 'ไปที่ ' + item.textContent : ''
  savedNotice.textContent =
    !item && saved
      ? 'พื้นที่โปรดไม่มีในรอบนี้'
      : 'จำเฉพาะรหัสพื้นที่ 1 จุดต่อแหล่งข้อมูล จนกว่าบัญชีทดลองจะหมดอายุ'
}
document.addEventListener('airify:area-changed', displayFavorite)
openSaved.onclick = () => {
  const id = user?.favorites?.[place.dataset.source]
  if (!id) return
  place.value = id
  place.dispatchEvent(new Event('change'))
}
save.onclick = async () => {
  if (!user || config.mode !== 'trial' || saving || busy) return
  const source = place.dataset.source
  const owner = user.id
  const saved = user.favorites?.[source]
  const remove =
    saved &&
    (saved === place.value ||
      ![...place.options].some((item) => item.value === saved))
  saving = true
  generation++
  save.disabled = true
  const result = await client.favorite(
    owner,
    source,
    remove ? null : place.value,
  )
  saving = false
  if (owner !== user?.id) {
    displayFavorite()
    return
  }
  if (result.ok) {
    user = result.user
    scheduleCheck(result)
  }
  displayFavorite()
  if (source === place.dataset.source) savedNotice.textContent = result.message
  if (result.status === 401) void revalidate()
}
function render(focus = false) {
  let path = location.pathname
  if (path === '/health' && accessReady && !user) {
    history.replaceState(null, '', '/login')
    path = '/login'
  }
  const home = path === '/'
  const health = path === '/health' && Boolean(user) && accessReady
  const showMap = home || health
  account.hidden = showMap
  assessment.hidden = !showMap
  assessment.dataset.view = health ? 'member' : 'public'
  byId('account-link').href = user ? '/account' : '/login'
  byId('account-link').textContent = user ? 'บัญชีของฉัน' : 'เข้าสู่ระบบ'
  byId('register-link').hidden = Boolean(user)
  byId('health-link').hidden = !user || health
  byId('guest-action').hidden = health
  byId('assessment-link').href = user ? '/health' : '/signup'
  byId('assessment-link').textContent = user ? 'ประเมินการรับสัมผัสของฉัน' : 'สมัครสมาชิกเพื่อประเมิน'
  for (const id of ['member-reading', 'member-method', 'member-parameters', 'scenario'])
    byId(id).hidden = !health
  byId('page-heading').textContent = health ? 'ประเมินการรับสัมผัสฝุ่น' : 'แผนที่คุณภาพอากาศ PM2.5'
  document.dispatchEvent(new CustomEvent('airify:assessment-access', { detail: health }))
  displayFavorite()
  if (showMap) {
    controls.replaceChildren()
    document.title = byId('page-heading').textContent + ' · Airify'
    if (focus) {
      const heading = assessment.querySelector('h1')
      heading.tabIndex = -1
      heading.focus()
    }
    return
  }

  controls.replaceChildren()
  title.textContent = 'บัญชี Airify'
  description.textContent = ''
  const trial = config?.mode === 'trial'
  const screen = trial ? trialForms[path] : forms[path]
  if (busy && !client) {
    description.textContent = 'กำลังตรวจสอบการเชื่อมต่อระบบบัญชี…'
  } else if (startupError && !client) {
    description.textContent = startupError
    controls.innerHTML =
      '<button type="button" data-retry>ลองเชื่อมต่ออีกครั้ง</button>'
  } else if (config?.mode === 'demo') {
    description.textContent =
      'โหมดออฟไลน์จำลองเปิดดูแผนที่ได้ ระบบบัญชีต้องเชื่อมต่อก่อนประเมินการรับสัมผัสส่วนบุคคล'
  } else if (
    trial &&
    (path.startsWith('/auth/') || path.includes('-password'))
  ) {
    description.textContent =
      'บัญชีชั่วคราวไม่มีบริการอีเมลหรือกู้รหัสผ่าน ลองสร้างบัญชีทดลองใหม่'
    controls.innerHTML = links.login + links.signup
  } else if (path === '/reset-password' && !recoveryClient) {
    description.textContent = 'เปิดลิงก์จากอีเมลเพื่อเริ่มตั้งรหัสผ่านใหม่'
    controls.innerHTML = links.forgot
  } else if (path === '/auth/callback' || path === '/auth/recovery') {
    description.textContent = 'เปิดลิงก์ล่าสุดจากอีเมล หรือขอลิงก์ใหม่'
    controls.innerHTML =
      '<div class="account-actions">' + links.confirm + links.forgot + '</div>'
  } else if (screen && (!user || path === '/reset-password')) {
    const [heading, copy, action, fields, actions] = screen
    title.textContent = heading
    description.textContent = copy
    controls.innerHTML =
      formMarkup(action, fields) +
      `<div class="account-actions">${actions}</div>`
    const emailField = controls.querySelector('[name="email"]')
    if (emailField) emailField.value = pendingEmail
  } else if (user) {
    title.textContent = 'บัญชีของฉัน'
    description.textContent = trial
      ? 'บัญชี ' + user.displayName + ' · ' + trialWarning
      : 'เข้าสู่ระบบแล้ว'
    controls.innerHTML = formMarkup('logout')
  } else {
    description.textContent = trial
      ? trialWarning
      : 'เข้าสู่ระบบหรือสร้างบัญชีเพื่อใช้งานบนเว็บและแอป'
    controls.innerHTML =
      '<div class="account-actions">' + links.login + links.signup + '</div>'
  }
  document.title = title.textContent + ' · Airify'
  if (focus) title.focus()
}

function go(path, { replace = false, message = '', failure = '' } = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', path)
  const mapRoute = path === '/' || path === '/health'
  flash.textContent = mapRoute ? message : ''
  notify(mapRoute ? '' : message, failure)
  render(true)
}

let checkTimer,
  generation = 0,
  checking = false,
  retryAt = 0,
  retries = 0
function scheduleCheck(result) {
  clearTimeout(checkTimer)
  if (result.session?.expiresAt) {
    retries = 0
    retryAt = 0
    const buffer = config.mode === 'trial' ? -250 : 30000
    checkTimer = setTimeout(
      revalidate,
      Math.max(1000, result.session.expiresAt - Date.now() - buffer),
    )
  } else if (result.retryAfterMs || result.code === 'NETWORK_OFFLINE') {
    retryAt =
      Date.now() +
      Math.max(result.retryAfterMs || 0, 15000 * 2 ** Math.min(retries, 4))
    if (++retries <= 3)
      checkTimer = setTimeout(revalidate, retryAt - Date.now() + 10)
  }
}
async function revalidate() {
  if (
    !client ||
    busy ||
    checking ||
    recoveryClient ||
    config.mode === 'demo' ||
    Date.now() < retryAt
  )
    return
  const version = generation
  checking = true
  try {
    const result = await client.restoreSession()
    if (generation !== version || busy) return
    const previous = user
    user = result.ok ? result.user : null
    scheduleCheck(result)
    displayFavorite()
    if (previous?.id !== user?.id) {
      if (previous) document.dispatchEvent(new Event('airify:account-cleared'))
      if (!user) notify('', result.message || 'เซสชันสิ้นสุดแล้ว กรุณาเข้าสู่ระบบใหม่')
      render()
    }
  } finally {
    checking = false
  }
}
function signedIn(result) {
  scheduleCheck(result)
  user = result.user
  pendingEmail = ''
  accessReady = true
  go('/health', { replace: true, message: result.message })
}

async function initialize(rawUrl) {
  busy = true
  accessReady = false
  startupError = ''
  render()
  try {
    let configLoaded = false
    config = await loadWebAuthConfig(async (url, options) => {
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(5000),
      })
      configLoaded = response.ok
      return response
    })
    if (!configLoaded) throw new Error('Account configuration unavailable')
    const options = { ...config, defaultRedirectTo: redirect('/auth/callback') }
    const auth =
      config.mode === 'trial'
        ? createTrialClient()
        : createAuthClient({ ...options, storage: createWebStorage() })
    if (config.mode === 'trial') {
      byId('account-link').title = trialWarning
    }
    if (config.mode === 'supabase' && !auth.isConfigured()) {
      startupError =
        'ระบบบัญชียังตั้งค่าไม่ครบ (' + auth.getMissingConfig().join(', ') + ')'
      return
    }
    if (rawUrl && config.mode === 'supabase') {
      const parsed = parseAuthCallback(rawUrl, {
        allowlist: config.allowedRedirects,
      })
      const recovery = parsed.ok && parsed.type === 'recovery'
      // Keep recovery authorization isolated from the ordinary sign-in session.
      const handler = recovery
        ? createAuthClient({ ...options, storage: createMemoryStorage() })
        : auth
      const result = await handler.handleCallback(rawUrl)
      client = auth
      if (result.ok && result.recovery && result.user) {
        recoveryClient = handler
        go('/reset-password', { replace: true })
      } else if (result.ok && result.user) {
        signedIn(result)
      } else {
        go(
          location.pathname === '/auth/recovery' || recovery
            ? '/forgot-password'
            : '/auth/confirm',
          {
            replace: true,
            failure: result.message,
          },
        )
      }
      return
    }
    const result = await auth.restoreSession()
    client = auth
    scheduleCheck(result)
    user = result.ok ? result.user : null
    if (!result.ok) {
      if (location.pathname === '/') flash.textContent = result.message
      else notify('', result.message)
    }
  } catch {
    startupError = 'เชื่อมต่อระบบบัญชีไม่ได้ ลองอีกครั้งเมื่อเครือข่ายพร้อม'
  } finally {
    busy = false
    accessReady = true
    render()
  }
}

async function submit(form, resend) {
  if (busy || !client) return
  const values = Object.fromEntries(new FormData(form))
  const action = resend ? 'resend' : form.dataset.action
  const { name, email, password, token, confirmPassword } = values
  if (email) pendingEmail = email
  if (
    (action === 'reset' || (action === 'signup' && config.mode === 'trial')) &&
    password !== confirmPassword
  ) {
    notify('', 'รหัสผ่านใหม่ทั้งสองช่องต้องตรงกัน')
    form.elements.confirmPassword.focus()
    return
  }
  const requests = {
    login: () => client.signIn({ name, email, password }),
    signup: () =>
      client.signUp({
        name,
        email,
        password,
        redirectTo: redirect('/auth/confirm'),
      }),
    confirm: () => client.verifyEmail({ email, token, type: 'signup' }),
    resend: () =>
      client.resendConfirmation({
        email,
        redirectTo: redirect('/auth/confirm'),
      }),
    forgot: () =>
      client.requestPasswordReset({
        email,
        redirectTo: redirect('/auth/recovery'),
      }),
    reset: () => recoveryClient.updatePassword({ newPassword: password }),
    logout: () => client.signOut(),
  }
  generation++
  const buttons = [...form.querySelectorAll('button')]
  const focused = document.activeElement
  busy = true
  buttons.forEach((button) => (button.disabled = true))
  notify('กำลังดำเนินการ…')
  try {
    const result = await requests[action]()
    if (action === 'login' && result.code === 'EMAIL_NOT_CONFIRMED') {
      go('/auth/confirm', { failure: result.message })
    } else if (!result.ok) {
      notify('', result.message)
    } else if (action === 'signup' && result.needsEmailConfirmation) {
      go('/auth/confirm', { message: result.message })
    } else if (action === 'reset' || action === 'logout') {
      if (action === 'reset') {
        await recoveryClient.signOut()
        await client.signOut()
      }
      clearTimeout(checkTimer)
      user = recoveryClient = null
      pendingEmail = ''
      document.dispatchEvent(new Event('airify:account-cleared'))
      go(action === 'reset' ? '/login' : '/', {
        replace: true,
        message: result.message,
      })
    } else if (result.user) {
      signedIn(result)
    } else {
      notify(result.message)
    }
  } catch {
    notify('', 'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง')
  } finally {
    if (form.elements.password) form.elements.password.value = ''
    if (form.elements.confirmPassword) form.elements.confirmPassword.value = ''
    busy = false
    buttons.forEach((button) => (button.disabled = false))
    if (focused?.isConnected && document.activeElement === document.body)
      focused.focus()
  }
}

controls.addEventListener('submit', (event) => {
  event.preventDefault()
  submit(event.target, false)
})
controls.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (button?.hasAttribute('data-retry') && !busy) initialize()
  if (
    button?.hasAttribute('data-resend') &&
    button.form.elements.email.reportValidity()
  ) {
    submit(button.form, true)
  }
})
document.addEventListener('click', (event) => {
  const anchor = event.target.closest('a')
  if (
    !anchor ||
    anchor.origin !== location.origin ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return
  event.preventDefault()
  if (!busy) {
    go(anchor.pathname)
    if (anchor.id === 'account-link') void revalidate()
  }
})
window.addEventListener('popstate', () => {
  flash.textContent = ''
  notify()
  render(true)
})
window.addEventListener('storage', (event) => {
  if (event.key !== SESSION_STORAGE_KEY) return
  if (!event.newValue && user) {
    generation++
    clearTimeout(checkTimer)
    user = null
    pendingEmail = ''
    document.dispatchEvent(new Event('airify:account-cleared'))
    render()
  } else if (event.newValue && event.oldValue !== event.newValue) {
    const owner = (value) => {
      try {
        return JSON.parse(value)?.user?.id
      } catch {
        return null
      }
    }
    if (owner(event.newValue) !== user?.id) void revalidate()
  }
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void revalidate()
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) void revalidate()
})
window.addEventListener('online', () => void revalidate())
initialize(callbackUrl)
