import { add } from '/dose.js'
const $ = (id) => document.getElementById(id)
const form = document.querySelector('form')
const place = $('place')
let results = []
function render() {
  const r = results[place.selectedIndex]
  const ready = r?.status === 'ok' && Number.isFinite(r.pm25)
  form.querySelector('button').disabled = !ready
  $('result').textContent = '—'
  $('summary').textContent = ready ? '' : 'ยังไม่มีข้อมูลสำหรับพื้นที่นี้'
  if (!ready || !form.checkValidity()) return
  const value = add(
    r.pm25,
    $('rate').valueAsNumber,
    $('hours').valueAsNumber,
    365,
    1,
    365,
    $('kg').valueAsNumber,
  )
  $('result').textContent = value.toFixed(3)
  $('summary').textContent = r.name + ' · PM2.5 ' + r.pm25.toFixed(2) + ' µg/m³'
}
form.oninput = () => {
  $('result').textContent = '—'
  $('summary').textContent = ''
}
place.onchange = render
form.onsubmit = (e) => {
  e.preventDefault()
  render()
}
let last
async function load() {
  try {
    const res = await fetch('/api/v1/snapshot', {
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw Error()
    const data = await res.json()
    $('status').textContent = 'รอบข้อมูล ' + data.observedAt
    if (last === data.observedAt) return
    last = data.observedAt
    results = data.results
    const id = place.value
    place.replaceChildren(
      ...results.map((r) => new Option(r.name, r.id, false, r.id === id)),
    )
    render()
  } catch {
    $('status').textContent = 'อัปเดตไม่ได้ · ข้อมูลเดิมอาจล้าสมัย'
  }
}
load()
setInterval(load, 60000)
