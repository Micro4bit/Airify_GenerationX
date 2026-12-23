import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { fetchAreas } from '../engine/air4thai.js'
import { areaView, calculateAreas } from '../engine/areas.js'
import { validateAreas } from '../apps/shared/areas.js'

export function acceptsGzip(header = '') {
  return header.split(',').some(entry => {
    const [coding,...params]=entry.trim().toLowerCase().split(';')
    return coding.trim()==='gzip' && !params.some(p=>/^\s*q\s*=\s*0(?:\.0*)?\s*$/.test(p))
  })
}
function compressed(encoded, live) {
  if (!live) return encoded
  const gzip = gzipSync(encoded.body)
  return {...encoded, gzip, gzipEtag:'"'+createHash('sha256').update(gzip).digest('hex')+'"'}
}
export function areaCache(encode) {
  let simulation,
    live,
    enabled = false,
    timer,
    running = false
  const prepare = (snapshot) => ({
    time: Date.parse(snapshot.observedAt),
    ids: new Set(snapshot.results.map((r) => r.point.id)),
    user: compressed(encode(validateAreas(areaView(snapshot))), snapshot.source==='air4thai'),
    core: compressed(encode(snapshot), snapshot.source==='air4thai'),
  })
  function seed(input) {
    simulation = prepare(calculateAreas(input))
  }
  async function update(load = fetchAreas) {
    if (running) return
    running = true
    try {
      const result = await load({ last: live?.time || 0 })
      if (
        result &&
        (!live || Date.parse(result.snapshot.observedAt) > live.time)
      ) {
        live = prepare(result.snapshot)
        console.log(
          'Air4Thai ready',
          result.snapshot.observedAt,
          'stations',
          result.accepted,
        )
      }
    } catch (error) {
      console.warn(
        'Air4Thai not updated',
        error.cause?.code || error.name,
        error instanceof SyntaxError
          ? 'Invalid response'
          : error.message.slice(0, 140),
      )
    } finally {
      running = false
    }
  }
  function start() {
    if (enabled) return
    enabled = true
    async function tick() {
      await update()
      // Check at :05, :20, :40 or on the next hour, with no per-viewer fetch.
      const now = Date.now(),
        hour = 3600000,
        current = now % hour
      const next = [5, 20, 40, 65]
        .map((m) => m * 60000)
        .find(
          (m) => m > current && (!live || live.time < now - current || m > 60),
        )
      timer = setTimeout(tick, next - current)
      timer.unref()
    }
    void tick()
  }
  return {
    seed,
    start,
    update,
    stop: () => clearTimeout(timer),
    hasArea: (source, id) =>
      (source === 'air4thai'
        ? live
        : source === 'simulation'
          ? simulation
          : null
      )?.ids.has(id) ?? false,
    get: (source, app) =>
      (source === 'air4thai'
        ? live
        : source === 'simulation'
          ? simulation
          : null)?.[app],
    state: () => ({
      enabled,
      observedAt: live ? new Date(live.time).toISOString() : null,
    }),
  }
}
