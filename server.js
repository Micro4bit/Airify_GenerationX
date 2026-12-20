import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { readFileSync, watchFile, existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { validateSnapshot } from './apps/shared/snapshot.js'
import { publicView } from './engine/core.js'
import { publish } from './engine/publish.js'

export function endpoint(app, getSnapshot) {
  const assets = new Map([
    ['/', ['text/html', readFileSync('apps/' + app + '/index.html')]],
    ['/app.js', ['text/javascript', readFileSync('apps/' + app + '/app.js')]],
    ['/style.css', ['text/css', readFileSync('apps/shared/style.css')]],
    [
      '/snapshot.js',
      ['text/javascript', readFileSync('apps/shared/snapshot.js')],
    ],
    ['/dose.js', ['text/javascript', readFileSync('apps/shared/dose.js')]],
  ])
  return createServer((req, res) => {
    if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end()
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (req.url === '/api/v1/snapshot') {
      const current = getSnapshot()
      if (!current)
        return res
          .writeHead(503, { 'Retry-After': '10', 'Cache-Control': 'no-store' })
          .end()
      const { body, etag } = current[app]
      res.setHeader('ETag', etag)
      res.setHeader(
        'Cache-Control',
        app === 'user' ? 'public, max-age=30, stale-if-error=300' : 'no-cache',
      )
      if (req.headers['if-none-match'] === etag) return res.writeHead(304).end()
      return res
        .writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        .end(body)
    }
    if (!assets.has(req.url)) return res.writeHead(404).end()
    const [mime, body] = assets.get(req.url)
    res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' }).end(body)
  })
}

function encode(value) {
  const body = Buffer.from(JSON.stringify(value))
  return {
    body,
    etag: '"' + createHash('sha256').update(body).digest('hex') + '"',
  }
}

export function prepare(snapshot) {
  return {
    user: encode(validateSnapshot(publicView(snapshot))),
    core: encode(snapshot),
  }
}

if (pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = 'data/snapshot.json'
  if (!existsSync(file))
    publish(JSON.parse(readFileSync('fixtures/hour.json', 'utf8')))
  let current
  function refresh() {
    try {
      const snapshot = JSON.parse(readFileSync(file, 'utf8'))
      if (
        snapshot.source !== 'simulation' ||
        !snapshot.results.some((r) => r.status === 'ok')
      )
        throw Error('Invalid snapshot')
      current = prepare(snapshot)
    } catch (e) {
      console.error('Snapshot reload failed', e.message)
    }
  }
  refresh()
  watchFile(file, { interval: 1000 }, refresh)
  for (const [app, port] of [
    ['core', 4100],
    ['user', 4200],
  ]) {
    endpoint(app, () => current).listen(port, '127.0.0.1', () =>
      console.log(app, 'http://127.0.0.1:' + port),
    )
  }
}
