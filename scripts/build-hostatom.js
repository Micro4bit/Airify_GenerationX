import {
  mkdirSync,
  copyFileSync,
  existsSync,
} from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'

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
  for (const file of ['leaflet.js', 'leaflet.css'])
    copy('node_modules/leaflet/dist/' + file, 'public/' + file)
  copy('node_modules/leaflet/LICENSE', 'public/leaflet-LICENSE.txt')
  copy('apps/user/index.html', 'web.html')
  copy('node_modules/@supabase/supabase-js/dist/umd/supabase.js','public/supabase.js')
  copy('node_modules/@supabase/supabase-js/LICENSE','public/supabase-LICENSE.txt')
  copy('node_modules/geographiclib-geodesic/geographiclib-geodesic.min.js','public/geographiclib.js')
  copy('node_modules/geographiclib-geodesic/LICENSE.txt','public/geographiclib-LICENSE.txt')
  for (const file of ['app.js', 'account.js', 'account.css', 'horizon.css', 'horizon.js'])
    copy('apps/user/' + file, 'public/' + file)
  for (const file of [
    'areas.js',
    'basemap.js',
    'metro.js',
    'thailand.js',
    'dose.js',
    'snapshot.js',
    'auth-client.js',
    'auth-storage.js',
    'auth-callback.js',
    'style.css',
  ])
    copy('apps/shared/' + file, 'public/' + file)

}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const out = process.argv[2] || 'dist/airify-gx-09'
  packageSite(out)
  console.log('HostAtom package created in', out)
}
