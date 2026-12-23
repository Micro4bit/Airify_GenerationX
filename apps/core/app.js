import { provinceAt } from '/metro.js'
import { basemap, mapXY, hexPoints, REGION_BOUNDS, regionalLayer, stationLayer, selectionMarker } from '/basemap.js'
const $ = (id) => document.getElementById(id)
const viewer = location.pathname === '/engine/'
let expiry,
  loadId = 0,
  expiresAt = 0
const timeLabel = (stamp) =>
  new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(stamp))
const place = $('place')
const toggle = $('toggle')
let results = [],
  heat = true, stations = [], coverage = null
$('plot').addEventListener('click',event=>{
  if(!live || !coverage) return
  const row=coverage.pick($('plot'),event)
  if(row){place.value=row.id;draw()}
})
const primary = 'var(--primary)',
  ink = 'var(--ink)'
const base = basemap($('plot'), $('map-tools'))
const xy = (p) => mapXY(p, live && Boolean(globalThis.geodesic))
function hex(cell, min, max) {
  const points = hexPoints(cell, live && Boolean(globalThis.geodesic))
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
  $('stations').replaceChildren()
  if (viewer)
    $('to-user').href = r
      ? (location.hostname === 'airify-generationx.onrender.com' ? 'https://airify.micro4bit.com' : '') + '/?source=' +
        (live ? 'air4thai' : 'simulation') +
        '#area=' +
        encodeURIComponent(r.point.id)
      : '/'
  if (!r && !coverage) return
  $('metrics').replaceChildren()
  $('plot').replaceChildren()
  const regional = live && coverage
  $('map-region').textContent=regional?'กรุงเทพฯ และปริมณฑล':'10 × 8 กม.'
  $('other-stations').hidden=!regional
  $('station-reading').hidden=!regional
  toggle.disabled = !regional && r?.status !== 'ok'
  if (regional) {
    const plot=$('plot')
    if(heat) plot.append(coverage.group)
    const roles=new Map()
    if(r) plot.append(selectionMarker(r.point))
    if(r?.status==='ok') {
      const triangle=document.createElementNS('http://www.w3.org/2000/svg','polygon')
      triangle.setAttribute('points',r.nodes.map(xy).join(' '))
      triangle.setAttribute('fill','none')
      triangle.setAttribute('stroke',primary)
      triangle.setAttribute('stroke-width','2')
      triangle.setAttribute('vector-effect','non-scaling-stroke')
      plot.append(triangle)
      r.nodes.forEach((node,i)=>roles.set(node.id,'ABC'[i]))
      roles.set(r.anchor.id,'D')
    }
    const visible = new Map(stations.map(s=>[s.id,s]))
    if(r?.status==='ok') for(const node of [...r.nodes,r.anchor]) visible.set(node.id,node)
    plot.append(stationLayer([...visible.values()],desc=>{$('station-reading').textContent=desc},roles))
    base.set(Boolean(globalThis.geodesic),REGION_BOUNDS)
  }
  if (r?.status !== 'ok') {
    if(!regional) base.set(live && Boolean(globalThis.geodesic),[-620,-620,11240,9240])
    $('value').textContent = '—'
    $('detail').textContent = 'ไม่มีชุดสถานีที่ครอบคลุมจุดนี้และ Anchor'
    return
  }
  const { nodes, point, anchor, cells } = r
  for (const [i, node] of [...nodes, anchor].entries()) {
    const tile = document.createElement('article')
    const number = document.createElement('strong')
    number.textContent = node.pm25.toFixed(2)
    tile.append(
      (i === 3 ? 'Anchor D' : 'สถานี ' + 'ABC'[i]) + ' · ' + node.id,
      number,
      'µg/m³ · ' + (i === 3 ? 'ใช้ตรวจสอบ' : 'ใช้คำนวณ'),
    )
    $('stations').append(tile)
  }
  if (!regional) {
  const polygon = nodes.map(xy).join(' ')
  const box = nodes.map(xy)
  const x0 = Math.min(-320, ...box.map((p) => p[0] - 750)),
    y0 = Math.min(-480, ...box.map((p) => p[1] - 750))
  const bounds = [x0,y0,
      Math.max(10320, ...box.map((p) => p[0] + 750)) - x0,
      Math.max(8480, ...box.map((p) => p[1] + 750)) - y0]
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
  base.set(live && Boolean(globalThis.geodesic),bounds)
  }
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
toggle.setAttribute('aria-pressed', 'true')
toggle.textContent = 'ซ่อนชั้นความเข้มข้น'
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
  coverage=null
  stations=[]
  $('other-stations').hidden=true
  $('station-reading').hidden=true
  $('station-reading').textContent=''
  $('map-region').textContent=viewer?'กรุงเทพฯ และปริมณฑล':'10 × 8 กม.'
  $('overview').replaceChildren()
  base.set(false,[-320,-480,10640,8960])
  if (viewer) $('to-user').href = '/'
  for (const key of ['place', 'plot', 'metrics', 'detail', 'stations'])
    $(key).replaceChildren()
  $('value').textContent = '—'
  toggle.disabled = true
}
function end(message) {
  loadId++
  clearTimeout(expiry)
  $('refresh').hidden = true
  $('unlock').hidden = true
  closed = true
  clearTimeout(timer)
  clear()
  $('status').textContent = message
  $('switch').hidden = true
  $('exit').hidden = false
  $('exit').textContent = 'กลับไปเข้าสู่ระบบ'
}
$('exit').onclick = async () => {
  if (viewer) {
    expire('ปิดข้อมูลแล้ว')
    try {
      const res = await post('logout', {})
      if (!res.ok) throw Error()
      $('notice').textContent = 'ออกจากระบบแล้ว'
    } catch {
      $('notice').textContent =
        'ล้างข้อมูลบนหน้าจอแล้ว แต่ยังยืนยันการออกจากระบบไม่ได้ โปรดลองอีกครั้ง'
      $('exit').hidden = false
    }
    return
  }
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
  if (loading || closed || (viewer && Date.now() >= expiresAt)) return
  live = viewer || !live
  clear()
  $('label').textContent = live ? 'Air4Thai · ค่าประมาณ' : 'ข้อมูลจำลอง'
  if (!viewer) $('switch').textContent = live ? 'กลับไปข้อมูลจำลอง' : 'ดูข้อมูล Air4Thai'
  load()
}
function showSession(until) {
  expiresAt = until
  clearTimeout(expiry)
  const active = until > Date.now()
  $('unlock').hidden = active
  $('exit').hidden = !active
  $('switch').hidden = viewer || !active
  $('refresh').hidden = !active
  if (active)
    expiry = setTimeout(
      () => expire('เซสชันสิ้นสุดแล้ว'),
      Math.max(1, until - Date.now()),
    )
}
function expire(reason) {
  loadId++
  loading = false
  clearTimeout(timer)
  clear()
  showSession(0)
  live = false
  $('label').textContent = 'Air4Thai · รอเข้าสู่ระบบ'
  $('notice').textContent = reason
  $('status').textContent = 'เปิดข้อมูลจริงด้วยสิทธิ์เจ้าของ'
}
async function post(action, data) {
  return fetch('/engine/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  })
}
async function load() {
  if (closed || loading) return
  clearTimeout(timer)
  loading = true
  const request = ++loadId
  try {
    const res = await fetch(
      viewer
        ? '/engine/live'
        : live
          ? '/api/v2/areas?source=air4thai'
          : '/api/v1/snapshot',
      { cache: 'no-store', signal: AbortSignal.timeout(5000) },
    )
    if (closed || request !== loadId) return
    if (viewer && live && [401, 403].includes(res.status))
      return expire('กรุณาเปิดข้อมูลจริงอีกครั้ง')
    if ([401, 403].includes(res.status))
      return end(res.status === 401 ? 'เซสชันหมดอายุ' : 'ไม่มีสิทธิ์เข้าถึง CoreEngine')
    if (!res.ok) throw Error()
    const data = await res.json()
    if (closed || request !== loadId) return
    const id = place.value
    results = live ? data.results.filter(r=>provinceAt(r.point)) : data.results
    coverage=null
    stations=[]
    const valid = results.filter(r=>r.status==='ok')
    const values = valid.map(r=>r.pm25)
    const errors = valid.map(r=>r.error).filter(Number.isFinite)
    $('overview').replaceChildren()
    for(const [label,value] of [
      ['พื้นที่มีผลคำนวณ', valid.length+' / '+results.length],
      ['ช่วง PM2.5 (µg/m³)',values.length ? Math.min(...values).toFixed(1)+' – '+Math.max(...values).toFixed(1) : '—'],
      ['ค่าเฉลี่ย |ค่าที่ D วัด − ประมาณ|', errors.length ? (errors.reduce((a,b)=>a+b,0)/errors.length).toFixed(2)+' µg/m³' : '—'],
      ['แหล่งข้อมูล',live ? 'Air4Thai' : 'ชุดทดสอบจำลอง']
    ]) {
      const card=document.createElement('article'), name=document.createElement('span'), number=document.createElement('strong')
      name.textContent=label;number.textContent=value;card.append(name,number);$('overview').append(card)
    }
    if (live && Array.isArray(data.stations) && globalThis.geodesic) {
      stations=data.stations.filter(s=>s.lat==null || provinceAt(s))
      coverage=regionalLayer(results.map(r=>({...r.point,status:r.status,pm25:r.pm25})))
      $('station-reading').textContent=stations.length+' สถานี Air4Thai · กดสามเหลี่ยมเพื่อดูค่าที่วัดได้'
    } else if (live && Array.isArray(data.stations)) {
      throw Error('Map projection missing')
    } else if (live) {
      // Legacy snapshot during the rollout.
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
      : live &&
          results.some((r) => r.point.id === 'bkk-E6' && r.status === 'ok')
        ? results.findIndex((r) => r.point.id === 'bkk-E6')
        : results.findIndex((r) => r.status === 'ok')
    $('status').textContent =
      'รอบข้อมูล ' +
      timeLabel(data.observedAt) +
      ' น. เวลาไทย' +
      ' · IDW / 3 สถานี' +
      (live && Date.now() - Date.parse(data.observedAt) > 7200000
        ? ' · ข้อมูลเก่า'
        : '')
    if (place.selectedIndex < 0 && !coverage) {
      $('stations').replaceChildren()
      if (viewer) $('to-user').href = '/'
      $('plot').replaceChildren()
      base.set(false,[-320,-480,10640,8960])
      $('metrics').replaceChildren()
      $('detail').textContent = 'เลือกจุดประเมินอีกครั้ง'
      $('value').textContent = '—'
      toggle.disabled = true
    } else draw()
  } catch {
    if (request !== loadId) return
    if (viewer && live) clear()
    if (!closed)
      $('status').textContent = results.length
        ? 'อัปเดตไม่ได้ · ข้อมูลเดิมอาจล้าสมัย'
        : 'ยังไม่มีข้อมูลรอบที่พร้อมใช้งาน'
  } finally {
    if (request === loadId) {
      loading = false
      if (!closed && (!viewer || live)) timer = setTimeout(load, 60000)
    }
  }
}
window.addEventListener('pagehide', () => end('ปิดข้อมูลแล้ว'))
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
if (viewer) {
  $('to-user').hidden = false
  $('unlock').onclick = () => {
    $('gate-error').textContent = ''
    $('gate').showModal()
    $('view-key').focus()
  }
  const gate = $('gate')
  gate.onclose = () => {
    $('view-key').value = ''
  }
  $('cancel').onclick = () => gate.close()
  $('refresh').onclick = () => load()
  $('gate-form').onsubmit = async (e) => {
    e.preventDefault()
    if ($('enter').disabled) return
    $('enter').disabled = true
    $('gate-error').textContent = ''
    try {
      const req = post('unlock', { key: $('view-key').value.trim() })
      $('view-key').value = ''
      const res = await req
      if (!res.ok) {
        $('gate-error').textContent =
          res.status === 429 ? 'กรุณารอ 1 นาทีแล้วลองใหม่' : 'ตรวจสอบกุญแจอีกครั้ง'
        return
      }
      const { expiresAt } = await res.json()
      if (closed) return
      gate.close()
      $('notice').textContent = ''
      showSession(expiresAt)
      loadId++
      loading = false
      if (!live) $('switch').click()
    } catch {
      $('gate-error').textContent = 'เชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง'
    } finally {
      $('enter').disabled = false
    }
  }
  ;(async () => {
    try {
      const res = await fetch('/engine/access', {
        cache: 'no-store',
        signal: AbortSignal.timeout(7000),
      })
      if (!res.ok) throw Error()
      const access = await res.json()
      if (closed) return
      if (access.enabled) {
        showSession(access.expiresAt)
        if (access.expiresAt > Date.now()) return $('switch').click()
      } else {
        $('status').textContent='ยังไม่ได้เปิดสิทธิ์ดูข้อมูล CoreEngine'
        return
      }
    } catch {
      $('notice').textContent = 'ตรวจเซสชันไม่ได้ กรุณาโหลดหน้าใหม่หากต้องการดูข้อมูลจริง'
    }
    $('status').textContent = 'เปิดข้อมูล Air4Thai ด้วยสิทธิ์เจ้าของ'
  })()
} else {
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
}
