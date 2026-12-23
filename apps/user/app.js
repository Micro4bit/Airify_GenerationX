import { horizon } from '/horizon.js'
import { activeCodes, provinceAt } from '/metro.js'
import { drawThailand, names } from '/thailand.js'
import { validateAreas, selectedIndex, nearest } from '/areas.js'
import { annualScenario } from '/dose.js'
import { mapXY, regionalLayer, stationLayer } from '/basemap.js'
const $ = (id) => document.getElementById(id)
const place = $('place'),
  form = $('inputs'),
  map = $('map')
const base = horizon(map, choose)
const source = 'air4thai'
let memberAssessment = false,
  scenarioConfirmed = false
let snapshot,
  data,
  province = '10',
  chosen = null,
  coverage,
  bounds
let stale = false,
  unavailable = true
let deepLink = new URLSearchParams(location.hash.slice(1)).get('area')
const time = (value) =>
  new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Bangkok',
  }).format(new Date(value))
if (location.pathname === '/auth/callback') {
  try {
    deepLink = sessionStorage.getItem('airify:return-area')
    sessionStorage.removeItem('airify:return-area')
  } catch {
    /* The national view remains available without storage. */
  }
}
$('guide').onclick = () => $('instructions').showModal()
$('area-search').onsubmit = (event) => {
  event.preventDefault()
  const query = $('query').value.trim().toLowerCase()
  const code = activeCodes.find((c) => query && names.get(c).includes(query))
  const row = snapshot?.results.find(
    (r) =>
      r.id.toLowerCase() === query ||
      r.id.slice(4).toLowerCase() === query ||
      r.name.toLowerCase() === query,
  )
  if (code) openProvince(code)
  else if (row && !stale) openProvince(row.code, row.id)
  else {
    $('search-feedback').textContent = 'ไม่พบจังหวัดหรือช่องที่เปิดให้บริการ'
    return
  }
  $('query').value = ''
  $('map').scrollIntoView({ block: 'nearest' })
}
function overview() {
  const list = $('province-list')
  list.replaceChildren()
  for (const code of activeCodes) {
    const rows =
      snapshot?.groups.get(code)?.filter((r) => r.status === 'ok') || []
    const button = document.createElement('button')
    const value = document.createElement('strong')
    button.type = 'button'
    button.dataset.code = code
    button.onclick = () => openProvince(code)
    value.textContent =
      rows.length && !stale
        ? (rows.reduce((sum, r) => sum + r.pm25, 0) / rows.length).toFixed(1)
        : '—'
    button.append(names.get(code), value)
    list.append(button)
  }
}
function choose(id) {
  if (!data) return
  place.selectedIndex = selectedIndex(data.results, id)
  chosen = place.value || null
  render()
}
function openProvince(code, id = null) {
  if (code !== null && !activeCodes.includes(code)) return
  if (!code && province) lastArea = [province, chosen]
  $('search-feedback').textContent = ''
  province = code
  $('national').hidden = !!code
  $('regional').hidden = !code
  $('province').value = code || ''
  $('map-caption').textContent = 'ช่องสีเทายังไม่มีค่าประมาณ · ▲ สถานี Air4Thai'
  $('locate').hidden = !snapshot || stale
  place.replaceChildren()
  data = coverage = chosen = null
  unavailable = !snapshot
  $('station-reading').textContent = ''
  if (!code || !snapshot) {
    render()
    return
  }
  const results = snapshot.groups.get(code)
  const stations = snapshot.stations.filter((s) => s.code === code)
  data = { results, stations }
  $('station-reading').textContent = stations.length
    ? stations.length + ' สถานี · เลือก ▲ เพื่อดูค่าที่วัดได้'
    : 'ไม่มีสถานีที่รายงานค่าในจังหวัดนี้'
  const points = results.map((row) => mapXY(row, true))
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  const left = Math.min(...xs),
    top = Math.min(...ys)
  bounds = [
    left - 1600,
    top - 1600,
    Math.max(...xs) - left + 3200,
    Math.max(...ys) - top + 3200,
  ]
  coverage = regionalLayer(results)
  const byDistance = (r) => Math.hypot(r.x - 5000, r.y - 4000)
  const first =
    results
      .filter((r) => r.status === 'ok')
      .sort((a, b) => byDistance(a) - byDistance(b))[0] || results[0]
  place.replaceChildren(
    ...results.map(
      (r) => new Option(r.name + (r.status === 'ok' ? '' : ' · ไม่มีข้อมูล'), r.id),
    ),
  )
  choose(id ?? first?.id)
}
function draw() {
  const empty = !coverage || stale || unavailable
  $('station-reading').hidden =
    empty || !$('stations').matches('[aria-pressed=true]')
  $('scale').hidden =
    empty || !coverage.hasValues || !$('cells').matches('[aria-pressed=true]')
  $('map-caption').hidden = empty
  $('map-empty').hidden = !empty
  $('map-empty').textContent = stale
    ? 'ข้อมูลเกิน 2 ชั่วโมง รอข้อมูลรอบใหม่'
    : 'ยังไม่มีข้อมูลสถานีและค่าประมาณจาก Air4Thai'
  place.disabled = empty
  base.draw(
    province,
    empty ? null : coverage,
    bounds,
    data?.results[place.selectedIndex],
    empty
      ? null
      : stationLayer(data.stations, (label) => {
          $('station-reading').textContent = label
        }),
  )
  if (empty) return
  if (coverage.hasValues) {
    $('low').textContent = coverage.min.toFixed(1)
    $('high').textContent = coverage.max.toFixed(1) + ' µg/m³'
  }
}
let lastArea = ['10', null]
$('back-map').onclick = () => openProvince(...lastArea)
for (const id of ['cells', 'stations'])
  $(id).onclick = () => {
    $(id).setAttribute(
      'aria-pressed',
      String($(id).getAttribute('aria-pressed') !== 'true'),
    )
    draw()
  }
drawThailand($('thailand'), openProvince)
$('province').replaceChildren(
  ...activeCodes.map((code) => new Option(names.get(code), code)),
)
$('province').onchange = () => openProvince($('province').value)
$('back-country').onclick = () => openProvince(null)
document.addEventListener('airify:open-area', (e) => {
  const id = e.detail
  const row = snapshot?.results.find((r) => r.id === id)
  if (row) openProvince(row.code, id)
})
function render() {
  place.dataset.source = source
  document.dispatchEvent(new Event('airify:area-changed'))
  const r = data?.results[place.selectedIndex]
  const ok = Boolean(province) && !stale && !unavailable && r?.status === 'ok'
  $('region').textContent = [names.get(province), r?.name].filter(Boolean).join(' · ')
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
  $('save-result').disabled = true
  draw()
  if (!memberAssessment || !ok || !scenarioConfirmed || !form.checkValidity()) {
    if (memberAssessment && ok)
      $('scenario').textContent = 'ระบุข้อมูลการรับสัมผัสและกดคำนวณ ADD'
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
  $('save-result').disabled = !Number.isFinite(value)
  $('result').textContent = Number.isFinite(value) ? value.toFixed(3) : '—'
}
document.addEventListener('airify:assessment-access', (event) => {
  memberAssessment = event.detail === true
  if (memberAssessment && !province) openProvince(...lastArea)
  if (!memberAssessment) scenarioConfirmed = false
  render()
})
document.addEventListener('airify:record', () => {
  updateAge()
  if (!memberAssessment || stale || $('save-result').disabled) return
  const item = document.createElement('li')
  item.textContent = [
    names.get(province),
    data.results[place.selectedIndex].name,
    time(snapshot.observedAt),
    $('result').textContent + ' µg/kg/day',
  ].join(' · ')
  $('history').prepend(item)
  $('history').closest('details').open = true
  $('save-result').disabled = true
})
form.oninput = () => {
  $('save-result').disabled = true
  if (!memberAssessment) return
  scenarioConfirmed = false
  $('result').textContent = '—'
  $('scenario').textContent = 'กดคำนวณเพื่ออัปเดตผล'
}
place.onchange = () => choose(place.value)
form.onsubmit = (e) => {
  e.preventDefault()
  updateAge()
  if (stale || !memberAssessment || !form.checkValidity()) return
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
  $('history').replaceChildren()
  form.reset()
  memberAssessment = false
  scenarioConfirmed = false
  $('edit').setAttribute('aria-expanded', 'false')
  render()
})

$('locate').onclick = () => {
  const current = snapshot
  const origin = [province, chosen]
  const fail = () => {
    $('summary').textContent = 'รับตำแหน่งไม่ได้ กรุณาเลือกช่องเอง'
  }
  if (!navigator.geolocation) return fail()
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (
        current !== snapshot ||
        !current ||
        stale ||
        origin[0] !== province ||
        origin[1] !== chosen
      )
        return
      const code = provinceAt({ lat: coords.latitude, lon: coords.longitude })
      const row =
        code &&
        nearest(current.groups.get(code), coords.latitude, coords.longitude)
      if (row) openProvince(code, row.id)
      else {
        choose('outside')
        $('summary').textContent = 'ตำแหน่งอยู่นอกพื้นที่ให้บริการ'
      }
    },
    fail,
    { timeout: 9000 },
  )
}
function updateAge() {
  if (
    snapshot &&
    Date.now() - Date.parse(snapshot.observedAt) >= 7200000 &&
    !stale
  ) {
    stale = true
    $('status').textContent = 'ข้อมูลเกิน 2 ชั่วโมง รอรอบใหม่จาก Air4Thai'
    $('locate').hidden = true
    overview()
    render()
  }
}
async function load() {
  if ($('reload').disabled) return
  $('reload').disabled = true
  try {
    const snapshotBeforeLoad = snapshot
    const res = await fetch('/api/v2/areas?source=air4thai', {
      credentials: 'omit',
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) throw Error()
    const next = validateAreas(await res.json())
    const timestamp = Date.parse(next.observedAt)
    if (
      next.source !== source ||
      !next.stations ||
      timestamp > Date.now() ||
      !globalThis.geodesic ||
      (snapshot && timestamp < Date.parse(snapshot.observedAt))
    )
      throw Error()
    $('status').textContent =
      'รอบข้อมูล ' + time(next.observedAt) + ' น. · เวลาไทย'
    if (snapshot?.observedAt === next.observedAt && !stale) return
    const groups = new Map(activeCodes.map((code) => [code, []]))
    for (const row of next.results) {
      row.code = provinceAt(row)
      if (row.code) groups.get(row.code).push(row)
    }
    if (activeCodes.some((code) => !groups.get(code).length)) throw Error()
    for (const station of next.stations) station.code = provinceAt(station)
    snapshot = { ...next, groups, results: next.results.filter((r) => r.code) }
    stale = false
    updateAge()
    overview()
    const requested = snapshot.results.find((r) => r.id === deepLink)
    if (deepLink && !requested) $('status').textContent = 'ช่องนี้อยู่นอกพื้นที่ให้บริการ'
    deepLink = null
    const firstVisit =
      !snapshotBeforeLoad &&
      !requested &&
      province === '10' &&
      location.pathname === '/'
    openProvince(requested?.code ?? province, requested?.id ?? chosen)
    if (firstVisit && navigator.permissions) {
      const initial = chosen
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((permission) => {
          if (
            permission.state === 'granted' &&
            province === '10' &&
            chosen === initial &&
            location.pathname === '/'
          )
            $('locate').click()
        })
        .catch(() => {})
    }
  } catch {
    $('status').textContent =
      snapshot && !stale
        ? 'อัปเดตไม่ได้ · รอบล่าสุด ' + time(snapshot.observedAt)
        : 'ยังไม่มีรอบข้อมูล Air4Thai ที่พร้อมใช้'
    render()
  } finally {
    updateAge()
    $('reload').disabled = false
  }
}
overview()
openProvince(province)
load()
setInterval(updateAge, 30000)
setInterval(() => {
  if (!document.hidden) load()
}, 300000)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) load()
})
$('reload').onclick = () => load()
