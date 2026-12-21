import test from 'node:test'
import assert from 'node:assert/strict'
import geo from 'geographiclib-geodesic'
import { mapXY, hexPoints, tileRange } from '../apps/shared/basemap.js'
import { unproject } from '../engine/areas.js'
globalThis.geodesic=geo
test('geographic map uses the exact inverse WGS84 projection and aligns tiles',()=>{
  const point={x:6000,y:5000}
  const [x,y]=mapXY(point,true)
  assert.ok(x>5990&&x<6010&&y>2990&&y<3010)
  const {lat,lon}=unproject(point)
  const tiles=tileRange([x-600,y-600,1200,1200],600)
  const n=2**tiles[0].z
  const i=Math.floor((lon+180)/360*n)
  const j=Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n)
  assert.ok(tiles.some(t=>t.i===i&&t.j===j&&x>=t.x&&x<=t.x+t.size&&y>=t.y&&y<=t.y+t.size))
  assert.equal(hexPoints(point,true).length,6)
  assert.deepEqual(mapXY(point,false),[6000,3000])
  assert.ok(tileRange([-620,-620,11240,9240],800).length<36)
})
