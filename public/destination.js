import { nearest } from './areas.js'
// Same province layout as the landing page. Coordinates are diagram positions only.
export const tiles = [
{"id":"th-57","name":"เชียงราย","short":"ชร","x":90,"y":21},
{"id":"th-50","name":"เชียงใหม่","short":"ชม","x":36,"y":52.18},
{"id":"th-52","name":"ลำปาง","short":"ลป","x":72,"y":52.18},
{"id":"th-56","name":"พะเยา","short":"พย","x":108,"y":52.18},
{"id":"th-58","name":"แม่ฮ่องสอน","short":"มส","x":18,"y":83.36},
{"id":"th-51","name":"ลำพูน","short":"ลพ","x":54,"y":83.36},
{"id":"th-54","name":"แพร่","short":"พร","x":90,"y":83.36},
{"id":"th-55","name":"น่าน","short":"นน","x":126,"y":83.36},
{"id":"th-63","name":"ตาก","short":"ตก","x":36,"y":114.53999999999999},
{"id":"th-64","name":"สุโขทัย","short":"สท","x":72,"y":114.53999999999999},
{"id":"th-65","name":"พิษณุโลก","short":"พล","x":108,"y":114.53999999999999},
{"id":"th-53","name":"อุตรดิตถ์","short":"อต","x":144,"y":114.53999999999999},
{"id":"th-43","name":"หนองคาย","short":"นค","x":216,"y":114.53999999999999},
{"id":"th-38","name":"บึงกาฬ","short":"บก","x":252,"y":114.53999999999999},
{"id":"th-48","name":"นครพนม","short":"นพ","x":288,"y":114.53999999999999},
{"id":"th-62","name":"กำแพงเพชร","short":"กพ","x":54,"y":145.72},
{"id":"th-66","name":"พิจิตร","short":"พจ","x":90,"y":145.72},
{"id":"th-67","name":"เพชรบูรณ์","short":"พช","x":126,"y":145.72},
{"id":"th-42","name":"เลย","short":"ลย","x":162,"y":145.72},
{"id":"th-39","name":"หนองบัวลำภู","short":"นภ","x":198,"y":145.72},
{"id":"th-41","name":"อุดรธานี","short":"อด","x":234,"y":145.72},
{"id":"th-47","name":"สกลนคร","short":"สน","x":270,"y":145.72},
{"id":"th-49","name":"มุกดาหาร","short":"มห","x":306,"y":145.72},
{"id":"th-61","name":"อุทัยธานี","short":"อน","x":72,"y":176.9},
{"id":"th-60","name":"นครสวรรค์","short":"นว","x":108,"y":176.9},
{"id":"th-16","name":"ลพบุรี","short":"ลบ","x":144,"y":176.9},
{"id":"th-36","name":"ชัยภูมิ","short":"ชย","x":180,"y":176.9},
{"id":"th-40","name":"ขอนแก่น","short":"ขก","x":216,"y":176.9},
{"id":"th-46","name":"กาฬสินธุ์","short":"กส","x":252,"y":176.9},
{"id":"th-35","name":"ยโสธร","short":"ยส","x":288,"y":176.9},
{"id":"th-71","name":"กาญจนบุรี","short":"กจ","x":54,"y":208.07999999999998},
{"id":"th-18","name":"ชัยนาท","short":"ชน","x":90,"y":208.07999999999998},
{"id":"th-17","name":"สิงห์บุรี","short":"สห","x":126,"y":208.07999999999998},
{"id":"th-19","name":"สระบุรี","short":"สบ","x":162,"y":208.07999999999998},
{"id":"th-30","name":"นครราชสีมา","short":"นม","x":198,"y":208.07999999999998},
{"id":"th-44","name":"มหาสารคาม","short":"มค","x":234,"y":208.07999999999998},
{"id":"th-45","name":"ร้อยเอ็ด","short":"รอ","x":270,"y":208.07999999999998},
{"id":"th-37","name":"อำนาจเจริญ","short":"อจ","x":306,"y":208.07999999999998},
{"id":"th-72","name":"สุพรรณบุรี","short":"สพ","x":72,"y":239.26},
{"id":"th-15","name":"อ่างทอง","short":"อท","x":108,"y":239.26},
{"id":"th-14","name":"พระนครศรีอยุธยา","short":"อย","x":144,"y":239.26},
{"id":"th-26","name":"นครนายก","short":"นย","x":180,"y":239.26},
{"id":"th-31","name":"บุรีรัมย์","short":"บร","x":216,"y":239.26},
{"id":"th-32","name":"สุรินทร์","short":"สร","x":252,"y":239.26},
{"id":"th-33","name":"ศรีสะเกษ","short":"ศก","x":288,"y":239.26},
{"id":"th-34","name":"อุบลราชธานี","short":"อบ","x":324,"y":239.26},
{"id":"th-70","name":"ราชบุรี","short":"รบ","x":54,"y":270.44},
{"id":"th-73","name":"นครปฐม","short":"นฐ","x":90,"y":270.44},
{"id":"th-12","name":"นนทบุรี","short":"นบ","x":126,"y":270.44},
{"id":"th-13","name":"ปทุมธานี","short":"ปท","x":162,"y":270.44},
{"id":"th-25","name":"ปราจีนบุรี","short":"ปจ","x":198,"y":270.44},
{"id":"th-74","name":"สมุทรสาคร","short":"สค","x":72,"y":301.62},
{"id":"th-10","name":"กรุงเทพมหานคร","short":"กทม","x":108,"y":301.62},
{"id":"th-11","name":"สมุทรปราการ","short":"สป","x":144,"y":301.62},
{"id":"th-24","name":"ฉะเชิงเทรา","short":"ฉช","x":180,"y":301.62},
{"id":"th-27","name":"สระแก้ว","short":"สก","x":216,"y":301.62},
{"id":"th-76","name":"เพชรบุรี","short":"พบ","x":54,"y":332.8},
{"id":"th-75","name":"สมุทรสงคราม","short":"สส","x":90,"y":332.8},
{"id":"th-20","name":"ชลบุรี","short":"ชบ","x":162,"y":332.8},
{"id":"th-21","name":"ระยอง","short":"รย","x":198,"y":332.8},
{"id":"th-22","name":"จันทบุรี","short":"จบ","x":234,"y":332.8},
{"id":"th-77","name":"ประจวบคีรีขันธ์","short":"ปข","x":72,"y":363.98},
{"id":"th-23","name":"ตราด","short":"ตร","x":216,"y":363.98},
{"id":"th-86","name":"ชุมพร","short":"ชพ","x":54,"y":395.15999999999997},
{"id":"th-85","name":"ระนอง","short":"รน","x":36,"y":426.34},
{"id":"th-84","name":"สุราษฎร์ธานี","short":"สฎ","x":54,"y":457.52},
{"id":"th-82","name":"พังงา","short":"พง","x":36,"y":488.7},
{"id":"th-80","name":"นครศรีธรรมราช","short":"นศ","x":72,"y":488.7},
{"id":"th-83","name":"ภูเก็ต","short":"ภก","x":18,"y":519.88},
{"id":"th-81","name":"กระบี่","short":"กบ","x":54,"y":519.88},
{"id":"th-93","name":"พัทลุง","short":"พท","x":90,"y":519.88},
{"id":"th-92","name":"ตรัง","short":"ตง","x":72,"y":551.06},
{"id":"th-90","name":"สงขลา","short":"สข","x":108,"y":551.06},
{"id":"th-91","name":"สตูล","short":"สต","x":90,"y":582.24},
{"id":"th-94","name":"ปัตตานี","short":"ปน","x":126,"y":582.24},
{"id":"th-95","name":"ยะลา","short":"ยล","x":108,"y":613.42},
{"id":"th-96","name":"นราธิวาส","short":"นธ","x":144,"y":613.42},
]
export const hex = 'M0 -19L16.45 -9.5V9.5L0 19L-16.45 9.5V-9.5Z'
export const hint = 'จังหวัด หรือ 13.7563, 100.5018'
export function destination(rows, query, selected, now=Date.now()) {
  const q=query.trim().replace(/^จังหวัด|^จ\./,'').trim()
  const coords=/^([0-9.]+)\s*,\s*([0-9.]+)$/.exec(q)
  const matches=tiles.filter(t=>t.name.includes(q)||t.short===q)
  const tile=q ? matches.find(t=>t.name===q)||matches[0] : tiles.find(t=>t.id===selected)
  const fresh=r=>{const age=now-new Date(r.at).getTime();return age>=0&&age<7200000}
  const valid=r=>r&&r.count!==0&&fresh(r)&&Number.isFinite(r.pm25)&&r.pm25>=0
  const byId=new Map(rows.filter(r=>r.id.startsWith('th-')).map(r=>[r.id,r]))
  // Only use CoreEngine IDW estimates in the published cell footprint.
  const row=coords ? nearest(rows.filter(r=>r.id.startsWith('bkk-')),+coords[1],+coords[2]) : byId.get(tile?.id)
  const value=valid(row)?row.pm25.toFixed(1):'—'
  const time=row&&fresh(row)?new Date(row.at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'short',timeStyle:'short'}):''
  const detail=coords ? valid(row)?'CoreEngine · ค่าประมาณในช่องกริดใกล้พิกัด':'ไม่มีค่าประมาณจาก CoreEngine สำหรับพิกัดนี้'
    : !tile?'ไม่พบจังหวัด ลองพิมพ์ชื่อจังหวัดหรือพิกัด'
    : !row||!fresh(row)?'ยังไม่มีข้อมูลล่าสุด'
    : row.count===0?'ไม่มีข้อมูลจากสถานีตรวจวัดในจังหวัดนี้รอบล่าสุด'
    :'เฉลี่ย 24 ชม. จาก '+row.count+' สถานีในจังหวัด'
  const cells=tiles.map(t=>{
    const r=byId.get(t.id)
    const fill=!valid(r)?'#e7ebf1':r.pm25<15?'#a4eddb':r.pm25<30?'#a7dafa':r.pm25<50?'#ffda91':'#ffafa9'
    return {...t,fill,active:t.id===tile?.id}
  })
  return {cells,matches,title:coords?q:tile?.name||'ค้นหาปลายทาง',value,detail,time}
}
export const legend='PM2.5 (µg/m³)   เขียว <15   ฟ้า 15–<30   ส้ม 30–<50   แดง ≥50   เทา ไม่มีข้อมูล'
