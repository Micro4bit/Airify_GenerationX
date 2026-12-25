import { validateAreas } from '/areas.js'
import { annualScenario } from '/dose.js'
const $ = (id) => document.getElementById(id)
const form = $('inputs')
const place = $('place')
let results = []
const hour = new Date().getHours()
$('greeting').textContent = hour < 5 ? 'สวัสดียามดึก' : hour < 12 ? 'สวัสดีตอนเช้า' : hour < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น'

const greeting = $('greeting').textContent
function showCalculator(open) {
  if (open && !consentAt) return askPrivacy(true)
  $('map').hidden=true
  $('map-link').setAttribute('aria-current','false')
  $('calculator').hidden = !open
  $('overview').hidden = open
  $('home-link').setAttribute('aria-current', open ? 'false' : 'page')
  $('calc-link').setAttribute('aria-current', open ? 'page' : 'false')
  $('edit').setAttribute('aria-expanded', String(open))
  render()
  if (open) $('time-error').textContent = ''
  window.scrollTo(0, 0)
  const heading = open ? $('calculator').querySelector('h2') : $('overview').querySelector('h1')
  heading.tabIndex = -1
  heading.focus({preventScroll:true})
}
for (const button of document.querySelectorAll('#home-link,#calc-link,.adjust,.rail .brand')) {
  button.onclick = event => {
    event.preventDefault()
    event.stopPropagation()
    showCalculator(button.matches('#calc-link,.adjust'))
  }
}
const periods = [
  {name:'ก่อนเที่ยง', start:0, end:720},
  {name:'ช่วงบ่าย', start:720, end:1080},
  {name:'ช่วงเย็น', start:1080, end:1440},
]
const today = () => new Date(Date.now()+7*3600000).toISOString().slice(0,10)
const clock = minutes => String(Math.floor(minutes/60)).padStart(2,'0') + ':' + String(minutes%60).padStart(2,'0')
let day = today()
let entries = []
let selectedPeriod = -1
async function member(action, fields={}) {
  const result=await fetch('/api/member/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Airify':'1'},body:JSON.stringify(fields),signal:AbortSignal.timeout(10000)})
  if (result.status===401) {
    sessionStorage.removeItem('airify.timeline')
    sessionStorage.removeItem(bodyKey)
    location.replace('/login')
  }
  if(!result.ok) throw Object.assign(Error('Account unavailable'),{status:result.status})
  return result.json()
}
const bodyKey = 'airify.measurements'
let accountWeight = 0
let originalWeight = 0
function applyWeight(weight) {
  const next = Number(weight)
  const changed = next !== accountWeight
  accountWeight = next
  $('kg').textContent = next ? next + ' กก.' : 'ยังไม่ได้ระบุ'
  if (!dialog.open) $('first-weight').value = next || ''
  if (changed && results.length) render()
}
let accountProfile
const editor=$('body-profile')
const emailField=$('profile-email')
const passwordField=$('profile-password')
const codeField=$('profile-code')
const newEmail=()=>emailField.value.trim().toLowerCase()
function showEditor(open) {
  editor.hidden=!open
  $('profile-edit').setAttribute('aria-expanded',String(open))
  $('profile-edit').textContent=open?'ยกเลิก':'แก้ไขข้อมูล'
  $('account-error').textContent=$('account-status').textContent=''
  emailField.value=accountProfile.email
  $('profile-phone').value=accountProfile.phone||''
  originalWeight=accountWeight
  $('profile-weight').value=originalWeight||''
  emailField.oninput()
  if(open) emailField.focus()
}
$('profile-edit').onclick=()=>showEditor(editor.hidden)
emailField.oninput=()=>{
  const changed=newEmail()!==accountProfile.email
  $('change-email').hidden=!changed
  codeField.disabled=passwordField.disabled=!changed
  codeField.required=changed
  passwordField.value=codeField.value=''
  $('account-status').textContent=''
}
function profileError(e){
  $('account-error').textContent=({412:'น้ำหนักในบัญชีเปลี่ยนแล้ว กรุณายกเลิกและเปิดแก้ไขใหม่',403:'รหัสผ่านไม่ถูกต้อง',409:'อีเมลนี้มีบัญชีแล้ว',422:'รหัสไม่ถูกต้องหรือหมดอายุ กรุณาตรวจสอบหรือขอรหัสใหม่',429:'ลองอีกครั้งใน 10 นาที',503:'ส่งอีเมลไม่ได้ กรุณาลองใหม่'})[e.status]||'ทำรายการไม่ได้ กรุณาตรวจสอบข้อมูลอีกครั้ง'
}
$('send-code').onclick=async()=>{
  if(!emailField.reportValidity())return
  if(!passwordField.value){passwordField.focus();$('account-error').textContent='กรอกรหัสผ่านปัจจุบันก่อนขอรหัส';return}
  $('account-error').textContent=$('account-status').textContent=''
  const email=newEmail()
  $('send-code').disabled=true
  try{
    await member('email-code',{email,password:passwordField.value})
    if(!editor.hidden && email===newEmail()){
      $('account-status').textContent='ส่งรหัสแล้ว ใช้ได้ภายใน 10 นาที'
      codeField.focus()
    }
  }catch(e){profileError(e)}
  finally{passwordField.value='';$('send-code').disabled=false}
}
editor.onsubmit=async event=>{
  event.preventDefault()
  const phone=$('profile-phone').value.replace(/[\s()-]/g,'')
  $('account-error').textContent=''
  if(phone&&!/^\+?\d{8,15}$/.test(phone)){
    $('account-error').textContent='กรอกเบอร์โทรศัพท์ 8–15 หลัก'
    return
  }
  $('profile-save').disabled=$('profile-edit').disabled=true
  try{
    const updated=await member('profile',{phone,email:newEmail(),token:codeField.value,...($('profile-weight').valueAsNumber===originalWeight?{}:{weight_kg:$('profile-weight').valueAsNumber,previous_weight_kg:originalWeight})})
    hydrate(updated)

    showEditor(false)
    $('account-status').textContent='บันทึกข้อมูลแล้ว'
  }catch(e){if(e.status===412) await refreshSession();profileError(e)}
  finally{$('profile-save').disabled=$('profile-edit').disabled=false}
}
const key = 'airify.timeline'
const version = 1
let owner
let termsAt = null
let consentAt = null
let pendingCalculator = false
const dialog = $('privacy')
let preferred=''
const prefIds={gps:'pref-gps',areaAlerts:'pref-area-alert',riskAlerts:'pref-risk-alert'}
function hydrate(profile) {
  if(profile.id!==owner) return location.reload()
  accountProfile=profile
  applyWeight(profile.weight_kg)
  $('phone-display').textContent=profile.phone||'ยังไม่ได้ระบุ'
  $('account-description').textContent=profile.email
  $('greeting').textContent = [greeting,profile.nickname].join(' ').trim()
  consentAt=Number(profile.timeline)===1
  $('pref-pdpa').checked=consentAt
  entries=consentAt && profile.day===today()?profile.entries||[]:[]
  for(const [key,id] of Object.entries(prefIds)) $(id).checked=!!profile.prefs?.[key]
  preferred=profile.prefs?.area||''
  if(preferred && results.some(r=>r.id===preferred) && place.value!==preferred) {
    place.value=preferred
    render()
  }
  renderOverview()
}
for(const [key,id] of Object.entries(prefIds)) $(id).onchange=async()=>{
  try {hydrate(await member('preferences',{[key]:$(id).checked}))}
  catch {$(id).checked=!$(id).checked;$('account-error').textContent='บันทึกไม่ได้'}
}
$('pref-pdpa').onclick=e=>{e.preventDefault();askPrivacy(false)}
async function refreshSession(){
  if(!owner||document.hidden||dialog.open)return
  try {
    const p=await member('session')
    hydrate(p)
    if(!consentAt && !$('calculator').hidden) showCalculator(false)

  }catch{$('account-error').textContent='ซิงก์ไม่ได้ กรุณาโหลดใหม่'}
}
document.addEventListener('visibilitychange',refreshSession)
setInterval(refreshSession,30000)

function askPrivacy(openCalculator = false) {
  toggleSettings(false)
  pendingCalculator = openCalculator
  const basic = !termsAt
  $('basic').hidden = !basic
  $('first-weight').disabled = !basic
  $('notice').hidden = basic
  $('terms').required = basic
  $('terms').checked = $('agree').checked = false
  $('agree').required = !basic && !consentAt
  $('opt-in').hidden = !!consentAt
  $('privacy-title').textContent = basic ? 'ข้อมูลพื้นฐาน' : consentAt ? 'จัดการข้อมูลไทม์ไลน์' : 'ก่อนบันทึกไทม์ไลน์'
  $('accept').classList.toggle('withdraw', !!consentAt)
  $('accept').textContent = basic ? 'ดำเนินการต่อ' : consentAt ? 'ถอนความยินยอมและลบไทม์ไลน์' : 'ยินยอมและกรอกข้อมูล'
  dialog.showModal()
  dialog.scrollTop = 0
}
if ($('privacy-button')) $('privacy-button').onclick = () => askPrivacy(false)
dialog.oncancel = e => { if ($('accept').disabled) e.preventDefault() }
dialog.onclose = () => { $('nickname').value = '' }
$('setup-close').onclick = () => dialog.close()
$('setup').onsubmit = async event => {
  event.preventDefault()
  $('accept').disabled = true; $('setup-close').disabled = true
  try {
    const action=!termsAt?'accept':consentAt?'withdraw':'allow'
    const saved=await member(action,{nickname:$('nickname').value.trim(),weight_kg:!termsAt&&$('first-weight').value.trim()!==''?Number($('first-weight').value.trim()):undefined,version:action==='allow'?2:1,confirmed:true})
    applyWeight(saved.weight_kg)
    $('pref-pdpa').checked=!!saved.timeline
    $('policy-error').textContent=''
  } catch {
    $('policy-error').textContent='บันทึกไม่ได้ กรุณาตรวจการเชื่อมต่อแล้วลองอีกครั้ง'
    return
  } finally {
    $('accept').disabled = false; $('setup-close').disabled = false
  }
  dialog.close()
  if (!termsAt) {
    $('greeting').textContent = [greeting, $('nickname').value.trim()].join(' ').trim()
    termsAt = Date.now()

    if (pendingCalculator) askPrivacy(true)
  } else if (consentAt) {
    consentAt = null
    form.reset()
    resetDay()
    showCalculator(false)
    setView('station')
  } else {
    consentAt = true

    if (pendingCalculator) showCalculator(true)
  }
}

function initialize(profile) {
  owner = profile.id
  $('greeting').textContent = [greeting,profile.nickname].join(' ').trim()
  termsAt = profile.terms === 1
  consentAt = profile.timeline === 1
  form.reset()
  hydrate(profile)
  const account = location.pathname === '/account'
  $('account').hidden=!account
  $('assessment').hidden=account
  document.querySelector('.rail').hidden=account
  $('account-description').textContent=profile.email
  document.body.hidden=false
  if(account && location.hash==='#weight'){showEditor(true);$('profile-weight').focus()}
  if (!termsAt && !account) askPrivacy()
}
function resetDay() {
  day = today()
  entries = []
  selectedPeriod = -1
  $('start-time').value = ''

  renderOverview()
}
setInterval(() => { if (today() !== day) resetDay() }, 30000)
function renderOverview() {
  const parts = periods.map(period => {
    let minutes = 0, mass = 0
    for (const entry of entries) {
      const overlap = Math.max(0, Math.min(period.end,entry.end) - Math.max(period.start,entry.start))
      minutes += overlap
      mass += overlap / 60 * entry.rate * entry.pm25
    }
    return {...period, minutes, mass}
  })
  $('air-volume').textContent = entries.length ? entries.reduce((n,e) => n + (e.end-e.start)/60*e.rate*1000,0).toLocaleString('th-TH',{maximumFractionDigits:1}) + ' ลิตร' : '—'
  const sum = parts.reduce((a,b) => a + b.mass, 0)
  $('ring-mass').textContent = entries.length ? sum.toFixed(1) : '—'
  $('breath-rate').textContent = 'สัดส่วนฝุ่นที่อาจได้รับในแต่ละช่วงเวลา (µg)'
  $('entries').replaceChildren(...entries.map(entry => {
    const row = document.createElement('div')
    const remove = document.createElement('button')
    remove.type = 'button'
    remove.textContent = 'ลบ'
    const range = clock(entry.start)+'–'+clock(entry.end)
    remove.setAttribute('aria-label', 'ลบช่วง '+range)
    remove.onclick = async () => {
      try {hydrate(await member('remove',{day,uid:entry.uid}))}
      catch {remove.textContent='ลองลบอีกครั้ง'}
    }
    const info = document.createElement('span')
    info.textContent = range+' น. · '+((entry.end-entry.start)/60*entry.rate*entry.pm25).toFixed(2)+' µg'
    const note = document.createElement('small')
    note.textContent = entry.pm25.toFixed(2)+' µg/m³ · '+entry.rate+' ม³/ชม.'
    info.append(note)
    row.append(info,remove)
    return row
  }))
  if (!entries.length) $('entries').textContent = 'ยังไม่มีช่วงเวลาที่บันทึก'
  const rings = $('exposure-rings')
  rings.replaceChildren()
  const ringDefs = [
    {
      radius: 74,
      stroke: 'url(#ring-grad-inner)',
      color: '#2563eb',
      progress: sum ? parts[0].mass/sum : 0,
      iconX: 97.7,
      iconY: 182.3,
      // Wind / breath icon
      icon: '<path d="M-3.2 -1.2h4.2a1.2 1.2 0 1 0 -1.2 -1.2M-3.2 1h5.4a1.2 1.2 0 1 1 -1.2 1.2" stroke-width="1.35"/>',
    },
    {
      radius: 93,
      stroke: 'url(#ring-grad-mid)',
      color: '#f59e0b',
      progress: sum ? parts[1].mass/sum : 0,
      iconX: 84.2,
      iconY: 195.8,
      // Activity / lung pulse icon
      icon: '<path d="M-4 0h1.6l1.1 -2.8l1.6 5.6l1.1 -2.8h2.6" stroke-width="1.35"/>',
    },
    {
      radius: 112,
      stroke: 'url(#ring-grad-outer)',
      color: '#ef4444',
      progress: sum ? parts[2].mass/sum : 0,
      iconX: 70.8,
      iconY: 209.2,
      // Flame icon (matching Ref)
      icon: '<path d="M0 -3.6C1.6 -1.8 2.8 -0.4 2.8 1.2a2.8 2.8 0 0 1 -5.6 0c0 -1.3 0.7 -2.3 1.4 -3.1c0.1 1 0.8 1.3 1.1 0.4C-0.3 -2.2 -0.2 -3 0 -3.6z" fill="#fff" stroke="none"/>',
    },
  ]
  const iconsLayer = $('ring-icons')
  if (iconsLayer) iconsLayer.replaceChildren()
  for (const def of ringDefs) {
    const track = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    track.setAttribute('r', def.radius)
    track.setAttribute('pathLength', '100')
    track.setAttribute('stroke-dasharray', '75 100')
    track.setAttribute('stroke', '#eff2f7')
    rings.append(track)
    if (entries.length && def.progress > 0) {
      const fill = track.cloneNode()
      fill.setAttribute('stroke', def.stroke)
      fill.setAttribute('stroke-dasharray', (75 * def.progress) + ' 100')
      rings.append(fill)
      if (iconsLayer) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g')
        g.setAttribute('transform', `translate(${def.iconX} ${def.iconY})`)
        g.innerHTML = def.icon
        iconsLayer.append(g)
      }
    }
  }
  const metrics = parts.map((part,i)=>({label:part.name,value:part.minutes ? part.mass.toFixed(2) : '—',color:ringDefs[i].color}))
  $('area-bars').replaceChildren(...metrics.map(m => {
    const item = document.createElement('div')
    item.className = 'ring-stat'
    item.style.setProperty('--ring-color', m.color)
    const label = document.createElement('span')
    label.className = 'ring-stat-label'
    label.textContent = m.label
    const val = document.createElement('b')
    val.textContent = m.value
    item.append(label, val)
    return item
  }))
}
function render() {
  const r = selectedArea()
  const ready = freshHour(r?.at) && r?.status === 'ok' && Number.isFinite(r.pm25)
  form.querySelector('button').disabled = !ready || !accountWeight
  $('scenario').textContent = ''
  $('result').textContent = '—'
  $('summary').textContent = ready ? r.name + ' · PM2.5 ' + r.pm25.toFixed(2) + ' µg/m³' : 'ยังไม่มีข้อมูลสำหรับพื้นที่นี้'
  renderOverview()
  if (!ready || !accountWeight || !form.checkValidity()) return
  const value = annualScenario(
    r.pm25,
    $('rate').valueAsNumber,
    $('hours').valueAsNumber,
    accountWeight,
  )
  $('scenario').textContent =
    accountWeight +
    ' กก. · ' +
    $('hours').value +
    ' ชม./วัน · ' +
    $('rate').value +
    ' ม³/ชม.'
  $('result').textContent = value.toFixed(3)

  $('summary').textContent = r.name + ' · PM2.5 ' + r.pm25.toFixed(2) + ' µg/m³'
}
form.oninput = () => {
  $('time-error').textContent = ''
  $('scenario').textContent = ''
  $('result').textContent = '—'
  $('scenario').textContent = 'กดคำนวณเพื่ออัปเดตผล'
}
place.onchange = async () => {
  $('manual').value=''
  render()
  try {hydrate(await member('preferences',{area:place.value}))} catch {$('time-error').textContent='ซิงก์พื้นที่ไม่ได้'}
}
$('manual').oninput=render
function selectedArea(){
  const r=results[place.selectedIndex]
  const manual=r?.status==='missing'
  $('station-gap').hidden=!manual
  if (!manual || $('manual').dataset.area !== r.id) $('manual').value=''
  $('manual').dataset.area=r?.id||''
  $('manual-wrap').hidden=!manual
  $('manual').required=manual
  $('manual').disabled=!manual
  if(manual && $('manual').value && $('manual').validity.valid)
    return {...r,pm25:$('manual').valueAsNumber,status:'ok',name:r.name+' (กรอกเอง)'}
  return r
}
form.onsubmit = async (e) => {
  e.preventDefault()
  try {
    const current=await member('session')
    if(current.id!==owner || !current.timeline) { location.reload();return }
    if(Number(current.weight_kg)!==accountWeight || !accountWeight){
      hydrate(current)
      $('time-error').textContent='น้ำหนักในบัญชีเปลี่ยนแล้ว กรุณาตรวจผลและยืนยันอีกครั้ง'
      return
    }
  } catch { $('time-error').textContent='ตรวจสอบบัญชีไม่ได้';return }
  if (!consentAt) return askPrivacy(true)
  if (today() !== day) return resetDay()
  const area = selectedArea()
  if(!freshHour(area?.at)) { render(); load(); return }
  if (area?.status !== 'ok' || !form.checkValidity()) return
  const start = $('start-time').valueAsNumber / 60000
  const end = start + Math.round($('hours').valueAsNumber * 60)
  if (end <= start || end > 1440) {
    $('time-error').textContent = 'กรุณาเลือกช่วงเวลาที่สิ้นสุดภายในวันนี้'
    return
  }
  if (entries.some(entry => start < entry.end && end > entry.start)) {
    $('time-error').textContent = 'เวลาซ้อนกับรายการเดิม กรุณาเปลี่ยนเวลาหรือลบรายการเดิม'
    return
  }
  try {
    hydrate(await member('record',{day,start,end,weight_kg:accountWeight,rate:$('rate').valueAsNumber,pm25:area.pm25}))
  } catch (e) {
    $('time-error').textContent=e.status===412?'น้ำหนักเปลี่ยนแล้ว กรุณาตรวจผลอีกครั้ง':'บันทึกไม่ได้ ตรวจสอบช่วงเวลาที่ซ้อนกันและการเชื่อมต่อ'
    await refreshSession()
    return
  }
  selectedPeriod=-1
  $('start-time').value = ''
  setView("estimate")
  showCalculator(false)
}
$('edit').onclick = () => {
  const expanded = $('edit').getAttribute('aria-expanded') === 'true'
  $('edit').setAttribute('aria-expanded', String(!expanded))
}
document.addEventListener('airify:account-cleared', () => {
  owner = ''
  $('greeting').textContent = greeting
  termsAt = consentAt = null
  dialog.close()
  showCalculator(false)
  resetDay()
  form.reset()
  place.selectedIndex = 0
  $('edit').setAttribute('aria-expanded', 'false')
  render()
})
function freshHour(iso) {
  const age=Date.now()-Date.parse(iso)
  return age>=0 && age<7200000
}
let last
let loadingSnapshot = false
async function load() {
  if (loadingSnapshot) return
  loadingSnapshot = true
  try {
    const [grid,prov]=await Promise.allSettled(['/api/v2/areas?source=air4thai','/api/v2/provinces'].map(async path=>{
      const res=await fetch(path,{credentials:'omit',signal:AbortSignal.timeout(8000)})
      const d=await res.json()
      if(!res.ok||d.source!=='air4thai'||!freshHour(d.observedAt))throw Error()
      return path.includes('areas')?validateAreas(d):d
    }))
    const data=prov.value||grid.value
    if(!data)throw Error()
    const statusEl = $('status')
    if (statusEl) {
      statusEl.textContent = new Date(data.observedAt).toLocaleString('th-TH', {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'})
    }
    last=data.observedAt
    results=[...(prov.value?.results||[]).sort((a,b)=>a.name.localeCompare(b.name,'th')),...(grid.value?.results||[]).filter(r=>r.status==='ok')].map(r=>({...r,at:r.id.startsWith('th-')?prov.value.observedAt:grid.value.observedAt}))
    const id=place.value||preferred||'th-10'
    const previous=place.value
    place.replaceChildren(...results.map(r=>new Option(r.name+(r.count===undefined?' · กรุงเทพฯ':r.count?' · เฉลี่ย 24 ชม. จาก '+r.count+' สถานี':' · ไม่มีข้อมูลสถานีรอบนี้'),r.id,false,r.id===id)))
    if (previous && previous!==place.value) place.selectedIndex=-1
    render()
  } catch {
    const statusEl = $('status')
    if (statusEl) {
      statusEl.textContent = last
        ? 'อัปเดตไม่ได้ · รอบล่าสุด ' + last
        : 'ยังโหลดข้อมูลไม่ได้'
    }
  } finally {
    loadingSnapshot = false
    drawMap()
  }
}
load()
// Keep the one-hour schedule independent of visits. Refresh on foreground too.
function schedule() {
  const hour = 3600000
  const delay = hour - (Date.now() % hour) + Math.random() * 30000
  setTimeout(() => {
    if (!document.hidden) load()
    schedule()
  }, delay)
}
schedule()
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) load()
})
if ($('reload')) $('reload').onclick = load

// PM2.5 only, in µg/m³, from the current Air4Thai AQILast station report.
// Never classify the calculator's single-hour examples or a personal dose.
const bands = [
  [15, 'ดีมาก', '#229aff', '#dff2ff', '0–15.0', 'M-27 13Q-22 23 -17 13Z', 'อากาศดีมาก เหมาะสำหรับกิจกรรมกลางแจ้งทุกประเภทและออกกำลังกายได้ตามปกติ'],
  [25, 'ดี', '#14b78b', '#d5f9ec', '15.1–25.0', 'M-26 14Q-22 20 -18 14', 'คุณภาพอากาศดี สามารถทำกิจกรรมกลางแจ้งได้ตามปกติ'],
  [37.5, 'ปานกลาง', '#f7bf27', '#fff2bb', '25.1–37.5', 'M-26 16H-18', 'เริ่มมีฝุ่นสะสม บุคคลทั่วไปทำกิจกรรมได้ตามปกติ แต่กลุ่มเสี่ยงควรสังเกตอาการและลดเวลากลางแจ้งหากอยู่นาน'],
  [75, 'เริ่มมีผลกระทบต่อสุขภาพ', '#ff882f', '#ffe6cd', '37.6–75.0', 'M-27 18Q-22 11 -17 18', 'ควรลดกิจกรรมกลางแจ้งที่ใช้แรงมาก และสวมหน้ากากป้องกันฝุ่นเมื่อออกนอกอาคาร'],
  [Infinity, 'มีผลกระทบต่อสุขภาพ', '#ec4156', '#ffdee4', '75.1 ขึ้นไป', 'M-27 19Q-22 8 -17 19Z', 'หลีกเลี่ยงกิจกรรมกลางแจ้ง สวมหน้ากาก N95 / KF94 ทุกครั้งเมื่อออกนอกบ้าน และเปิดเครื่องฟอกอากาศ'],
]
let openInfoIndex = -1
const stationSelect = $('station-select')
let report
let stationId = 'bkp114t'
try { stationId = localStorage.getItem('airify.station') || stationId } catch {}
function setView(view) {
  $('overview').dataset.view = view
  showStation()
  for (const id of ['station','estimate']) $(id+'-tab').setAttribute('aria-pressed',String(view === id))
}
$('station-tab').onclick = () => setView('station')
$('estimate-tab').onclick = () => setView('estimate')
stationSelect.onchange = () => {
  stationId = stationSelect.value
  try { localStorage.setItem('airify.station',stationId) } catch {}
  showStation()
}
function showStation() {
  if (!$('overview')) return
  const station = report?.readings.find(s => s.id === stationId)
  const age = Date.now() - report?.time
  const fresh = age >= 0 && age < 2 * 3600000
  const valid = $('overview').dataset.view === 'station' && fresh && Number.isFinite(station?.value) && station.value >= 0
  const level = valid ? bands.findIndex(([limit]) => station.value <= limit) : -1
  const [,label,color,soft,,mouth] = bands[level] || [0,'ไม่มีข้อมูลล่าสุด','#98a4b4','#edf1f5',null,'M-26 16H-18']
  $('overview').style.setProperty('--air-soft',soft)
  $('lung-art').style.filter = valid || $('overview').dataset.view === 'estimate' ? '' : 'grayscale(1)'
  $('air-label').textContent = label
  $('air-number').textContent = valid ? station.value.toFixed(1) : '—'
  $('station-time').textContent = report ? (fresh ? 'ข้อมูล ณ ' : 'ข้อมูลเก่า · ') +
    new Date(report.time).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'}) + ' น.' : 'โหลดข้อมูล Air4Thai ไม่ได้'
  const stops = document.querySelectorAll('#pink-lobe stop')
  stops[0].setAttribute('stop-color',soft)
  stops[1].setAttribute('stop-color',color)
  $('mouth').setAttribute('d',mouth)
  $('spark').style.display = level === 0 ? '' : 'none'
  $('eyes').setAttribute('transform',level === 4 ? 'translate(0 5) scale(1 .3)' : 'scale(1)')
  const mood = $('lung-mood')
  mood.setAttribute('d',level < 3 ? '' : level === 3 ? 'M-49 0h-8m106 0h8' : 'M-49 0h-9m7 -10l-7 -4M49 0h9m-7 -10l7 -4')
  mood.setAttribute('stroke',color)
  const gauge = $('air-gauge')
  gauge.replaceChildren()
  const activeInfo = openInfoIndex >= 0 ? openInfoIndex : level
  $('air-scale').replaceChildren(...bands.map(([,name,paint,,range,,desc],index) => {
    const arc = document.createElementNS(gauge.namespaceURI,'circle')
    arc.setAttribute('r',122)
    arc.setAttribute('pathLength',100)
    arc.setAttribute('stroke-dasharray','12 88')
    arc.setAttribute('stroke-width',index === level ? 20 : 13)
    arc.setAttribute('stroke',paint)
    arc.setAttribute('opacity',level === index ? 1 : .32)
    arc.setAttribute('transform','rotate('+(index*54+5.4)+')')
    gauge.append(arc)
    const wrap = document.createElement('div')
    wrap.className = 'air-scale-item'
    wrap.setAttribute('aria-current',String(index === level))
    const row = document.createElement('div')
    row.className = 'air-scale-row'
    const dot = document.createElement('i')
    dot.style.background = paint
    const infoBtn = document.createElement('button')
    infoBtn.type = 'button'
    infoBtn.className = 'air-info-btn'
    infoBtn.setAttribute('aria-label','ความหมายของระดับ ' + name)
    infoBtn.setAttribute('aria-expanded',String(activeInfo === index))
    infoBtn.textContent = 'i'
    infoBtn.onclick = () => {
      openInfoIndex = activeInfo === index ? -2 : index
      showStation()
    }
    const limits = document.createElement('b')
    limits.textContent = range
    row.append(dot,name,infoBtn,limits)
    wrap.append(row)
    if (activeInfo === index && desc) {
      const tip = document.createElement('p')
      tip.className = 'air-info-desc'
      tip.textContent = desc
      wrap.append(tip)
    }
    return wrap
  }))
}
async function loadStations() {
  try {
    const response = await fetch('/data/air-stations.json',{cache:'no-store', signal:AbortSignal.timeout(8000)})
    if (!response.ok) throw Error()
    const data = await response.json()
    if (!Number.isFinite(data.time) || !data.readings?.length) throw Error()
    if(!report && !data.readings.some(s=>s.id===stationId)) stationId=data.readings[0].id
    const options = data.readings.map(s => new Option(s.area + ' · ' + s.id, s.id))
    if (!data.readings.some(s => s.id === stationId)) options.unshift(new Option('สถานีเดิมไม่มีข้อมูล · เลือกสถานี',stationId))
    stationSelect.replaceChildren(...options)
    stationSelect.value = stationId
    stationSelect.disabled = false
    report = data
  } catch {
    if (!report) stationSelect.replaceChildren(new Option('ยังไม่มีข้อมูลสถานี',''))
  }
  showStation()
}
loadStations()
setInterval(loadStations, 300000)
document.addEventListener('visibilitychange', () => {if (!document.hidden) loadStations()})

const settings = $('settings-button')
const menu = $('settings-menu')
const initialView = $('initial-view')
function toggleSettings(open) {
  if (!settings || !menu) return
  settings.setAttribute('aria-expanded', String(open))
  menu.hidden = !open
}
if (settings && menu) settings.onclick = () => toggleSettings(menu.hidden)
$('account-link').addEventListener('click', () => toggleSettings(false))
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.preferences')) toggleSettings(false)
})
document.addEventListener('focusin', event => {
  if (!event.target.closest('.preferences')) toggleSettings(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu && !menu.hidden) {
    toggleSettings(false)
    if (settings) settings.focus()
  }
})
try {
  if (localStorage.getItem('airify.initialView') === 'estimate') {
    if (initialView) initialView.value = 'estimate'
    setView('estimate')
  }
} catch {}
if (initialView) initialView.onchange = () => {
  try { localStorage.setItem('airify.initialView', initialView.value) } catch {}
  toggleSettings(false)
  showCalculator(false)
  setView(initialView.value)
}

$('logout').onclick=async()=>{
  try {
    await member('logout')
    sessionStorage.removeItem(key)
    sessionStorage.removeItem(bodyKey)
    location.replace('/')
  } catch { $('account-error').textContent='ออกจากระบบไม่สำเร็จ กรุณาลองใหม่' }
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
member('session').then(initialize).catch(()=>{
  document.body.hidden=false
  document.body.replaceChildren('เชื่อมต่อบัญชีไม่ได้ กรุณาโหลดหน้าใหม่')
})

import {destination,hex,hint,legend} from '/destination.js'
const searchMap=$('destination')
searchMap.placeholder=hint
$('map-key').textContent=legend
let selectedMap='th-10'
function selectMap(id){
  selectedMap=id
  searchMap.value=''
  drawMap()
  if(innerWidth<760) window.scrollTo(0,0)
}
function drawMap(){
  if($('map').hidden)return
  const data=destination(results,searchMap.value,selectedMap)
  $('map-name').textContent=data.title
  $('map-value').textContent=data.value
  $('map-detail').textContent=data.detail
  $('map-at').textContent=['Air4Thai',data.time].filter(Boolean).join(' · ')
  $('map-options').replaceChildren(...(searchMap.value.trim()?data.matches:[]).map(t=>{
    const b=document.createElement('button')
    b.textContent=t.name
    b.onclick=()=>selectMap(t.id)
    return b
  }))
  for(const t of data.cells){
    let g=$('map-'+t.id)
    if(!g){
      const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
      g=svg('g')
      g.id='map-'+t.id
      g.setAttribute('transform','translate('+t.x+' '+t.y+')')
      g.setAttribute('role','button')
      g.setAttribute('aria-label',t.name)
      g.setAttribute('tabindex','0')
      const path=svg('path'),label=svg('text')
      path.setAttribute('d',hex)
      label.textContent=t.short
      label.setAttribute('y','4')
      g.append(path,label)
      g.onclick=()=>selectMap(t.id)
      g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();selectMap(t.id)}}
      $('map-tiles').append(g)
    }
    g.setAttribute('aria-pressed',String(t.active))
    g.firstChild.setAttribute('fill',t.fill)
  }
}
searchMap.oninput=drawMap
$('map-link').onclick=e=>{
  e.preventDefault()
  $('overview').hidden=$('calculator').hidden=true
  $('map').hidden=false
  for(const link of document.querySelectorAll('.rail nav a'))link.setAttribute('aria-current',link.id==='map-link'?'page':'false')
  drawMap()
  window.scrollTo(0,0)
  load()
}
setInterval(drawMap,30000)
