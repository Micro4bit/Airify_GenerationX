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
  const values = nodes.map((n) => n.pm25)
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
async function load() {
  try {
    const res = await fetch('/api/v1/snapshot', {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw Error()
    const data = await res.json()
    results = data.results
    const id = place.value
    place.replaceChildren(
      ...results.map(
        (r) => new Option(r.point.name, r.point.id, false, r.point.id === id),
      ),
    )
    $('status').textContent =
      'รอบข้อมูล ' + data.observedAt + '  ·  IDW  /  3 สถานี'
    draw()
  } catch {
    $('status').textContent = 'อัปเดตไม่ได้ · ข้อมูลเดิมอาจล้าสมัย'
  }
}
load()
setInterval(load, 60000)
