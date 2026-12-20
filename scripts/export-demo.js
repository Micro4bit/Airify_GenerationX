import { readFileSync, writeFileSync } from 'node:fs'
import { build, publicView } from '../engine/core.js'
import { validateSnapshot } from '../apps/shared/snapshot.js'
const snapshot = publicView(
  build(JSON.parse(readFileSync('fixtures/hour.json', 'utf8'))),
)
writeFileSync(
  'apps/mobile/demo.json',
  JSON.stringify(validateSnapshot(snapshot), null, 2) + '\n',
)
