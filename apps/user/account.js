import { createAuthClient, loadWebAuthConfig } from '/auth-client.js'
import { parseAuthCallback } from '/auth-callback.js'
import { createMemoryStorage, createWebStorage, SESSION_STORAGE_KEY } from '/auth-storage.js'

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
const callbackUrl = callbackPaths.includes(location.pathname) && (location.search || location.hash)
  ? location.href
  : null
if (callbackUrl) history.replaceState(null, '', location.pathname)

const email = '<label>อีเมล<input type="email" name="email" autocomplete="email" required></label>'
const password = (label, name, autocomplete, minimum = '') =>
  `<label>${label}<input type="password" name="${name}" autocomplete="${autocomplete}" ${minimum} required></label>`
const newPassword = password('รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)', 'password', 'new-password', 'minlength="8"')
const links = {
  login: '<a class="account-link" href="/login">เข้าสู่ระบบ</a>',
  signup: '<a class="account-link" href="/signup">สร้างบัญชี</a>',
  forgot: '<a class="account-link" href="/forgot-password">ลืมรหัสผ่าน</a>',
  confirm: '<a class="account-link" href="/auth/confirm">ยืนยันอีเมล</a>',
}
const forms = {
  '/login': ['เข้าสู่ระบบ', 'ใช้บัญชี Airify เดียวกับแอป', 'login',
    email + password('รหัสผ่าน', 'password', 'current-password'), links.signup + links.forgot + links.confirm],
  '/signup': ['สร้างบัญชี', 'ยืนยันอีเมลเพื่อเริ่มใช้บัญชีบนเว็บและแอป', 'signup',
    email + newPassword, links.login],
  '/auth/confirm': ['ยืนยันอีเมล', 'เปิดลิงก์ในอีเมล หรือกรอกรหัสยืนยัน 6 หลัก', 'confirm',
    email + '<label>รหัสยืนยัน 6 หลัก<input name="token" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>',
    links.login],
  '/forgot-password': ['ลืมรหัสผ่าน', 'ขอลิงก์ตั้งรหัสผ่านใหม่ทางอีเมล', 'forgot', email, links.login],
  '/reset-password': ['ตั้งรหัสผ่านใหม่', 'กรอกรหัสผ่านใหม่สำหรับบัญชี Airify', 'reset',
    newPassword + password('ยืนยันรหัสผ่านใหม่', 'confirmPassword', 'new-password', 'minlength="8"'), links.forgot],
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
    action === 'confirm' ? '<button type="button" data-resend>ส่งอีเมลยืนยันอีกครั้ง</button>' : ''
  }</form>`

let config
let client
let recoveryClient
let user
let pendingEmail = ''
let busy = false
let startupError = ''

function notify(message = '', failure = '') {
  feedback.textContent = message
  error.textContent = failure
}

function render(focus = false) {
  const path = location.pathname
  const home = path === '/'
  account.hidden = home
  assessment.hidden = !home
  byId('account-link').textContent = user ? 'บัญชีของฉัน' : 'บัญชี'
  if (home) {
    document.title = 'การรับสัมผัสฝุ่น · Airify'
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
  const screen = forms[path]
  if (busy && !client) {
    description.textContent = 'กำลังตรวจสอบการเชื่อมต่อระบบบัญชี…'
  } else if (startupError && !client) {
    description.textContent = startupError
    controls.innerHTML = '<button type="button" data-retry>ลองเชื่อมต่ออีกครั้ง</button>'
  } else if (config?.mode === 'demo') {
    description.textContent = 'โหมดออฟไลน์จำลอง เปิดประเมินฝุ่นได้ทันที ระบบบัญชีจะเปิดในโหมด Supabase'
  } else if (path === '/reset-password' && !recoveryClient) {
    description.textContent = 'เปิดลิงก์จากอีเมลเพื่อเริ่มตั้งรหัสผ่านใหม่'
    controls.innerHTML = links.forgot
  } else if (path === '/auth/callback' || path === '/auth/recovery') {
    description.textContent = 'เปิดลิงก์ล่าสุดจากอีเมล หรือขอลิงก์ใหม่'
    controls.innerHTML = '<div class="account-actions">' + links.confirm + links.forgot + '</div>'
  } else if (screen && (!user || path === '/reset-password')) {
    const [heading, copy, action, fields, actions] = screen
    title.textContent = heading
    description.textContent = copy
    controls.innerHTML = formMarkup(action, fields) + `<div class="account-actions">${actions}</div>`
    const emailField = controls.querySelector('[name="email"]')
    if (emailField) emailField.value = pendingEmail
  } else if (user) {
    title.textContent = 'บัญชีของฉัน'
    description.textContent = 'เข้าสู่ระบบแล้ว'
    controls.innerHTML = formMarkup('logout')
  } else {
    description.textContent = 'เข้าสู่ระบบหรือสร้างบัญชีเพื่อใช้งานบนเว็บและแอป'
    controls.innerHTML = '<div class="account-actions">' + links.login + links.signup + '</div>'
  }
  document.title = title.textContent + ' · Airify'
  if (focus) title.focus()
}

function go(path, { replace = false, message = '', failure = '' } = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', path)
  flash.textContent = path === '/' ? message : ''
  notify(path === '/' ? '' : message, failure)
  render(true)
}

function signedIn(result) {
  user = result.user
  pendingEmail = ''
  go('/', { replace: true, message: result.message })
}

async function initialize(rawUrl) {
  busy = true
  startupError = ''
  render()
  try {
    let configLoaded = false
    config = await loadWebAuthConfig(async (url, options) => {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(5000) })
      configLoaded = response.ok
      return response
    })
    if (!configLoaded) throw new Error('Account configuration unavailable')
    const options = { ...config, defaultRedirectTo: redirect('/auth/callback') }
    const auth = createAuthClient({ ...options, storage: createWebStorage() })
    if (config.mode === 'supabase' && !auth.isConfigured()) {
      startupError = 'ระบบบัญชียังตั้งค่าไม่ครบ (' + auth.getMissingConfig().join(', ') + ')'
      return
    }
    if (rawUrl && config.mode === 'supabase') {
      const parsed = parseAuthCallback(rawUrl, { allowlist: config.allowedRedirects })
      const recovery = parsed.ok && parsed.type === 'recovery'
      // Keep recovery authorization isolated from the ordinary sign-in session.
      const handler = recovery ? createAuthClient({ ...options, storage: createMemoryStorage() }) : auth
      const result = await handler.handleCallback(rawUrl)
      client = auth
      if (result.ok && result.recovery && result.user) {
        recoveryClient = handler
        go('/reset-password', { replace: true })
      } else if (result.ok && result.user) {
        signedIn(result)
      } else {
        go(location.pathname === '/auth/recovery' || recovery ? '/forgot-password' : '/auth/confirm', {
          replace: true,
          failure: result.message,
        })
      }
      return
    }
    const result = await auth.restoreSession()
    client = auth
    user = result.ok ? result.user : null
    if (!result.ok) {
      if (location.pathname === '/') flash.textContent = result.message
      else notify('', result.message)
    }
  } catch {
    startupError = 'เชื่อมต่อระบบบัญชีไม่ได้ ลองอีกครั้งเมื่อเครือข่ายพร้อม'
  } finally {
    busy = false
    render()
  }
}

async function submit(form, resend) {
  if (busy || !client) return
  const values = Object.fromEntries(new FormData(form))
  const action = resend ? 'resend' : form.dataset.action
  const { email, password, token, confirmPassword } = values
  if (email) pendingEmail = email
  if (action === 'reset' && password !== confirmPassword) {
    notify('', 'รหัสผ่านใหม่ทั้งสองช่องต้องตรงกัน')
    form.elements.confirmPassword.focus()
    return
  }
  const requests = {
    login: () => client.signIn({ email, password }),
    signup: () => client.signUp({ email, password, redirectTo: redirect('/auth/confirm') }),
    confirm: () => client.verifyEmail({ email, token, type: 'signup' }),
    resend: () => client.resendConfirmation({ email, redirectTo: redirect('/auth/confirm') }),
    forgot: () => client.requestPasswordReset({ email, redirectTo: redirect('/auth/recovery') }),
    reset: () => recoveryClient.updatePassword({ newPassword: password }),
    logout: () => client.signOut(),
  }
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
      user = recoveryClient = null
      pendingEmail = ''
      document.dispatchEvent(new Event('airify:account-cleared'))
      go(action === 'reset' ? '/login' : '/', { replace: true, message: result.message })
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
    if (focused?.isConnected && document.activeElement === document.body) focused.focus()
  }
}

controls.addEventListener('submit', (event) => {
  event.preventDefault()
  submit(event.target, false)
})
controls.addEventListener('click', (event) => {
  const button = event.target.closest('button')
  if (button?.hasAttribute('data-retry') && !busy) initialize()
  if (button?.hasAttribute('data-resend') && button.form.elements.email.reportValidity()) {
    submit(button.form, true)
  }
})
document.addEventListener('click', (event) => {
  const anchor = event.target.closest('a')
  if (!anchor || anchor.origin !== location.origin || event.button !== 0 ||
    event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (!busy) go(anchor.pathname)
})
window.addEventListener('popstate', () => {
  flash.textContent = ''
  notify()
  render(true)
})
window.addEventListener('storage', (event) => {
  if (event.key !== SESSION_STORAGE_KEY || event.newValue !== null || !user) return
  user = null
  pendingEmail = ''
  document.dispatchEvent(new Event('airify:account-cleared'))
  render()
})
initialize(callbackUrl)
