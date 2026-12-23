// Local Cartesian metres, east/north. build() is the v1 simulation adapter.
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const cross = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)

export function inside([a, b, c], p) {
  const sides = [cross(a, b, p), cross(b, c, p), cross(c, a, p)]
  return sides.every((v) => v > 0) || sides.every((v) => v < 0)
}

export function idw(nodes, p) {
  let total = 0,
    weighted = 0
  for (const s of nodes) {
    const d = distance(s, p)
    if (d <= 1) return s.pm25
    const weight = 1 / (d * d)
    total += weight
    weighted += weight * s.pm25
  }
  return weighted / total
}

// A point or anchor on/outside the convex hull cannot be strictly inside ABC.
export function convexHull(points) {
  const sorted = [...points].sort((a,b) => a.x-b.x || a.y-b.y)
  function half(rows) {
    const hull = []
    for (const p of rows) {
      while (hull.length >= 2 && cross(hull.at(-2), hull.at(-1), p) <= 0) hull.pop()
      hull.push(p)
    }
    return hull.slice(0,-1)
  }
  return [...half(sorted), ...half(sorted.toReversed())]
}
export function strictlyInsideHull(hull, p) {
  return hull.length >= 3 && hull.every((a,i) => cross(a,hull[(i+1)%hull.length],p) > 0)
}
// Hold the nearest station out before choosing any vertices.
export function select(stations, point, hull) {
  const [anchor, ...pool] = [...stations].sort(
    (a, b) =>
      distance(a, point) - distance(b, point) || a.id.localeCompare(b.id),
  )
  if (hull && (!anchor || !strictlyInsideHull(hull, anchor))) return null
  for (let i = 0; i < pool.length - 2; i++) {
    for (let j = i + 1; j < pool.length - 1; j++) {
      for (let k = j + 1; k < pool.length; k++) {
        const nodes = [pool[i], pool[j], pool[k]]
        if (inside(nodes, point) && inside(nodes, anchor))
          return { nodes, anchor }
      }
    }
  }
  return null
}

// 1 km between adjacent centres. The UI clips edge cells to ABC.
function heat(nodes) {
  const cells = []
  for (let row = 0; row < 10; row++) {
    const y = row * 500 * Math.sqrt(3)
    for (let x = (row % 2) * 500; x <= 10000; x += 1000) {
      if (inside(nodes, { x, y }))
        cells.push({ x, y, pm25: idw(nodes, { x, y }) })
    }
  }
  return cells
}

function validate(points) {
  if (
    !Array.isArray(points) ||
    new Set(points.map((p) => p.id)).size !== points.length ||
    points.some(
      (p) =>
        !/^[a-zA-Z0-9_-]+$/.test(p.id) ||
        typeof p.id !== 'string' ||
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        p.x < 0 ||
        p.x > 10000 ||
        p.y < 0 ||
        p.y > 8000,
    )
  )
    throw Error('Invalid points')
}

export function estimate(stations, point, hull) {
  const selected = select(stations, point, hull)
  if (!selected) return { point, status: 'unavailable' }
  const { nodes, anchor } = selected
  const predicted = idw(nodes, anchor)
  return {
    point,
    status: 'ok',
    pm25: idw(nodes, point),
    nodes,
    anchor,
    distanceM: distance(anchor, point),
    predicted,
    error: Math.abs(predicted - anchor.pm25),
  }
}

export function build({ source, observedAt, stations, targets }) {
  validate(stations)
  validate(targets)
  if (
    source !== 'simulation' ||
    !Number.isFinite(Date.parse(observedAt)) ||
    !/T\d\d:00:00(Z|[+-]\d\d:\d\d)$/.test(observedAt) ||
    stations.some((s) => !Number.isFinite(s.pm25) || s.pm25 < 0) ||
    !targets.length ||
    targets.some((t) => typeof t.name !== 'string' || !t.name)
  )
    throw Error('Invalid hourly fixture')
  const results = targets.map((point) => {
    const r = estimate(stations, point)
    return r.status === 'ok' ? { ...r, cells: heat(r.nodes) } : r
  })
  return { source, observedAt, method: 'IDW-3', results }
}

export function publicView({ source, observedAt, method, results }) {
  return {
    source,
    observedAt,
    method,
    unit: 'µg/m³',
    results: results.map(({ point: { id, name }, status, pm25 }) => ({
      id,
      name,
      status,
      pm25: pm25 ?? null,
    })),
  }
}
