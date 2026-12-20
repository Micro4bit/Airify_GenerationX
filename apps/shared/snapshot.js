// v1 is deliberately simulation-only. No private CoreEngine data crosses this boundary.
function exactKeys(value, keys) {
  return (
    value &&
    typeof value === 'object' &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  )
}

export function validateSnapshot(data) {
  if (
    !exactKeys(data, ['source', 'observedAt', 'method', 'unit', 'results']) ||
    data.source !== 'simulation' ||
    data.method !== 'IDW-3' ||
    data.unit !== 'µg/m³' ||
    typeof data.observedAt !== 'string' ||
    !Number.isFinite(Date.parse(data.observedAt)) ||
    !Array.isArray(data.results) ||
    !data.results.length
  )
    throw Error('Unexpected snapshot')
  const ids = new Set()
  for (const row of data.results) {
    if (
      !exactKeys(row, ['id', 'name', 'status', 'pm25']) ||
      typeof row.id !== 'string' ||
      !row.id ||
      ids.has(row.id) ||
      typeof row.name !== 'string' ||
      !row.name ||
      !(
        (row.status === 'ok' && Number.isFinite(row.pm25) && row.pm25 >= 0) ||
        (row.status === 'unavailable' && row.pm25 === null)
      )
    )
      throw Error('Unexpected public record')
    ids.add(row.id)
  }
  return data
}
