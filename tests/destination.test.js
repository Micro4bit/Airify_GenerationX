import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate} from '../engine/core.js'
import {destination,tiles} from '../apps/shared/destination.js'

test('map uses the CoreEngine estimate only within a fresh grid cell',()=>{
  const stations=[[0,0,10],[10,0,20],[5,10,40],[5,4,99]].map(([x,y,pm25],i)=>({x,y,pm25,id:String(i)}))
  const {pm25}=estimate(stations,{x:5,y:4})
  assert.ok(Number.isFinite(pm25))
  const rows=[{id:'bkk-A1',at:100,lat:13.72,lon:100.45,pm25}]
  assert.equal(destination(rows,'13.72,100.45','',100).value,pm25.toFixed(1))
  assert.equal(destination(rows,'13.72,100.45','',7200100).value,'—')
  assert.equal(destination(rows,'18.88,99.4','',100).value,'—')
})
test('all provinces selectable, missing readings never become zero',()=>{
  assert.equal(new Set(tiles.map(t=>t.id)).size,77)
  const rows=[{id:'th-50',at:100,pm25:null,count:0}]
  assert.equal(destination(rows,'เชียงใหม่','',100).value,'—')
  assert.equal(destination(rows,'','th-50',100).title,'เชียงใหม่')
})
