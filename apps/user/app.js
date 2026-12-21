import { validateSnapshot } from '/snapshot.js'
import { annualScenario } from '/dose.js'
const $ = (id) => document.getElementById(id)
const form = $('inputs')
const place = $('place')
let results = []
function render() {
  const r = results[place.selectedIndex]
  const ready = r?.status === 'ok' && Number.isFinite(r.pm25)
  form.querySelector('button').disabled = !ready
  $('scenario').textContent = ''
  $('result').textContent = '—'
  $('summary').textContent = ready ? '' : 'ยังไม่มีข้อมูลสำหรับพื้นที่นี้'
  if (!ready || !form.checkValidity()) return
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
  $('result').textContent = value.toFixed(3)
  $('summary').textContent = r.name + ' · PM2.5 ' + r.pm25.toFixed(2) + ' µg/m³'
}
form.oninput = () => {
  $('scenario').textContent = ''
  $('result').textContent = '—'
  $('scenario').textContent = 'กดคำนวณเพื่ออัปเดตผล'
}
place.onchange = render
form.onsubmit = (e) => {
  e.preventDefault()
  render()
  if (matchMedia('(max-width:760px)').matches) {
    $('edit').setAttribute('aria-expanded', 'false')
    $('edit').focus()
    $('place').scrollIntoView({ block: 'center' })
  }
}
$('edit').onclick = () => {
  const expanded = $('edit').getAttribute('aria-expanded') === 'true'
  $('edit').setAttribute('aria-expanded', String(!expanded))
}
document.addEventListener('airify:account-cleared', () => {
  form.reset()
  place.selectedIndex = 0
  $('edit').setAttribute('aria-expanded', 'false')
  render()
})
let last
async function load() {
  if ($('reload').disabled) return
  $('reload').disabled = true
  try {
    const res = await fetch('/api/v1/snapshot', {
      credentials: 'omit',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw Error()
    const data = validateSnapshot(await res.json())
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
    $('status').textContent = last
      ? 'อัปเดตไม่ได้ · รอบล่าสุด ' + last
      : 'ยังโหลดข้อมูลไม่ได้'
  } finally {
    $('reload').disabled = false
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
$('reload').onclick = load
