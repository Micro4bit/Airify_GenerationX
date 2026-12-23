import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  existsSync,
} from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { areaView, calculateAreas } from '../engine/areas.js'
import { build, publicView } from '../engine/core.js'
import { validateAreas } from '../apps/shared/areas.js'
import { validateSnapshot } from '../apps/shared/snapshot.js'

export function packageSite(folder) {
  const out = resolve(folder)
  // A deployment goes into a clean versioned directory. Never overwrite a live root.
  if (existsSync(out)) throw Error('Choose a new empty output path')
  mkdirSync(join(out, 'public'), { recursive: true })
  const copy = (src, dest) => copyFileSync(src, join(out, dest))
  for (const file of [
    'gateway.php',
    'sync.php',
    'public/.htaccess',
    'public/index.php',
    'public/service-worker.js',
  ])
    copy('deploy/hostatom/' + file, file)
  copy('apps/user/index.html', 'web.html')
  copy('node_modules/geographiclib-geodesic/geographiclib-geodesic.min.js','public/geographiclib.js')
  copy('node_modules/geographiclib-geodesic/LICENSE.txt','public/geographiclib-LICENSE.txt')
  for (const file of ['app.js', 'account.js', 'trial.js', 'account.css'])
    copy('apps/user/' + file, 'public/' + file)
  for (const file of [
    'areas.js',
    'basemap.js',
    'dose.js',
    'snapshot.js',
    'auth-client.js',
    'auth-storage.js',
    'auth-callback.js',
    'style.css',
  ])
    copy('apps/shared/' + file, 'public/' + file)
  const demo = JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))
  writeFileSync(
    join(out, 'demo-v1.json'),
    JSON.stringify(validateSnapshot(publicView(build(demo)))),
  )
  writeFileSync(
    join(out, 'demo-v2.json'),
    JSON.stringify(validateAreas(areaView(calculateAreas(demo)))),
  )
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const out = process.argv[2] || 'dist/airify-gx-031'
  packageSite(out)
  console.log('HostAtom package created in', out)
}
