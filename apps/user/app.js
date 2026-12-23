import { validateAreas, selectedIndex, nearest } from '/areas.js'
import { annualScenario } from '/dose.js'
import { basemap, mapXY, hexPoints, REGION_BOUNDS, regionalLayer, stationLayer, selectionMarker } from '/basemap.js'
const $ = (id) => document.getElementById(id)
const form = $('inputs'),
  place = $('place')
const svg = 'http://www.w3.org/2000/svg'
const base = basemap($('map'), $('map-tools'))
const mapBounds = [-620,-620,11240,9240]
let layerData, coverage
$('map').addEventListener('click',event=>{
  if (source!=='air4thai' || !data?.stations || stale || unavailable || !coverage) return
  const row=coverage.pick($('map'),event)
  if(row) choose(row.id)
})
let memberAssessment = false
let scenarioConfirmed = false
let data = null,
  chosen = null,
  source = 'simulation',
  stale = false,
  unavailable = false
const read = (path) =>
  fetch(path, { credentials: 'omit', signal: AbortSignal.timeout(8000) })
const time = (value) =>
  new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Bangkok',
  }).format(new Date(value))
function choose(id) {
  if (source === 'air4thai' && id == null && data) {
    const distance = (p) => Math.hypot(p.x - 5000, p.y - 4000)
    id = data.results
      .filter((p) => p.status === 'ok')
      .sort((a, b) => distance(a) - distance(b))[0]?.id
  }
  place.selectedIndex = selectedIndex(data?.results || [], id)
  chosen = id ?? (place.value || null)
  render()
}
function draw() {
  const map = $('map')
  map.replaceChildren()
  $('station-reading').hidden=true
  const geo = source === 'air4thai' && Boolean(globalThis.geodesic)
  if (data?.stations && !geo) {
    base.set(false,mapBounds)
    $('low').textContent=$('high').textContent='—'
    $('station-reading').hidden=false
    $('station-reading').textContent='โหลดการฉายพิกัดไม่สำเร็จ กรุณาโหลดหน้าใหม่'
    return
  }
  const regional = geo && Boolean(data?.stations)
  const bounds = regional || (geo && !data) ? REGION_BOUNDS : mapBounds
  base.set(geo,bounds)
  if (!data || stale || unavailable) {
    $('low').textContent = $('high').textContent = '—'
    return
  }
  if (regional) {
    if (layerData!==data) {coverage=regionalLayer(data.results);layerData=data}
    map.append(coverage.group)
    $('low').textContent=coverage.hasValues?coverage.min.toFixed(1):'—'
    $('high').textContent=coverage.hasValues?coverage.max.toFixed(1)+' µg/m³':'—'
    const selected=data.results[place.selectedIndex]
    if (selected) map.append(selectionMarker(selected))
    map.append(stationLayer(data.stations,desc=>{$('station-reading').textContent=desc}))
    $('station-reading').hidden=false
    base.set(geo,bounds)
    return
  }
  const cells = data.results.filter(
    (p) => p.id.startsWith('demo-') || p.id.startsWith('bkk-'),
  )
  const values = cells.filter((r) => r.status === 'ok').map((r) => r.pm25)
  const low = Math.min(...values),
    high = Math.max(...values)
  $('low').textContent = values.length ? low.toFixed(1) : '—'
  $('high').textContent = values.length ? high.toFixed(1) + ' µg/m³' : '—'
  for (const row of cells) {
    const active = row.id === chosen
    const cell = document.createElementNS(svg, 'polygon')
    const points = hexPoints(row,geo,558)
    cell.setAttribute('points', points.join(' '))
    const ok = row.status === 'ok'
    cell.setAttribute('fill', ok ? 'var(--primary)' : 'var(--line)')
    if (ok)
      cell.setAttribute(
        'fill-opacity',
        0.16 + (0.57 * (row.pm25 - low)) / (high - low || 1),
      )
    const title = document.createElementNS(svg, 'title')
    title.textContent =
      row.name + ' · ' + (ok ? row.pm25.toFixed(2) + ' µg/m³' : 'ไม่มีข้อมูล')
    cell.append(title)
    if (geo && !ok) cell.setAttribute('fill-opacity','0.55')
    cell.setAttribute('stroke', 'white')
    cell.setAttribute('stroke-width','18')
    if (active) {
      cell.setAttribute('stroke', 'var(--ink)')
      cell.setAttribute('stroke-width', '75')
    }
    cell.addEventListener('click', () => choose(row.id))
    map.append(cell)
  }
  const r = data.results[place.selectedIndex]
  if (r) {
    const pin = document.createElementNS(svg, 'circle')
    const [px,py] = mapXY(r,geo)
    pin.setAttribute('cx', px)
    pin.setAttribute('cy', py)
    pin.setAttribute('pointer-events','none')
    pin.setAttribute('r', '180')
    pin.setAttribute('fill', 'var(--ink)')
    pin.setAttribute('stroke', 'white')
    pin.setAttribute('stroke-width', '76')
    map.append(pin)
  }
}
function render() {
  place.dataset.source = source
  document.dispatchEvent(new Event('airify:area-changed'))
  const r = data?.results[place.selectedIndex]
  const ok = !stale && !unavailable && r?.status === 'ok'
  $('coords').textContent =
    source === 'air4thai' && r
      ? 'ศูนย์กลางช่อง · ' + r.lat.toFixed(4) + '° N, ' + r.lon.toFixed(4) + '° E'
      : ''
  $('scenario').textContent = ''
  $('pm').textContent = ok ? r.pm25.toFixed(2) : '—'
  $('result').textContent = '—'
  $('summary').textContent = unavailable
    ? 'ยังไม่มีข้อมูลจากแหล่งที่เลือก'
    : stale
      ? 'ข้อมูลเกิน 2 ชั่วโมง จึงหยุดคำนวณ'
      : !r
        ? 'กรุณาเลือกพื้นที่ใหม่'
        : ok
          ? ''
          : 'ไม่มีข้อมูลรองรับตำแหน่งนี้'
  form.querySelector('button').disabled = !ok || !memberAssessment
  draw()
  if (!memberAssessment || !ok || !scenarioConfirmed || !form.checkValidity()) {
    if (memberAssessment && ok) $('scenario').textContent = 'ระบุข้อมูลการรับสัมผัสและกดคำนวณ ADD'
    return
  }
  const value = annualScenario(
    r.pm25,
    $('rate').valueAsNumber,
    $('hours').valueAsNumber,
    $('kg').valueAsNumber,
  )
  $('scenario').textContent =
    $('kg').value +
    ' กก. · ' +
    $('hours').value +
    ' ชม./วัน · ' +
    $('rate').value +
    ' ม³/ชม.'
  $('result').textContent = Number.isFinite(value) ? value.toFixed(3) : '—'
}
document.addEventListener('airify:assessment-access', (event) => {
  memberAssessment = event.detail === true
  if (!memberAssessment) scenarioConfirmed = false
  render()
})
form.oninput = () => {
  if (!memberAssessment) return
  scenarioConfirmed = false
  $('result').textContent = '—'
  $('scenario').textContent = 'กดคำนวณเพื่ออัปเดตผล'
}
place.onchange = () => choose(place.value)
form.onsubmit = (e) => {
  e.preventDefault()
  if (!memberAssessment || !form.checkValidity()) return
  scenarioConfirmed = true
  render()
  if (matchMedia('(max-width:760px)').matches) {
    $('edit').setAttribute('aria-expanded', 'false')
    $('edit').focus()
    place.scrollIntoView({ block: 'center' })
  }
}
$('edit').onclick = () =>
  $('edit').setAttribute(
    'aria-expanded',
    String($('edit').getAttribute('aria-expanded') !== 'true'),
  )
document.addEventListener('airify:account-cleared', () => {
  form.reset()
  memberAssessment = false
  scenarioConfirmed = false
  $('edit').setAttribute('aria-expanded', 'false')
  render()
})
$('locate').onclick = () => {
  if (!navigator.geolocation) {
    $('summary').textContent = 'เลือกพื้นที่จากรายการได้เลย'
    return
  }
  const current = data
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (!current || current !== data) return
      const row = nearest(current.results, coords.latitude, coords.longitude)
      choose(row?.id ?? 'outside')
      if (!row) $('summary').textContent = 'อยู่นอกพื้นที่นำร่อง กรุณาเลือกช่องเอง'
    },
    () => {
      $('summary').textContent = 'รับตำแหน่งไม่ได้ กรุณาเลือกจากรายการ'
    },
    { timeout: 9000 },
  )
}
async function checkSource() {
  try {
    const res = await read('/api/v2/status')
    if (!res.ok) return
    const state = await res.json()
    $('sources').hidden = !state.enabled && source === 'simulation'
    $('live-status').textContent = state.observedAt
      ? 'รอบ Air4Thai ' + time(state.observedAt)
      : 'ยังไม่มีรอบ Air4Thai ที่ผ่านการตรวจ'
    $('source-toggle').disabled = source === 'simulation' && !state.observedAt
    return state
  } catch {
    /* The current snapshot remains usable without the source selector. */
  }
}
let warmup
function setSource(next) {
  clearTimeout(warmup)
  source = next
  $('sources').hidden = false
  $('source-toggle').disabled = false
  $('live-status').hidden = source === 'air4thai'
  $('region').textContent =
    source === 'air4thai' ? 'กรุงเทพฯ และปริมณฑล' : 'แผนที่ความเข้มข้น'
  $('source').textContent =
    source === 'simulation' ? 'ข้อมูลจำลอง' : 'Air4Thai · ค่าประมาณ'
  $('source-toggle').textContent =
    source === 'simulation' ? 'ดูข้อมูล Air4Thai' : 'ดูข้อมูลจำลอง'
  chosen = null
  data = null
  stale = false
  unavailable = true
  place.replaceChildren()
  $('locate').hidden = true
  $('map-caption').textContent =
    source === 'simulation'
      ? 'เลือกช่องสีเพื่อดูค่า PM2.5 ช่องสีเทายังไม่มีข้อมูลรองรับ'
      : 'กรุงเทพฯ และ 5 จังหวัดปริมณฑล · ระยะศูนย์กลาง 1 กม. ช่องสีเทายังไม่มีข้อมูลรองรับ · ▲ สถานี Air4Thai (ค่าที่วัดได้)'
  $('status').textContent = 'กำลังโหลด…'
  render()
}
$('source-toggle').onclick = () => {
  if ($('reload').disabled) return
  setSource(source === 'simulation' ? 'air4thai' : 'simulation')
  load()
}
function updateAge() {
  const aged =
    source === 'air4thai' &&
    data &&
    Date.now() - Date.parse(data.observedAt) > 7200000
  if (aged && !stale) {
    stale = true
    render()
  }
}
async function load(initial = false) {
  if ($('reload').disabled) return
  $('reload').disabled = true
  if (initial) {
    const state = await checkSource()
    const preference = new URLSearchParams(location.search).get('source')
    if (
      preference === 'air4thai' ||
      ((state?.enabled || ['airify.micro4bit.com', 'airify-generationx.onrender.com'].includes(location.hostname)) && preference !== 'simulation')
    )
      setSource('air4thai')
    else $('source').textContent = 'ข้อมูลจำลอง'
    // Retain the requested ID through cold starts and never substitute another area.
    chosen = new URLSearchParams(location.hash.slice(1)).get('area') || null
  } else void checkSource()
  try {
    const res = await read('/api/v2/areas?source=' + source)
    if (!res.ok) {
      if (res.status === 503 && initial && source === 'air4thai') {
        $('status').textContent =
          'กำลังรอข้อมูลจาก Air4Thai · จะตรวจอีกครั้งใน 15 วินาที'
        warmup = setTimeout(() => load(), 15000)
        return
      }
      throw Error()
    }
    const next = validateAreas(await res.json())
    if (
      next.source !== source ||
      (data && Date.parse(next.observedAt) < Date.parse(data.observedAt))
    )
      throw Error()
    $('status').textContent =
      'รอบข้อมูล ' + time(next.observedAt) + ' น. · เวลาไทย'
    if (data?.observedAt === next.observedAt && Boolean(data.stations)===Boolean(next.stations) && !stale) return
    data = next
    $('station-reading').textContent=next.stations ? next.stations.length+' สถานี Air4Thai · กดสามเหลี่ยมเพื่อดูค่าที่วัดได้' : ''
    if (source==='air4thai' && !next.stations) {
      $('region').textContent='กรุงเทพฯ · พื้นที่เดิม'
      $('map-caption').textContent='ข้อมูลรอบเดิม 10 × 8 กม. · รอข้อมูลจาก Grid ภูมิภาค'
    } else if (source==='air4thai') {
      $('region').textContent='กรุงเทพฯ และปริมณฑล'
      $('map-caption').textContent='กรุงเทพฯ และ 5 จังหวัดปริมณฑล · ระยะศูนย์กลาง 1 กม. ช่องสีเทายังไม่มีข้อมูลรองรับ · ▲ สถานี Air4Thai (ค่าที่วัดได้)'
    }
    unavailable = false
    stale =
      source === 'air4thai' &&
      Date.now() - Date.parse(data.observedAt) > 7200000
    place.replaceChildren(
      ...data.results.map(
        (r) =>
          new Option(r.name + (r.status === 'ok' ? '' : ' · ไม่มีข้อมูล'), r.id),
      ),
    )
    $('locate').hidden = source !== 'air4thai'
    choose(chosen)
  } catch {
    unavailable = !data
    $('status').textContent = data
      ? 'อัปเดตไม่ได้ · รอบล่าสุด ' + time(data.observedAt)
      : source === 'air4thai'
        ? 'ยังไม่มีรอบ Air4Thai ที่พร้อมใช้ ลองอัปเดตอีกครั้ง'
        : 'ยังโหลดข้อมูลไม่ได้'
    render()
  } finally {
    updateAge()
    $('reload').disabled = false
  }
}
load(true)
function schedule() {
  const hour = 3600000
  const minute = (Date.now() % hour) / 60000
  const delay =
    ([6, 21, 41, 66].find((m) => m > minute) - minute) * 60000 +
    Math.random() * 30000
  setTimeout(() => {
    if (!document.hidden) load()
    schedule()
  }, delay)
}
schedule()
setInterval(updateAge, 30000)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) load()
})
$('reload').onclick = () => load()
