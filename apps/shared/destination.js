import { nearest } from './areas.js'
// Approximate city centres for moving the viewport only. Never use these for PM2.5 lookup.
export const tiles = [
{"id": "th-10", "name": "กรุงเทพมหานคร", "short": "กทม", "lat": 13.7563, "lng": 100.5018},
{"id": "th-11", "name": "สมุทรปราการ", "short": "สป", "lat": 13.6, "lng": 100.6},
{"id": "th-12", "name": "นนทบุรี", "short": "นบ", "lat": 13.86, "lng": 100.51},
{"id": "th-13", "name": "ปทุมธานี", "short": "ปท", "lat": 14.02, "lng": 100.53},
{"id": "th-14", "name": "พระนครศรีอยุธยา", "short": "อย", "lat": 14.35, "lng": 100.57},
{"id": "th-15", "name": "อ่างทอง", "short": "อท", "lat": 14.59, "lng": 100.45},
{"id": "th-16", "name": "ลพบุรี", "short": "ลบ", "lat": 14.8, "lng": 100.65},
{"id": "th-17", "name": "สิงห์บุรี", "short": "สห", "lat": 14.89, "lng": 100.4},
{"id": "th-18", "name": "ชัยนาท", "short": "ชน", "lat": 15.19, "lng": 100.13},
{"id": "th-19", "name": "สระบุรี", "short": "สบ", "lat": 14.53, "lng": 100.91},
{"id": "th-20", "name": "ชลบุรี", "short": "ชบ", "lat": 13.36, "lng": 100.98},
{"id": "th-21", "name": "ระยอง", "short": "รย", "lat": 12.68, "lng": 101.28},
{"id": "th-22", "name": "จันทบุรี", "short": "จบ", "lat": 12.61, "lng": 102.1},
{"id": "th-23", "name": "ตราด", "short": "ตร", "lat": 12.24, "lng": 102.51},
{"id": "th-24", "name": "ฉะเชิงเทรา", "short": "ฉช", "lat": 13.69, "lng": 101.08},
{"id": "th-25", "name": "ปราจีนบุรี", "short": "ปจ", "lat": 14.05, "lng": 101.37},
{"id": "th-26", "name": "นครนายก", "short": "นย", "lat": 14.21, "lng": 101.21},
{"id": "th-27", "name": "สระแก้ว", "short": "สก", "lat": 13.82, "lng": 102.07},
{"id": "th-30", "name": "นครราชสีมา", "short": "นม", "lat": 14.98, "lng": 102.1},
{"id": "th-31", "name": "บุรีรัมย์", "short": "บร", "lat": 14.99, "lng": 103.1},
{"id": "th-32", "name": "สุรินทร์", "short": "สร", "lat": 14.88, "lng": 103.49},
{"id": "th-33", "name": "ศรีสะเกษ", "short": "ศก", "lat": 15.12, "lng": 104.33},
{"id": "th-34", "name": "อุบลราชธานี", "short": "อบ", "lat": 15.23, "lng": 104.86},
{"id": "th-35", "name": "ยโสธร", "short": "ยส", "lat": 15.79, "lng": 104.15},
{"id": "th-36", "name": "ชัยภูมิ", "short": "ชย", "lat": 15.81, "lng": 102.03},
{"id": "th-37", "name": "อำนาจเจริญ", "short": "อจ", "lat": 15.86, "lng": 104.63},
{"id": "th-38", "name": "บึงกาฬ", "short": "บก", "lat": 18.36, "lng": 103.65},
{"id": "th-39", "name": "หนองบัวลำภู", "short": "นภ", "lat": 17.2, "lng": 102.44},
{"id": "th-40", "name": "ขอนแก่น", "short": "ขก", "lat": 16.44, "lng": 102.84},
{"id": "th-41", "name": "อุดรธานี", "short": "อด", "lat": 17.41, "lng": 102.79},
{"id": "th-42", "name": "เลย", "short": "ลย", "lat": 17.49, "lng": 101.72},
{"id": "th-43", "name": "หนองคาย", "short": "นค", "lat": 17.88, "lng": 102.74},
{"id": "th-44", "name": "มหาสารคาม", "short": "มค", "lat": 16.18, "lng": 103.3},
{"id": "th-45", "name": "ร้อยเอ็ด", "short": "รอ", "lat": 16.05, "lng": 103.65},
{"id": "th-46", "name": "กาฬสินธุ์", "short": "กส", "lat": 16.43, "lng": 103.51},
{"id": "th-47", "name": "สกลนคร", "short": "สน", "lat": 17.16, "lng": 104.15},
{"id": "th-48", "name": "นครพนม", "short": "นพ", "lat": 17.41, "lng": 104.78},
{"id": "th-49", "name": "มุกดาหาร", "short": "มห", "lat": 16.54, "lng": 104.72},
{"id": "th-50", "name": "เชียงใหม่", "short": "ชม", "lat": 18.79, "lng": 98.99},
{"id": "th-51", "name": "ลำพูน", "short": "ลพ", "lat": 18.58, "lng": 99.01},
{"id": "th-52", "name": "ลำปาง", "short": "ลป", "lat": 18.29, "lng": 99.49},
{"id": "th-53", "name": "อุตรดิตถ์", "short": "อต", "lat": 17.62, "lng": 100.1},
{"id": "th-54", "name": "แพร่", "short": "พร", "lat": 18.14, "lng": 100.14},
{"id": "th-55", "name": "น่าน", "short": "นน", "lat": 18.78, "lng": 100.77},
{"id": "th-56", "name": "พะเยา", "short": "พย", "lat": 19.17, "lng": 99.9},
{"id": "th-57", "name": "เชียงราย", "short": "ชร", "lat": 19.91, "lng": 99.83},
{"id": "th-58", "name": "แม่ฮ่องสอน", "short": "มส", "lat": 19.3, "lng": 97.97},
{"id": "th-60", "name": "นครสวรรค์", "short": "นว", "lat": 15.7, "lng": 100.13},
{"id": "th-61", "name": "อุทัยธานี", "short": "อน", "lat": 15.38, "lng": 100.02},
{"id": "th-62", "name": "กำแพงเพชร", "short": "กพ", "lat": 16.48, "lng": 99.52},
{"id": "th-63", "name": "ตาก", "short": "ตก", "lat": 16.88, "lng": 99.13},
{"id": "th-64", "name": "สุโขทัย", "short": "สท", "lat": 17.01, "lng": 99.82},
{"id": "th-65", "name": "พิษณุโลก", "short": "พล", "lat": 16.82, "lng": 100.26},
{"id": "th-66", "name": "พิจิตร", "short": "พจ", "lat": 16.44, "lng": 100.35},
{"id": "th-67", "name": "เพชรบูรณ์", "short": "พช", "lat": 16.42, "lng": 101.16},
{"id": "th-70", "name": "ราชบุรี", "short": "รบ", "lat": 13.54, "lng": 99.82},
{"id": "th-71", "name": "กาญจนบุรี", "short": "กจ", "lat": 14.02, "lng": 99.53},
{"id": "th-72", "name": "สุพรรณบุรี", "short": "สพ", "lat": 14.47, "lng": 100.12},
{"id": "th-73", "name": "นครปฐม", "short": "นฐ", "lat": 13.82, "lng": 100.06},
{"id": "th-74", "name": "สมุทรสาคร", "short": "สค", "lat": 13.55, "lng": 100.27},
{"id": "th-75", "name": "สมุทรสงคราม", "short": "สส", "lat": 13.41, "lng": 100.0},
{"id": "th-76", "name": "เพชรบุรี", "short": "พบ", "lat": 13.11, "lng": 99.94},
{"id": "th-77", "name": "ประจวบคีรีขันธ์", "short": "ปข", "lat": 11.81, "lng": 99.8},
{"id": "th-80", "name": "นครศรีธรรมราช", "short": "นศ", "lat": 8.43, "lng": 99.96},
{"id": "th-81", "name": "กระบี่", "short": "กบ", "lat": 8.06, "lng": 98.91},
{"id": "th-82", "name": "พังงา", "short": "พง", "lat": 8.45, "lng": 98.53},
{"id": "th-83", "name": "ภูเก็ต", "short": "ภก", "lat": 7.88, "lng": 98.39},
{"id": "th-84", "name": "สุราษฎร์ธานี", "short": "สฎ", "lat": 9.14, "lng": 99.33},
{"id": "th-85", "name": "ระนอง", "short": "รน", "lat": 9.96, "lng": 98.64},
{"id": "th-86", "name": "ชุมพร", "short": "ชพ", "lat": 10.49, "lng": 99.18},
{"id": "th-90", "name": "สงขลา", "short": "สข", "lat": 7.2, "lng": 100.59},
{"id": "th-91", "name": "สตูล", "short": "สต", "lat": 6.62, "lng": 100.07},
{"id": "th-92", "name": "ตรัง", "short": "ตง", "lat": 7.56, "lng": 99.61},
{"id": "th-93", "name": "พัทลุง", "short": "พท", "lat": 7.62, "lng": 100.08},
{"id": "th-94", "name": "ปัตตานี", "short": "ปน", "lat": 6.87, "lng": 101.25},
{"id": "th-95", "name": "ยะลา", "short": "ยล", "lat": 6.54, "lng": 101.28},
{"id": "th-96", "name": "นราธิวาส", "short": "นธ", "lat": 6.43, "lng": 101.82}
]
export function coordinates(text){
  const pair=/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(text.trim())
  if(!pair||Math.abs(+pair[1])>85.0511||Math.abs(+pair[2])>180)return null
  return {lat:+pair[1],lng:+pair[2]}
}
export function focusPoint(query,selected){
  const coords=coordinates(query)
  if(coords)return {type:'focus',pin:true,...coords}
  const tile=tiles.find(t=>query.trim()?t.name===query.trim():t.id===selected)
  return tile?{type:'focus',pin:false,lat:tile.lat,lng:tile.lng}:null
}
export const hint = 'จังหวัด หรือ 13.7563, 100.5018'
export function destination(rows, query, selected, now=Date.now()) {
  const q=query.trim().replace(/^จังหวัด|^จ\./,'').trim()
  const coords=coordinates(q)
  const matches=tiles.filter(t=>t.name.includes(q)||t.short===q)
  const tile=q ? matches.find(t=>t.name===q)||matches[0] : tiles.find(t=>t.id===selected)
  const fresh=r=>{const age=now-new Date(r.at).getTime();return age>=0&&age<7200000}
  const valid=r=>r&&r.count!==0&&fresh(r)&&Number.isFinite(r.pm25)&&r.pm25>=0
  const byId=new Map(rows.filter(r=>r.id.startsWith('th-')).map(r=>[r.id,r]))
  // Only use CoreEngine IDW estimates in the published cell footprint.
  const row=coords ? nearest(rows.filter(r=>r.id.startsWith('bkk-')),coords.lat,coords.lng) : byId.get(tile?.id)
  const value=valid(row)?row.pm25.toFixed(1):'—'
  const time=row&&fresh(row)?new Date(row.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'short',timeStyle:'short'}):''
  const detail=coords ? valid(row)?'CoreEngine · ค่าประมาณในช่องกริดใกล้พิกัด':'ไม่มีค่าประมาณจาก CoreEngine สำหรับพิกัดนี้'
    : !tile?'ไม่พบจังหวัด ลองพิมพ์ชื่อจังหวัดหรือพิกัด'
    : !row||!fresh(row)?'ยังไม่มีข้อมูลล่าสุด'
    : row.count===0?'ไม่มีข้อมูลจากสถานีตรวจวัดในจังหวัดนี้รอบล่าสุด'
    :'เฉลี่ย 24 ชม. จาก '+row.count+' สถานีในจังหวัด'
  return {matches,title:coords?q:tile?.name||'ค้นหาปลายทาง',value,detail,time}
}
