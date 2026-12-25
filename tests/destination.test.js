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

test('province viewport never becomes a selected point and coordinate input is bounded',async()=>{
  const {focusPoint}=await import('../apps/shared/destination.js')
  for(const t of tiles){
    const center=focusPoint('',t.id)
    assert.equal(center.pin,false)
    assert.ok(center.lat>5&&center.lat<21&&center.lng>97&&center.lng<106)
  }
  assert.deepEqual(focusPoint('13.721959, 100.454156','th-10'),{type:'focus',pin:true,lat:13.721959,lng:100.454156})
  for(const invalid of ['12..5,100','91,100','13,181'])assert.equal(focusPoint(invalid,'th-10'),null)
})
