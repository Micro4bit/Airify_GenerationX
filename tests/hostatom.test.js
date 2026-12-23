import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { packageSite } from '../scripts/build-hostatom.js'
import { areaView, calculateAreas } from '../engine/areas.js'
import { validateAreas } from '../apps/shared/areas.js'
import { validateSnapshot } from '../apps/shared/snapshot.js'

function bundle(t) {
  const tmp = mkdtempSync(join(tmpdir(), 'gx-'))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  const root = join(tmp, 'web')
  packageSite(root)
  return root
}
test('HostAtom builds an isolated web root, source files and demo snapshots stay private', (t) => {
  const out = bundle(t)
  const ls = readdirSync(join(out, 'public')).sort()
  assert.deepEqual(
    ls,
    [
      '.htaccess',
      'account.css',
      'account.js',
      'app.js', 'horizon.js', 'horizon.css', 'leaflet.js', 'leaflet.css', 'leaflet-LICENSE.txt',
      'areas.js',
      'basemap.js',
      'geographiclib.js',
      'geographiclib-LICENSE.txt',
      'auth-callback.js',
      'auth-client.js',
      'auth-storage.js',
      'dose.js',
      'index.php',
      'service-worker.js',
      'snapshot.js',
      'style.css',
      'supabase.js', 'supabase-LICENSE.txt', 'metro.js', 'thailand.js',
    ].sort(),
  )
  assert.ok(!readdirSync(out).some(name=>name.startsWith('demo-')))
  assert.doesNotMatch(readFileSync(join(out,'web.html'),'utf8'),/ทดลอง|บัญชีตัวอย่าง|เมนูทดสอบ|ต้นแบบ/i)
  assert.throws(() => packageSite(out))
  assert.ok(!readdirSync(out).includes('state'))
})
test('PHP cache only publishes complete, fresh, public hours and preserves a validated copy', (t) => {
  const cmd = process.env.PHP_BIN || 'php'
  const check = spawnSync(cmd, ['-v'])
  if (!process.env.PHP_BIN && check.error?.code === 'ENOENT')
    return t.skip('Run with PHP_BIN to test the HostAtom PHP adapter')
  const out = bundle(t)
  const input = JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))
  const fixture = areaView(
    calculateAreas({
      ...input,
      source: 'air4thai',
      observedAt: '2026-12-20T01:00:00.000Z',
    }),
  )
  const path = join(out, 'test-fixture.json')
  writeFileSync(path, JSON.stringify(fixture))
  const verify = spawnSync(cmd, ['tests/hostatom-cache.php', out, path], {
    encoding: 'utf8',
    maxBuffer: 12 * 1024 * 1024,
  })
  assert.equal(verify.status, 0, verify.stderr + verify.stdout)
  assert.match(verify.stdout, /Cache tests passed/)
})
