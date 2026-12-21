import {
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  existsSync,
  rmSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from './core.js'

export function publish(input, dir = 'data') {
  mkdirSync(dir, { recursive: true })
  const file = resolve(dir, 'snapshot.json')
  const tmp = file + '.tmp'
  if (existsSync(file)) {
    const prev = JSON.parse(readFileSync(file, 'utf8'))
    if (Date.parse(input.observedAt) <= Date.parse(prev.observedAt))
      return false
  }
  const snapshot = build(input)
  if (!snapshot.results.some((r) => r.status === 'ok'))
    throw Error('No coverage')
  try {
    writeFileSync(tmp, JSON.stringify({ ...snapshot, simulationInput: input }))
    renameSync(tmp, file)
  } finally {
    rmSync(tmp, { force: true })
  }
  return true
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const changed = publish(JSON.parse(readFileSync(process.argv[2], 'utf8')))
  console.log(changed ? 'Published simulation' : 'Already current')
}
