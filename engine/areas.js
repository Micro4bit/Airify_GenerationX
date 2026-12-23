import { provinceAt } from '../apps/shared/metro.js'
import geographic from 'geographiclib-geodesic'
import { estimate, convexHull, strictlyInsideHull } from './core.js'
import { REGION, cellPoint } from '../apps/shared/areas.js'
const earth = geographic.Geodesic.WGS84
// Fixed WGS84 azimuthal equidistant plane; preserve the original local origin and IDs.
const center = { lat: 13.7563, lon: 100.5018 }
export function project({ lat, lon }) {
  const { s12, azi1 } = earth.Inverse(center.lat, center.lon, lat, lon)
  const angle = (azi1 * Math.PI) / 180
  return { x: 5000 + s12 * Math.sin(angle), y: 4000 + s12 * Math.cos(angle) }
}
export function unproject({ x, y }) {
  const { lat2, lon2 } = earth.Direct(
    center.lat,
    center.lon,
    (Math.atan2(x - 5000, y - 4000) * 180) / Math.PI,
    Math.hypot(x - 5000, y - 4000),
  )
  return { lat: lat2, lon: lon2 }
}
export function grid(source) {
  const points = []
  if (source === 'air4thai') {
    for (let row = REGION.minRow; row <= REGION.maxRow; row++) {
      for (let col = REGION.minCol; col <= REGION.maxCol; col++) {
        const point = cellPoint(row, col)
        points.push({ ...point, ...unproject(point) })
      }
    }
    return points
  }
  for (let row = 0; row < 10; row++) {
    const y = row * 500 * Math.sqrt(3)
    for (let x = (row % 2) * 500; x <= 10000; x += 1000) {
      const label = String.fromCharCode(65 + row) + (Math.floor(x / 1000) + 1)
      const point = {
        id: (source === 'air4thai' ? 'bkk' : 'demo') + '-' + label,
        name: 'ช่อง ' + label,
        x,
        y,
      }
      points.push(point)
    }
  }
  return points
}
export function calculateAreas(input) {
  const { source, stations, observedAt } = input
  if (!['simulation', 'air4thai'].includes(source))
    throw Error('Unknown data source')
  const targets =
    source === 'simulation' ? [...input.targets, ...grid(source)] : grid(source)
  const hull = source === 'air4thai' ? convexHull(stations) : null
  const results = targets.map((point) =>
    hull && (!provinceAt(point) || !strictlyInsideHull(hull, point))
      ? { point, status: 'unavailable' }
      : estimate(stations, point, hull),
  )
  if (!results.some((r) => r.status === 'ok')) throw Error('No covered cells')
  return { source, observedAt, method: 'IDW-3', results, ...(source === 'air4thai' ? { stations } : {}) }
}
export function areaView({ source, observedAt, method, results, stations }) {
  return {
    source,
    observedAt,
    method,
    unit: 'µg/m³',
    ...(source === 'air4thai' ? { stations: stations.filter(s => provinceAt(unproject(s))).map(s => ({
      id: s.id, name: s.name || s.id, ...unproject(s), pm25: s.pm25,
    })) } : {}),
    results: results.map(({ point, status, pm25 }) => {
      const { id, name, x, y, lat, lon } = point
      return {
        id,
        name,
        x,
        y,
        ...(source === 'air4thai' ? { lat, lon } : {}),
        status,
        pm25: pm25 ?? null,
      }
    }),
  }
}
