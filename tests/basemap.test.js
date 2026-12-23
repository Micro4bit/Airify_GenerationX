import test from 'node:test'
import assert from 'node:assert/strict'
import geo from 'geographiclib-geodesic'
import { mapXY, hexPoints, geoXY } from '../apps/shared/basemap.js'
import { unproject } from '../engine/areas.js'
globalThis.geodesic=geo
test('station and cell projections agree on the hex grid',()=>{
  const point={x:6000,y:5000}
  const [x,y]=mapXY(point,true)
  assert.ok(x>5990&&x<6010&&y>2990&&y<3010)
  const {lat,lon}=unproject(point)
  assert.deepEqual(geoXY(lat,lon),[x,y])
  assert.equal(hexPoints(point,true).length,6)
  assert.deepEqual(mapXY(point,false),[6000,3000])
})

import { mapLatLng } from '../apps/shared/basemap.js'
test('Leaflet bounds invert the same Mercator projection used for the engine overlay', () => {
  for (const point of [[13.7563,100.5018],[14.1,100.65],[13.52,99.98]]) {
    const result = mapLatLng(...geoXY(...point))
    assert.ok(result.every((n,i)=>Math.abs(n-point[i]) < 1e-9))
  }
})
