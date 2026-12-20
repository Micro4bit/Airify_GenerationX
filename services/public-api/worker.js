// Fetch handler for a dedicated public R2 binding. No CoreEngine import or calculation.
import { validateSnapshot } from '../../apps/shared/snapshot.js'

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/v1/snapshot')
      return new Response(null, { status: 404 })
    if (request.method !== 'GET')
      return new Response(null, { status: 405, headers: { Allow: 'GET' } })
    try {
      const object = await env.PUBLIC_SNAPSHOTS.get('simulation/latest.json')
      if (!object) throw Error('No publication')
      const data = validateSnapshot(await object.json())
      const headers = {
        'Cache-Control': 'public, max-age=30, stale-if-error=300',
        ETag: object.httpEtag,
      }
      if (request.headers.get('if-none-match') === object.httpEtag)
        return new Response(null, { status: 304, headers })
      return Response.json(data, { headers })
    } catch {
      return new Response(null, {
        status: 503,
        headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' },
      })
    }
  },
}
