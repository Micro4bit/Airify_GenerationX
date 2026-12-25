const map=L.map('street',{minZoom:5,maxZoom:19,worldCopyJump:true}).setView([13.7563,100.5018],11)
map.attributionControl.setPrefix(false)
const offline=document.getElementById('offline')
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
  attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
  maxZoom:19,updateWhenIdle:true,keepBuffer:1
}).on('loading',()=>offline.hidden=true).on('tileerror',()=>offline.hidden=false).addTo(map)
const marker=L.marker(map.getCenter(),{draggable:true,title:'ลากเพื่อเปลี่ยนจุดหมาย',
  icon:L.divIcon({className:'destination-pin',html:'<div class="pin"></div>',iconSize:[30,30],iconAnchor:[15,36]})})
function send(data){
  if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(data))
  else if(parent!==window)parent.postMessage(data,location.origin)
}
function place(point){
  const {lat,lng}=point.wrap()
  marker.setLatLng(point).addTo(map)
  send({type:'pin',lat,lng})
}
marker.on('dragend',()=>place(marker.getLatLng()))
map.on('click',e=>place(e.latlng))
map.getContainer().addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target===map.getContainer())place(map.getCenter())
})
function receive(event){
  if(!window.ReactNativeWebView&&(event.origin!==location.origin||event.source!==parent))return
  let data=event.data
  if(typeof data==='string'){try{data=JSON.parse(data)}catch{return}}
  if(data?.type!=='focus'||!Number.isFinite(data.lat)||!Number.isFinite(data.lng))return
  const point=[data.lat,data.lng]
  map.invalidateSize()
  map.setView(point,data.pin?16:11,{animate:false})
  if(data.pin)marker.setLatLng(point).addTo(map)
  else marker.remove()
}
window.addEventListener('message',receive)
document.addEventListener('message',receive)
new ResizeObserver(()=>map.invalidateSize()).observe(map.getContainer())
send({type:'ready'})
