import { validateSnapshot } from './snapshot.js'
export function validateAreas(input) {
  if (
    !['simulation', 'air4thai'].includes(input?.source) ||
    !Array.isArray(input.results)
  )
    throw Error('Unknown source')
  const rows = input.results.map(({ x, y, lat, lon, ...publicRow }) => {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      x > 10000 ||
      y < 0 ||
      y > 8000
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
    return publicRow
  })
  validateSnapshot({ ...input, source: 'simulation', results: rows })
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
