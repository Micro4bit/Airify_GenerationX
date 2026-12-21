// Only supply missing intermediates for this single upstream. Node still checks
// the server name and requires a complete path to a normal trusted root.
import { get } from 'node:https'
import { readFileSync } from 'node:fs'
import * as tls from 'node:tls'
const endpoint = 'https://air4thai.pcd.go.th/services/getNewAQI_JSON.php'
const extra = readFileSync(
  new URL('./air4thai-intermediates.pem', import.meta.url),
  'utf8',
)
const ca = [
  ...(tls.getCACertificates?.('default') ?? tls.rootCertificates),
  extra,
]
function stationResponse({ signal }) {
  return new Promise((resolve, reject) => {
    const request = get(
      endpoint,
      {
        signal,
        ca,
        agent: false,
        rejectUnauthorized: true,
        allowPartialTrust: false,
        headers: { Accept: 'application/json', 'Accept-Encoding': 'identity' },
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume()
          return reject(new Error('Air4Thai HTTP ' + res.statusCode))
        }
        let size = 0
        const chunks = []
        res.on('error', reject)
        res.on('data', (chunk) => {
          size += chunk.length
          if (size > 4 * 1024 * 1024)
            return res.destroy(new Error('Air4Thai response too large'))
          chunks.push(chunk)
        })
        res.on('end', () => {
          if (!res.complete)
            return reject(new Error('Incomplete Air4Thai response'))
          resolve(new Response(Buffer.concat(chunks)))
        })
      },
    )
    request.on('error', reject)
  })
}
export async function getStationData(url, options) {
  if (url !== endpoint) throw Error('Unexpected Air4Thai endpoint')
  try {
    return await fetch(url, options)
  } catch (error) {
    if (
      ![
        'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
        'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
      ].includes(error.cause?.code)
    )
      throw error
    return stationResponse(options)
  }
}
