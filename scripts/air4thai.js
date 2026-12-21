import { fetchAreas } from '../engine/air4thai.js'
try {
  const { accepted, rejected, snapshot } = await fetchAreas()
  console.log({
    source: snapshot.source,
    observedAt: snapshot.observedAt,
    accepted,
    rejected,
    covered: snapshot.results.filter((r) => r.status === 'ok').length,
  })
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
