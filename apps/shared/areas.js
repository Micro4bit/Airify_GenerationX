import { validateSnapshot } from './snapshot.js'
// 1 km centre spacing on the unchanged WGS84 local plane.
export const REGION = Object.freeze({
  minRow: -64, maxRow: 75, minCol: -78, maxCol: 66,
  stepY: 500 * Math.sqrt(3), stationBuffer: 25000,
})
export const REGION_COUNT = (REGION.maxRow - REGION.minRow + 1) * (REGION.maxCol - REGION.minCol + 1)
export const regionParity = (row) => ((row % 2) + 2) % 2
export function cellPoint(row, col) {
  const x = col * 1000 + regionParity(row) * 500
  const y = row * REGION.stepY
  const legacy = row >= 0 && row < 10 && x >= 0 && x <= 10000
  const label = legacy ? String.fromCharCode(65 + row) + (col + 1) : 'r' + row + '-c' + col
  return { id: 'bkk-' + label, name: 'ช่อง ' + label, x, y }
}
const validCoordinate = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) &&
  lat >= 5 && lat <= 21 && lon >= 97 && lon <= 106
export function inRegion(x, y, margin = 0) {
  return Number.isFinite(x) && Number.isFinite(y) &&
    x >= REGION.minCol * 1000 - margin && x <= REGION.maxCol * 1000 + 500 + margin &&
    y >= REGION.minRow * REGION.stepY - margin && y <= REGION.maxRow * REGION.stepY + margin
}
export function validateAreas(input) {
  if (
    !['simulation', 'air4thai'].includes(input?.source) ||
    !Array.isArray(input.results)
  )
    throw Error('Unknown source')
  const live = input.source === 'air4thai'
  // Old snapshots remain readable during the rolling HostAtom / Render deployment.
  const regional = live && Object.hasOwn(input, 'stations')
  if (!live && Object.hasOwn(input, 'stations')) throw Error('Unexpected stations')
  if (regional) {
    if (input.results.length !== REGION_COUNT || !Array.isArray(input.stations) ||
        input.stations.length < 4 || input.stations.length > 120) throw Error('Incomplete regional snapshot')
    const ids = new Set()
    for (const s of input.stations) {
      if (Object.keys(s).sort().join(',') !== 'id,lat,lon,name,pm25' ||
          typeof s.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(s.id) || ids.has(s.id) ||
          typeof s.name !== 'string' || !s.name || s.name.length > 160 ||
          !validCoordinate(s.lat, s.lon) || s.lat < 12.9 || s.lat > 14.6 || s.lon < 99.4 || s.lon > 101.4 || !Number.isFinite(s.pm25) || s.pm25 < 0)
        throw Error('Invalid public station')
      ids.add(s.id)
    }
  }
  const rows = input.results.map(({ x, y, lat, lon, ...publicRow }) => {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !(regional ? inRegion(x, y) : x >= 0 && x <= 10000 && y >= 0 && y <= 8000)
    )
      throw Error('Invalid area')
    if (
      input.source === 'air4thai' &&
      !(
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        lat >= 5 &&
        lat <= 21 &&
        lon >= 97 &&
        lon <= 106
      )
    )
      throw Error('Missing coordinates')
    if (regional) {
      const row = Math.round(y / REGION.stepY)
      const col = Math.round((x - regionParity(row) * 500) / 1000)
      const expected = cellPoint(row, col)
      if (row < REGION.minRow || row > REGION.maxRow || col < REGION.minCol || col > REGION.maxCol ||
          lat < 13.1 || lat > 14.4 || lon < 99.6 || lon > 101.2 ||
          expected.id !== publicRow.id || Math.abs(x - expected.x) > 0.001 ||
          Math.abs(y - expected.y) > 0.001) throw Error('Invalid regional grid')
    }
    return publicRow
  })
  const { stations, ...envelope } = input
  validateSnapshot({ ...envelope, source: 'simulation', results: rows })
  return input
}
// Reordering must never select an unrelated area.
export function selectedIndex(rows, id) {
  if (id == null) return rows.findIndex((r) => r.status === 'ok')
  return rows.findIndex((r) => r.id === id)
}
export function nearest(rows, lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  let best = null,
    distance = Infinity
  for (const row of rows) {
    const d =
      111320 *
      Math.hypot(
        row.lat - lat,
        (row.lon - lon) * Math.cos((lat * Math.PI) / 180),
      )
    if (d < distance) {
      best = row
      distance = d
    }
  }
  return distance <= 580 ? best : null
}
