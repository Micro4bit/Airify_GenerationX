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
