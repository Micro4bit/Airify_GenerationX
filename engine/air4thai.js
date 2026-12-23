import { getStationData } from './air4thai-https.js'
import { project, calculateAreas } from './areas.js'
import { REGION, inRegion } from '../apps/shared/areas.js'
const url = 'https://air4thai.pcd.go.th/services/getNewAQI_JSON.php'
const number = (value) =>
  typeof value === 'number'
    ? value
    : typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim())
      ? Number(value)
      : NaN

function parseStation(row, now) {
  const reading = row?.LastUpdate ?? row?.AQILast
  const id = String(row?.stationID ?? '').trim()
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) throw Error('id')
  const lat = number(row.lat),
    lon = number(row.long)
  if (!(lat >= 5 && lat <= 21 && lon >= 97 && lon <= 106))
    throw Error('coordinate')
  const { x, y } = project({ lat, lon })
  if (!inRegion(x, y, REGION.stationBuffer)) throw Error('outside_pilot')
  const pm25 = number(reading?.PM25?.value)
  if (!Number.isFinite(pm25) || pm25 < 0) throw Error('pm25')
  const unit = reading.PM25.unit
  if (
    unit != null &&
    !['ug/m3', 'μg/m3', 'µg/m3'].includes(
      String(unit).normalize('NFKC').replace(/\s/g, ''),
    )
  )
    throw Error('unit')
  if (
    !/^\d{4}-\d\d-\d\d$/.test(reading.date) ||
    !/^([01]\d|2[0-3]):00(:00)?$/.test(reading.time)
  )
    throw Error('time')
  const timestamp = Date.parse(
    reading.date + 'T' + reading.time.slice(0, 5) + ':00+07:00',
  )
  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp + 7 * 3600000).toISOString().slice(0, 10) !==
      reading.date
  )
    throw Error('time')
  if (timestamp > now || now - timestamp > 2 * 3600000)
    throw Error('stale_or_future')
  const name = String(row.nameTH || row.nameEN || id).trim().slice(0,160) || id
  return { id, name, lat, lon, x, y, pm25, timestamp }
}
export function normalize(raw, now = Date.now()) {
  if (!Array.isArray(raw?.stations) || raw.stations.length > 5000)
    throw Error('Unsupported Air4Thai response')
  const groups = new Map(),
    rejected = {}
  const reject = (reason) => (rejected[reason] = (rejected[reason] || 0) + 1)
  for (const row of raw.stations) {
    try {
      const s = parseStation(row, now)
      if (!groups.has(s.timestamp)) groups.set(s.timestamp, new Map())
      const set = groups.get(s.timestamp)
      if (set.has(s.id)) {
        reject('duplicate')
        set.set(s.id, null)
      } else set.set(s.id, s)
    } catch (e) {
      reject(e.message)
    }
  }
  const batches = [...groups.keys()]
    .sort((a, b) => b - a)
    .map((time) => {
      const stations = [...groups.get(time).values()].filter(Boolean)
      return {
        source: 'air4thai',
        observedAt: new Date(time).toISOString(),
        stations,
      }
    })
  return { batches, rejected }
}
export async function fetchAreas({
  fetchImpl = getStationData,
  now = Date.now(),
  last = 0,
} = {}) {
  const response = await fetchImpl(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
  })
  if (!response.ok) throw Error('Air4Thai HTTP ' + response.status)
  const { batches, rejected } = normalize(await response.json(), now)
  for (const batch of batches) {
    if (Date.parse(batch.observedAt) <= last) return null
    if (batch.stations.length < 4) continue
    // Bound the worst case for the triangle search on a small web instance.
    if (batch.stations.length > 120)
      throw Error('Unexpected number of pilot stations')
    try {
      return {
        snapshot: calculateAreas(batch),
        accepted: batch.stations.length,
        rejected,
      }
    } catch (e) {
      if (e.message !== 'No covered cells') throw e
    }
  }
  throw Error('No valid covered hourly batch ' + JSON.stringify(rejected))
}
