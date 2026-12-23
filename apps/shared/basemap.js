// Display projection only. Engine calculations remain in the WGS84 local plane.
const NS = 'http://www.w3.org/2000/svg'
const R = 6378137
const C = Math.cos(13.7563 * Math.PI / 180)
const W = 2 * Math.PI * R * C
const rad = Math.PI / 180
const merc = (lat, lon) => [
  R * C * lon * rad,
  -R * C * Math.log(Math.tan(Math.PI / 4 + lat * rad / 2))
]
const origin = merc(13.7563, 100.5018)
export function mapXY(point, geographic = false) {
  if (!geographic) return [point.x, 8000 - point.y]
  // GeographicLib is the same locked dependency used by engine/areas.js.
  const { lat2, lon2 } = globalThis.geodesic.Geodesic.WGS84.Direct(
    13.7563, 100.5018,
    Math.atan2(point.x - 5000, point.y - 4000) / rad,
    Math.hypot(point.x - 5000, point.y - 4000)
  )
  const [x,y] = merc(lat2, lon2)
  return [5000 + x - origin[0], 4000 + y - origin[1]]
}
export function hexPoints(point, geographic, radius = 577.350269) {
  return Array.from({length:6}, (_, i) => {
    const a = Math.PI * (i + .5) / 3
    return mapXY({x:point.x+radius*Math.cos(a), y:point.y+radius*Math.sin(a)},geographic)
  })
}
export function tileRange(box, width) {
  const [x,y,w,h] = box, px = Math.max(240, width)
  // Request only visible tiles. No prefetch or forced cache bypass.
  const z = Math.max(7, Math.min(17, Math.round(Math.log2(W*px/(256*w)))))
  const s = W / 2**z
  const left = 5000 - origin[0] - W/2, top = 4000 - origin[1] - W/2
  const tiles = []
  for(let i=Math.max(0,Math.floor((x-left)/s));i<=Math.min(2**z-1,Math.floor((x+w-left)/s));i++)
    for(let j=Math.max(0,Math.floor((y-top)/s));j<=Math.min(2**z-1,Math.floor((y+h-top)/s));j++)
      tiles.push({z,i,j,x:left+i*s,y:top+j*s,size:s})
  return tiles
}
export function basemap(svg, controls) {
  let active = false, bounds = [], box = [], drag, moved = false
  const layer = document.createElementNS(NS,'g')
  layer.setAttribute('pointer-events','none')
  layer.setAttribute('aria-hidden','true')
  function paint() {
    if (!active) return
    const scale = Math.max(box[2] / Math.max(svg.clientWidth,1), box[3] / Math.max(svg.clientHeight,1))
    for (const marker of svg.querySelectorAll('[data-marker-x]'))
      marker.setAttribute('transform', `translate(${marker.dataset.markerX} ${marker.dataset.markerY}) scale(${scale})`)
    svg.setAttribute('viewBox',box.join(' '))
    if (svg.firstChild !== layer) svg.prepend(layer)
    const existing = new Map([...layer.children].map(el=>[el.dataset.tile,el]))
    const tiles = tileRange(box,svg.clientWidth)
    for (const t of tiles) {
      const id = [t.z,t.i,t.j].join('/')
      let image = existing.get(id)
      if (image) { existing.delete(id); continue }
      image = document.createElementNS(NS,'image')
      image.dataset.tile = id
      for(const [k,v] of Object.entries({x:t.x,y:t.y,width:t.size,height:t.size}))
        image.setAttribute(k,v)
      image.addEventListener('error',()=> {controls.querySelector('[data-map-status]').textContent = 'แผนที่พื้นหลังบางส่วนโหลดไม่ได้ · ชั้นข้อมูลยังใช้งานได้'})
      image.setAttribute('href','https://tile.openstreetmap.org/'+id+'.png')
      layer.append(image)
    }
    for(const image of existing.values()) image.remove()
  }
  function zoom(f) {
    if (!active) return
    const w = Math.max(Math.min(bounds[2]/8, 2500),Math.min(bounds[2]*2,box[2]*f))
    const h = box[3]*w/box[2]
    box = [box[0]+(box[2]-w)/2,box[1]+(box[3]-h)/2,w,h]
    paint()
  }
  controls.querySelector('[data-map-in]').onclick=()=>zoom(.7)
  controls.querySelector('[data-map-out]').onclick=()=>zoom(1/.7)
  controls.querySelector('[data-map-reset]').onclick=()=>{box=[...bounds];paint()}
  svg.addEventListener('pointerdown',e=>{
    if(active && e.isPrimary && e.button===0) {drag={x:e.clientX,y:e.clientY,box:[...box],id:e.pointerId};moved=false}
  })
  svg.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId) return
    if(!moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7) return
    moved=true
    svg.setPointerCapture(e.pointerId)
    const scale=Math.max(drag.box[2]/svg.clientWidth,drag.box[3]/svg.clientHeight)
    box=[drag.box[0]-(e.clientX-drag.x)*scale,drag.box[1]-(e.clientY-drag.y)*scale,...drag.box.slice(2)]
    // Constrain panning to the pilot vicinity to avoid accidental wide tile fetching.
    box[0]=Math.max(bounds[0]-bounds[2], Math.min(bounds[0]+bounds[2],box[0]))
    box[1]=Math.max(bounds[1]-bounds[3], Math.min(bounds[1]+bounds[3],box[1]))
    svg.setAttribute('viewBox',box.join(' '))
  })
  const stop=()=>{if(drag&&moved)paint();drag=null}
  svg.addEventListener('pointerup',stop)
  svg.addEventListener('pointercancel',stop)
  svg.addEventListener('click',e=>{if(moved){e.stopImmediatePropagation();moved=false}},true)
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(()=>paint()).observe(svg)
  return {
    set(enabled,nextBounds) {
      const changed=active!==enabled || bounds.join()!==nextBounds.join()
      active=enabled; controls.hidden=!active
      svg.classList.toggle('geographic',active)
      if(changed){bounds=[...nextBounds];box=[...bounds]}
      if(!active){layer.remove();layer.replaceChildren();svg.setAttribute('viewBox',nextBounds.join(' '));return}
      if(changed)controls.querySelector('[data-map-status]').textContent=''
      paint()
    }
  }
}

// Metropolitan overview; leave room around the fixed regional lattice.
export const REGION_BOUNDS = [-81000, -60000, 151000, 127000]
export const DEMO_BOUNDS = [-620, -620, 11240, 9240]
export function geoXY(lat, lon) {
  const [x,y] = merc(lat, lon)
  return [5000 + x - origin[0], 4000 + y - origin[1]]
}
function element(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag)
  for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value)
  return el
}
// Group equal-colour hexagons into paths, not twenty thousand SVG elements.
export function regionalLayer(rows) {
  const values = rows.filter(r=>r.status==='ok').map(r=>r.pm25)
  const min = values.length ? Math.min(...values) : 0
  const max = values.length ? Math.max(...values) : 0
  const buckets = Array.from({length:13},()=>[])
  const centres = []
  for (const row of rows) {
    const centre = mapXY(row,true)
    centres.push({row,centre})
    const points = hexPoints(row,true).map(p=>p.map(v=>Math.round(v)).join(','))
    const bin = row.status==='ok' ? 1+Math.round(11*(row.pm25-min)/(max-min||1)) : 0
    buckets[bin].push('M'+points.join('L')+'Z')
  }
  const group = element('g',{'data-regional-cells':rows.length,'pointer-events':'none'})
  buckets.forEach((paths,i)=>{
    if (paths.length) group.append(element('path',{
      d:paths.join(''),fill:i===0?'#b1b9c2':'var(--primary)',
      'fill-opacity':i===0?.35:.18+.55*(i-1)/11,
      stroke:'white','stroke-opacity':.7,'stroke-width':15,
    }))
  })
  return {group, min, max, hasValues:values.length>0,
    pick(svg,event) {
      const matrix = svg.getScreenCTM()
      if (!matrix) return null
      const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse())
      let best=null, distance=Infinity
      for (const {row,centre} of centres) {
        const d=Math.hypot(p.x-centre[0],p.y-centre[1])
        if(d<distance){best=row;distance=d}
      }
      return distance<=590 ? best : null
    }
  }
}
export function selectionMarker(row) {
  return element('polygon',{
    points:hexPoints(row,true).join(' '),fill:'none',
    stroke:'var(--ink)','stroke-width':2,'vector-effect':'non-scaling-stroke',
    'pointer-events':'none',
  })
}
// All accepted Air4Thai stations; symbols have a constant screen size on zoom.
export function stationLayer(stations, onSelect, roles = new Map()) {
  const layer=element('g',{'data-station-count':stations.length})
  for(const station of stations) {
    const [x,y]= Number.isFinite(station.lat) && Number.isFinite(station.lon)
      ? geoXY(station.lat,station.lon) : mapXY(station,true)
    const role=roles.get(station.id)
    const label=station.name||station.id
    const description=(role ? role+' · ' : '')+label+' ('+station.id+') · '+station.pm25.toFixed(2)+' µg/m³ · ค่าที่สถานีวัด'
    const g=element('g',{'data-marker-x':x,'data-marker-y':y,'data-station-id':station.id,
      tabindex:0,role:'button','aria-label':description})
    const shape=role==='D'?'M0 -8L8 0 0 8 -8 0Z':'M0 -8L7 6 -7 6Z'
    g.append(element('path',{d:shape,fill:role==='D'?'#172b4d':role?'#533afd':'#176c63',stroke:'white','stroke-width':1.5}))
    if(role) {
      const labelEl=element('text',{x:10,y:4,'font-size':12,fill:'#172b4d',stroke:'white','stroke-width':3,'paint-order':'stroke'})
      labelEl.textContent=role
      g.append(labelEl)
    }
    const title=element('title')
    title.textContent=description
    g.append(title)
    const select=(event)=>{event.stopPropagation();onSelect(description)}
    g.addEventListener('click',select)
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(e)}})
    layer.append(g)
  }
  return layer
}
