const $ = (id) => document.getElementById(id)
const controls = $('account-controls')
const place = $('place')
let db,
  auth,
  user,
  ready = false,
  busy = false,
  phone = '',
  retryAt = 0,
  recovery = false
const callback = ['/auth/callback', '/auth/confirm', '/auth/recovery'].includes(
  location.pathname,
)
  ? new URL(location.href)
  : null
if (callback) history.replaceState(null, '', location.pathname)
const redirect = (path) => new URL(path, location.origin).href
function notify(message = '', error = '') {
  $('account-status').textContent = message
  $('account-error').textContent = error
}
function go(path, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', path)
  phone = ''
  notify()
  render()
}
function updateUser(next) {
  if (user && user.id !== next?.id) {
    $('saved-notice').textContent = ''
    document.dispatchEvent(new Event('airify:account-cleared'))
  }
  if (user?.id !== next?.id) {
    choices = null
    closePolicy()
  }
  user = next
}
function favorite() {
  const saved = user?.user_metadata?.airify_area
  return typeof saved === 'string' && /^bkk-[A-Za-z0-9-]{1,24}$/.test(saved)
    ? saved
    : null
}
function favorites() {
  const saved = favorite()
  $('favorites').hidden =
    location.pathname !== '/health' || !user || !place.value
  $('save-area').textContent =
    saved === place.value ? 'ลบพื้นที่โปรด' : 'บันทึกเป็นพื้นที่โปรด'
  $('open-area').hidden = !saved || saved === place.value
  $('open-area').textContent = 'ไปที่พื้นที่โปรด'
}
document.addEventListener('airify:area-changed', favorites)
$('open-area').onclick = () => {
  if (user && favorite())
    document.dispatchEvent(
      new CustomEvent('airify:open-area', { detail: favorite() }),
    )
}
$('save-area').onclick = async () => {
  if (!user || !place.value || busy) return
  const id = user.id
  const area = favorite() === place.value ? null : place.value
  $('save-area').disabled = true
  try {
    const { data, error } = await auth.updateUser({
      data: { airify_area: area },
    })
    if (error || data.user.id !== id) throw Error()
    if (user?.id !== id) return
    updateUser(data.user)
    favorites()
    $('saved-notice').textContent = area ? 'บันทึกแล้ว' : 'ลบแล้ว'
  } catch {
    $('saved-notice').textContent = 'บันทึกไม่ได้ กรุณาลองอีกครั้ง'
  } finally {
    $('save-area').disabled = false
  }
}
const email =
  '<label>อีเมล<input type="email" name="email" autocomplete="email" required></label>'
const password = (signup) =>
  '<label>รหัสผ่าน<input type="password" name="password" autocomplete="' +
  (signup ? 'new-password' : 'current-password') +
  '" required minlength="8"></label>'
const otp =
  '<label>รหัสยืนยัน<input name="token" inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" autocomplete="one-time-code" required></label>'
function form(action, fields, caption) {
  return (
    '<form data-action="' +
    action +
    '">' +
    fields +
    '<button type="submit">' +
    caption +
    '</button></form>'
  )
}
const loginLink = '<a class="account-link" href="/login">เข้าสู่ระบบ</a>'
function accountView(path) {
  const title = $('account-title'),
    description = $('account-description')
  title.textContent = 'บัญชี Airify'
  description.textContent = ''
  controls.replaceChildren()
  if (!ready) {
    description.textContent = 'กำลังเชื่อมต่อ…'
    return
  }
  const signup = path === '/signup'
  if (path === '/reset-password' && recovery) {
    title.textContent = 'ตั้งรหัสผ่านใหม่'
    controls.innerHTML = form(
      'reset',
      password(true) +
        '<label>ยืนยันรหัสผ่าน<input type="password" name="confirm" autocomplete="new-password" required></label>',
      'บันทึกรหัสผ่าน',
    )
  } else if (user) {
    title.textContent = 'บัญชีของฉัน'
    description.textContent = user.email || user.phone || 'เข้าสู่ระบบแล้ว'
    controls.innerHTML = form('logout', '', 'ออกจากระบบ')
  } else if (path === '/forgot-password') {
    title.textContent = 'ลืมรหัสผ่าน'
    controls.innerHTML =
      form('forgot', email, 'ส่งลิงก์ตั้งรหัสผ่านใหม่') + loginLink
  } else if (path === '/auth/confirm') {
    title.textContent = 'ยืนยันอีเมล'
    description.textContent = 'เปิดลิงก์ในอีเมล หรือกรอกรหัสยืนยัน'
    controls.innerHTML = form('confirm', email + otp, 'ยืนยันอีเมล') + loginLink
  } else if (phone) {
    title.textContent = 'ยืนยันเบอร์โทรศัพท์'
    description.textContent = 'กรอกรหัส SMS ที่ส่งไปยัง ' + phone
    controls.innerHTML =
      form('verify', otp, 'ยืนยันรหัส') +
      '<button type="button" data-resend>ส่งรหัสอีกครั้ง</button><button type="button" data-edit>เปลี่ยนเบอร์โทรศัพท์</button>'
  } else {
    title.textContent = signup ? 'สร้างบัญชี Airify' : 'เข้าสู่ระบบ'
    description.textContent = signup
      ? 'เลือกวิธีสมัครสมาชิก'
      : 'เลือกวิธีเข้าสู่ระบบ Airify'
    controls.innerHTML =
      '<button type="button" data-google>ดำเนินการต่อด้วย Google</button>' +
      '<div class="or">หรือ</div>' +
      form(
        'phone',
        '<label>เบอร์โทรศัพท์มือถือ<input type="tel" name="phone" placeholder="08X XXX XXXX" autocomplete="tel" maxlength="24" required></label>',
        'รับรหัสทาง SMS',
      ) +
      '<details><summary>ใช้บัญชีอีเมล</summary>' +
      form(
        signup ? 'signup' : 'login',
        email + password(signup),
        signup ? 'สมัครด้วยอีเมล' : 'เข้าสู่ระบบด้วยอีเมล',
      ) +
      (signup
        ? ''
        : '<a class="account-link" href="/forgot-password">ลืมรหัสผ่าน</a>') +
      '</details>' +
      (signup
        ? loginLink
        : '<a class="account-link" href="/signup">สมัครสมาชิก</a>')
  }
  if (!auth) {
    description.textContent = 'ระบบบัญชียังไม่พร้อมให้บริการ คุณยังดูแผนที่ได้'
    controls
      .querySelectorAll('button,input')
      .forEach((el) => (el.disabled = true))
  }
  document.title = title.textContent + ' · Airify'
}
function render() {
  let path = location.pathname
  if (path === '/health' && ready && !user) {
    history.replaceState(null, '', '/login')
    path = '/login'
  }
  const requested = path === '/health' && !!user && !recovery
  const health = requested && choices?.terms === true
  if (!requested) closePolicy()
  else if (!choices) requestPolicy('read')
  else if (!health) showPolicy('accept')
  const map = path === '/' || health
  $('account').hidden = map
  $('assessment').hidden = !map
  $('assessment').dataset.view = health ? 'member' : 'public'
  $('account-link').href = user ? '/account' : '/login'
  $('account-label').textContent = user ? 'บัญชีของฉัน' : 'เข้าสู่ระบบ'
  $('register-link').hidden = !!user
  $('health-link').hidden = !user || recovery
  for (const link of document.querySelectorAll('.user-nav a')) {
    if (link.pathname === path) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  for (const id of [
    'member-reading',
    'member-method',
    'member-parameters',
    'scenario',
  ])
    $(id).hidden = !health
  $('page-heading').textContent = health
    ? (choices.nickname ? 'สวัสดี ' + choices.nickname + ' · ' : '') +
      'ประเมินการรับสัมผัสฝุ่น'
    : 'แผนที่คุณภาพอากาศ PM2.5'
  document.dispatchEvent(
    new CustomEvent('airify:assessment-access', { detail: health }),
  )
  if (requested && !health) {
    $('account').hidden = true
    return
  }
  if (map) {
    controls.replaceChildren()
    document.title = $('page-heading').textContent + ' · Airify'
  } else accountView(path)
  favorites()
}
function thaiPhone(input) {
  const number = input.trim().replace(/[\s()-]/g, '')
  if (/^(?:0|\+66)[689]\d{8}$/.test(number)) return number.replace(/^0/, '+66')
  return null
}
async function checked(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}
async function verifySession() {
  const { user: verified } = await checked(auth.getUser())
  if (!verified?.id) throw Error()
  updateUser(verified)
}
async function sendCode(number) {
  if (Date.now() < retryAt)
    return notify(
      'กรุณารอ ' +
        Math.ceil((retryAt - Date.now()) / 1000) +
        ' วินาทีก่อนขอรหัสใหม่',
    )
  await checked(
    auth.signInWithOtp({
      phone: number,
      options: {
        channel: 'sms',
        shouldCreateUser: location.pathname === '/signup',
      },
    }),
  )
  retryAt = Date.now() + 60000
  phone = number
  render()
  notify('ส่งรหัสยืนยันแล้ว')
  controls.querySelector('[name=token]')?.focus()
}
async function perform(action, values = {}) {
  if (busy || !auth) return
  busy = true
  controls.querySelectorAll('button').forEach((b) => (b.disabled = true))
  notify('กำลังดำเนินการ…')
  const { email, password, token } = values
  try {
    if (action === 'google') {
      if (place.value) sessionStorage.setItem('airify:return-area', place.value)
      else sessionStorage.removeItem('airify:return-area')
      await checked(
        auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: redirect('/auth/callback') },
        }),
      )
      return
    }
    if (action === 'phone' || action === 'resend') {
      const number = action === 'resend' ? phone : thaiPhone(values.phone)
      if (!number)
        return notify(
          '',
          'กรุณากรอกเบอร์มือถือไทย 10 หลัก หรือใช้รหัสประเทศ +66',
        )
      return await sendCode(number)
    }
    if (action === 'logout' || action === 'reset') {
      if (action === 'reset') {
        if (!recovery || password !== values.confirm)
          return notify('', 'ตรวจสอบรหัสผ่านทั้งสองช่องอีกครั้ง')
        await checked(auth.updateUser({ password }))
      }
      await checked(auth.signOut({ scope: 'local' }))
      updateUser(null)
      recovery = false
      go(action === 'reset' ? '/login' : '/', true)
      return
    }
    if (action === 'forgot') {
      await checked(
        auth.resetPasswordForEmail(email, {
          redirectTo: redirect('/auth/recovery'),
        }),
      )
      return notify('ตรวจสอบลิงก์ตั้งรหัสผ่านในอีเมลของคุณ')
    }
    if (action === 'signup') {
      const data = await checked(
        auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirect('/auth/confirm') },
        }),
      )
      if (!data.session) {
        go('/auth/confirm')
        return
      }
    } else if (action === 'verify')
      await checked(auth.verifyOtp({ phone, token, type: 'sms' }))
    else if (action === 'confirm')
      await checked(auth.verifyOtp({ email, token, type: 'email' }))
    else if (action === 'login')
      await checked(auth.signInWithPassword({ email, password }))
    else return
    await verifySession()
    go('/health', true)
  } catch (e) {
    notify(
      '',
      e.status === 429
        ? 'ขอรหัสบ่อยเกินไป กรุณารอแล้วลองใหม่'
        : action === 'verify'
          ? 'รหัสไม่ถูกต้องหรือหมดอายุ กรุณาลองใหม่'
          : action === 'phone' || action === 'resend'
            ? 'ส่งรหัสไม่ได้ ตรวจสอบเบอร์และสมัครสมาชิกก่อนเข้าสู่ระบบ'
            : 'ดำเนินการไม่สำเร็จ กรุณาตรวจสอบข้อมูลแล้วลองใหม่',
    )
  } finally {
    busy = false
    controls.querySelectorAll('button').forEach((b) => (b.disabled = false))
    controls
      .querySelectorAll('input[type=password], input[name=token]')
      .forEach((el) => (el.value = ''))
  }
}
controls.addEventListener('submit', (e) => {
  e.preventDefault()
  perform(e.target.dataset.action, Object.fromEntries(new FormData(e.target)))
})
controls.addEventListener('click', (e) => {
  if (e.target.closest('[data-google]')) perform('google')
  if (e.target.closest('[data-resend]')) perform('resend')
  if (e.target.closest('[data-edit]')) {
    phone = ''
    notify()
    render()
  }
})
document.addEventListener('click', (e) => {
  const link = e.target.closest('a')
  if (
    !link ||
    link.origin !== location.origin ||
    e.button ||
    e.ctrlKey ||
    e.shiftKey ||
    e.metaKey ||
    e.altKey
  )
    return
  e.preventDefault()
  if (busy) return
  if (link.matches('.brand') && !$('national').hidden) $('back-map').click()
  if (link.pathname !== location.pathname) go(link.pathname)
  window.scrollTo(0, 0)
})
window.addEventListener('popstate', () => {
  phone = ''
  notify()
  render()
})
async function start() {
  render()
  try {
    const config = await (
      await fetch('/api/v1/auth/config', {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      })
    ).json()
    if (!config.configured || config.mode !== 'supabase') return
    db = globalThis.supabase.createClient(
      config.supabaseUrl,
      config.supabaseAnonKey,
      {
        auth: {
          flowType: 'pkce',
          detectSessionInUrl: false,
          persistSession: true,
          autoRefreshToken: true,
        },
      },
    )
    auth = db.auth
    auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        updateUser(null)
        recovery = false
        if (!busy) render()
      }
    })
    if (
      callback &&
      (callback.searchParams.has('error') || callback.hash.includes('error='))
    )
      throw Error()
    const code = callback?.searchParams.get('code')
    if (code) {
      await checked(auth.exchangeCodeForSession(code))
      await verifySession()
      recovery = callback.pathname === '/auth/recovery'
      go(recovery ? '/reset-password' : '/health', true)
    } else if ((await checked(auth.getSession())).session) await verifySession()
  } catch {
    updateUser(null)
    notify('', 'ยืนยันบัญชีไม่ได้ กรุณาเข้าสู่ระบบอีกครั้ง')
  } finally {
    ready = true
    render()
  }
}

let choices = null
let pending = null
let decision
let saveAfterApproval = false
const policy = $('privacy')
function closePolicy() {
  pending = null
  saveAfterApproval = false
  policy.close()
  $('decision').reset()
}
function showPolicy(action) {
  decision = action
  const basic = action === 'accept'
  const check = basic || action === 'allow'
  $('basic').hidden = !basic
  $('timeline-policy').hidden = basic || action === 'read'
  $('permission').hidden = !check
  $('agree').required = check
  $('agree').checked = false
  $('agreement').textContent = basic
    ? 'ฉันยอมรับข้อตกลงการใช้งาน'
    : 'ฉันยินยอมให้บันทึกผลลงไทม์ไลน์ในหน้านี้'
  $('privacy-title').textContent = basic
    ? 'ข้อมูลพื้นฐาน'
    : action === 'read'
      ? 'ตรวจสอบบัญชี'
      : 'นโยบายไทม์ไลน์ · ฉบับที่ 1'
  $('accept').textContent = {
    accept: 'ดำเนินการต่อ',
    allow: 'ยินยอม',
    withdraw: 'ถอนความยินยอมและลบรายการ',
    read: 'ลองอีกครั้ง',
  }[action]
  $('accept').disabled = false
  $('decline').textContent =
    basic || action === 'read' ? 'กลับไปดูแผนที่' : 'ปิด'
  $('policy-error').textContent = ''
  if (!policy.open) policy.showModal()
}
async function requestPolicy(action) {
  if (pending || !user) return
  const token = {}
  pending = token
  $('accept').disabled = true
  try {
    const { data, error } = await db
      .rpc('airify_choices', {
        action,
        policy_version: 1,
        nickname: action === 'accept' ? $('nickname').value.trim() : '',
      })
      .abortSignal(AbortSignal.timeout(8000))
    if (pending !== token) return
    if (
      error ||
      data?.member !== user.id ||
      typeof data.terms !== 'boolean' ||
      typeof data.timeline !== 'boolean'
    )
      throw Error()
    choices = data
    const shouldSave = saveAfterApproval
    closePolicy()
    if (!data.timeline) $('history').replaceChildren()
    if (
      !data.terms ||
      action === 'accept' ||
      (action === 'read' && !shouldSave)
    ) {
      render()
    } else if (shouldSave && data.timeline) {
      document.dispatchEvent(new Event('airify:record'))
    } else if (shouldSave) {
      saveAfterApproval = true
      showPolicy('allow')
    }
  } catch {
    if (pending !== token) return
    if (action === 'read') showPolicy('read')
    $('policy-error').textContent =
      'เชื่อมต่อข้อมูลบัญชีไม่ได้ กรุณาลองอีกครั้ง'
  } finally {
    if (pending === token) {
      pending = null
      $('accept').disabled = false
    }
  }
}
$('decision').onsubmit = (event) => {
  event.preventDefault()
  requestPolicy(decision)
}
policy.oncancel = (event) => {
  event.preventDefault()
  $('decline').click()
}
$('decline').onclick = () => {
  if (pending) return
  closePolicy()
  if (!choices?.terms) go('/')
}
$('privacy-settings').onclick = () =>
  showPolicy(choices?.timeline ? 'withdraw' : 'allow')
$('save-result').onclick = () => {
  if (pending || !choices?.terms || !user) return
  saveAfterApproval = true
  if (choices.timeline) requestPolicy('read')
  else showPolicy('allow')
}
start()
