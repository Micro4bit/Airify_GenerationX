import { execFileSync } from 'node:child_process'
import { rootCertificates } from 'node:tls'
import { cpSync, writeFileSync, readFileSync } from 'node:fs'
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
    'daily.php', 'provinces.php', 'provinces.json', 'member.php', 'schema.sql', 'install.php','stations.php',
    'gateway.php',
    'sync.php',
    'public/.htaccess',
    'public/index.php',
    'public/service-worker.js',
  ])
    copy('deploy/hostatom/' + file, file)
  writeFileSync(join(out,'air4thai-ca.pem'), rootCertificates.join('\n')+'\n'+readFileSync('engine/air4thai-intermediates.pem','utf8'))
  execFileSync('npm',['run','build:landing'])
  cpSync('apps/landing/dist/assets',join(out,'public/assets'),{recursive:true})
  copy('apps/landing/dist/index.html','web.html')
  copy('apps/dashboard/index.html','dashboard.html')
  copy('node_modules/leaflet/LICENSE','public/leaflet-LICENSE.txt')
  for(const ext of ['css','js'])copy('node_modules/leaflet/dist/leaflet.'+ext,'public/leaflet.'+ext)
  for (const file of ['picker.html','picker.js','app.js','dashboard.css','account.css','style.css'])
    copy('apps/dashboard/'+file,'public/'+file)
  for (const file of ['areas.js','snapshot.js','dose.js','destination.js'])
    copy('apps/shared/'+file,'public/'+file)

}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const out = process.argv[2] || 'dist/airify-gx-10'
  packageSite(out)
  console.log('HostAtom package created in', out)
}
