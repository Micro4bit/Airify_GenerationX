const $ = (id) => document.getElementById(id)
const place = $('place')
const toggle = $('toggle')
let results = [],
  heat = false
const primary = 'var(--primary)',
  ink = 'var(--ink)'
const xy = (p) => [p.x, 8000 - p.y]
function hex(cell, min, max) {
  const points = Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI * (i + 0.5)) / 3
    return [
      cell.x + 577.35 * Math.cos(angle),
      8000 - cell.y + 577.35 * Math.sin(angle),
    ]
  })
  const opacity = 0.07 + (0.32 * (cell.pm25 - min)) / (max - min || 1)
  return `<polygon points="${points.join(' ')}" fill="${primary}" opacity="${opacity}" stroke="white" stroke-width="30"><title>${cell.pm25.toFixed(1)} µg/m³</title></polygon>`
}
function marker(p, letter) {
  const [x, y] = xy(p)
  const shape =
    letter === 'D'
      ? '<path d="M0 -185 L185 0 0 185 -185 0Z"/>'
      : letter
        ? '<path d="M0 -205 L220 155 -220 155Z"/>'
        : '<circle r="142" fill="white" stroke="currentColor" stroke-width="65"/><circle r="55"/>'
  const offset = x > 5000 ? -310 : 310
  return `<g transform="translate(${x} ${y})" fill="${letter === 'D' ? ink : primary}">${shape}
    <text x="${offset}" y="${letter === 'D' ? -190 : p.y < 3000 ? 500 : 100}" text-anchor="${offset > 0 ? 'start' : 'end'}"
    font-size="410" stroke="white" stroke-width="64" paint-order="stroke">${letter}</text></g>`
}
function draw() {
  const r = results[place.selectedIndex]
  if (!r) return
  $('metrics').replaceChildren()
  $('plot').replaceChildren()
  toggle.disabled = r.status !== 'ok'
  if (toggle.disabled) {
    $('value').textContent = '—'
    $('detail').textContent = 'ไม่มีชุดสถานีที่ครอบคลุมจุดนี้และ Anchor'
    return
  }
  const { nodes, point, anchor, cells } = r
  const polygon = nodes.map(xy).join(' ')
  const box = nodes.map(xy)
  const x0 = Math.min(-320, ...box.map((p) => p[0] - 750)),
    y0 = Math.min(-480, ...box.map((p) => p[1] - 750))
  $('plot').setAttribute(
    'viewBox',
    [
      x0,
      y0,
      Math.max(10320, ...box.map((p) => p[0] + 750)) - x0,
      Math.max(8480, ...box.map((p) => p[1] + 750)) - y0,
    ].join(' '),
  )
  const values = (live ? cells : nodes).map((n) => n.pm25)
  const layer = heat
    ? cells
        .map((c) => hex(c, Math.min(...values), Math.max(...values)))
        .join(' ')
    : ''
  $('plot').innerHTML = `<defs>
    <pattern id="grid" width="1000" height="1000" patternUnits="userSpaceOnUse">
    <path d="M1000 0H0V1000" stroke="var(--line)" stroke-width="32" fill="none"/></pattern>
    <clipPath id="abc"><polygon points="${polygon}"/></clipPath></defs>
    <rect width="10000" height="8000" fill="url(#grid)"/>
    <g clip-path="url(#abc)">${layer}</g>
    <polygon points="${polygon}" fill="${primary}" fill-opacity=".035" stroke="${primary}" stroke-width="50"/>
    ${nodes.map((n, i) => marker(n, 'ABC'[i])).join('')}${marker(anchor, 'D')}${marker(point, '')}`
  $('value').textContent = r.pm25.toFixed(2)
  for (const [key, value] of [
    ['ระยะผู้ใช้ถึง D', Math.round(r.distanceM) + ' ม.'],
    ['ค่าที่วัดได้ ณ D', anchor.pm25],
    ['ค่าที่คำนวณ ณ D', r.predicted.toFixed(2)],
    ['ความคลาดเคลื่อนสัมบูรณ์', r.error.toFixed(2)],
  ]) {
    const row = document.createElement('div')
    const title = document.createElement('dt'),
      data = document.createElement('dd')
    title.textContent = key
    data.textContent = value
    row.append(title, data)
    $('metrics').append(row)
  }
  $('detail').textContent = [...nodes, anchor]
    .map((n, i) => 'ABCD'[i] + ' · ' + n.id)
    .join('   /   ')
}
toggle.onclick = () => {
  heat = !heat
  toggle.setAttribute('aria-pressed', String(heat))
  toggle.textContent = heat ? 'ซ่อนชั้นความเข้มข้น' : 'แสดงชั้นความเข้มข้น'
  draw()
}
place.onchange = draw
let closed = false,
  loading = false,
  live = false,
  timer
function clear() {
  results = []
  for (const key of ['place', 'plot', 'metrics', 'detail'])
    $(key).replaceChildren()
  $('value').textContent = '—'
  toggle.disabled = true
}
function end(message) {
  closed = true
  clearTimeout(timer)
  clear()
  $('status').textContent = message
  $('switch').hidden = true
  $('exit').hidden = false
  $('exit').textContent = 'กลับไปเข้าสู่ระบบ'
}
$('exit').onclick = async () => {
  end('ปิดข้อมูลแล้ว')
  try {
    const res = await fetch('/api/v1/core/logout', {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw Error()
    location.replace('/')
  } catch {
    $('status').textContent = 'ยังออกจากระบบไม่สำเร็จ ลองอีกครั้ง'
  }
}
$('switch').onclick = () => {
  if (loading || closed) return
  live = !live
  clear()
  $('label').textContent = live ? 'Air4Thai · ค่าประมาณ' : 'ข้อมูลจำลอง'
  $('switch').textContent = live ? 'กลับไปข้อมูลจำลอง' : 'ดูข้อมูล Air4Thai'
  load()
}
async function load() {
  if (closed || loading) return
  clearTimeout(timer)
  loading = true
  try {
    const res = await fetch(
      live ? '/api/v2/areas?source=air4thai' : '/api/v1/snapshot',
      { cache: 'no-store', signal: AbortSignal.timeout(5000) },
    )
    if (closed) return
    if ([401, 403].includes(res.status))
      return end(res.status === 401 ? 'เซสชันหมดอายุ' : 'ไม่มีสิทธิ์เข้าถึง CoreEngine')
    if (!res.ok) throw Error()
    const data = await res.json()
    if (closed) return
    const id = place.value
    results = data.results
    if (live) {
      const cells = results
        .filter((r) => r.status === 'ok')
        .map((r) => ({ ...r.point, pm25: r.pm25 }))
      for (const row of results) row.cells = cells
    }
    place.replaceChildren(
      ...results.map((r) => new Option(r.point.name, r.point.id)),
    )
    place.selectedIndex = id
      ? results.findIndex((r) => r.point.id === id)
      : results.findIndex((r) => r.status === 'ok')
    $('status').textContent =
      'รอบข้อมูล ' +
      data.observedAt +
      ' · IDW / 3 สถานี' +
      (live && Date.now() - Date.parse(data.observedAt) > 7200000
        ? ' · ข้อมูลเก่า'
        : '')
    if (place.selectedIndex < 0) {
      $('plot').replaceChildren()
      $('metrics').replaceChildren()
      $('detail').textContent = 'เลือกจุดประเมินอีกครั้ง'
      $('value').textContent = '—'
      toggle.disabled = true
    } else draw()
  } catch {
    if (!closed)
      $('status').textContent = results.length
        ? 'อัปเดตไม่ได้ · ข้อมูลเดิมอาจล้าสมัย'
        : 'ยังไม่มีข้อมูลรอบที่พร้อมใช้งาน'
  } finally {
    loading = false
    if (!closed) timer = setTimeout(load, 60000)
  }
}
window.addEventListener('pagehide', () => end('ปิดข้อมูลแล้ว'))
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
fetch('/api/v1/core/mode')
  .then((r) => r.json())
  .then((v) => {
    if (!closed) $('exit').hidden = !v.protected
  })
  .catch(() => {})
fetch('/api/v2/status')
  .then((r) => r.json())
  .then((v) => {
    if (!closed) $('switch').hidden = !v.enabled
  })
  .catch(() => {})
load()
