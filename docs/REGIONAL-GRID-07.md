# AFGX 0.7 · Regional hexagon & Air4Thai stations

## เปลี่ยนพฤติกรรม

- ขยายจากกรอบ 10 × 8 กม. (105 ช่อง) เป็น 140 แถว × 145 ช่อง = 20,300 ช่อง โดยไม่เปลี่ยน origin หรือระยะศูนย์กลาง 1,000 เมตรบน WGS84 azimuthal equidistant plane. เก็บรหัสช่องเดิม 105 ช่อง เช่น bkk-E6 เพื่อไม่ทำลาย favorite/hash เดิม; ช่องใหม่ใช้รหัสแถว/คอลัมน์แบบ signed.
- พื้นที่เป้าหมาย: กรุงเทพมหานคร นนทบุรี ปทุมธานี สมุทรปราการ สมุทรสาคร และนครปฐม. กรอบโดยประมาณ 13.218–14.307° N, 99.736–101.072° E (มุมบนระนาบ ไม่ใช่เส้นเขตจังหวัดแบบ GIS). ครอบคลุมทั้ง 6 จังหวัดด้วยขอบเผื่อ; รวมพื้นที่ข้างเคียงและน้ำบางส่วน ไม่ clip ตามขอบจังหวัด. ขอบเขตตรวจเทียบกับ [ข้อมูลขอบเขตภูมิภาค](https://github.com/Immortal-Protocols/lastbook/blob/main/docs/REGIONS-TH.md), [นครปฐม](https://gisgp.com/boundaries/thailand/nakhon-pathom) และ [สมุทรสาคร](https://commons.wikimedia.org/wiki/File:Thailand_Samut_Sakhon_location_map.svg). ยังไม่ได้ตรวจเทียบ shapefile ทางราชการแบบละเอียด.
- สถานีจริงมาจาก Air4Thai; ขยายพื้นที่ ingest เป็นกรอบ Grid + buffer 25 กม. เพื่อให้สถานีรอบนอกช่วยคำนวณได้. ใช้เฉพาะสถานีที่พิกัด/ค่า/เวลา/หน่วยผ่านเกณฑ์และอยู่ในรอบเดียวกัน; ไม่รวมข้อมูลเก่าหรือจำลอง. จำกัดสูงสุด 120 สถานีต่อรอบตามระบบเดิม.
- User และ CoreEngine แสดงสถานีเป็นสามเหลี่ยมที่กดหรือใช้แป้นพิมพ์เพื่อดูค่าที่สถานีวัด; CoreEngine แสดง ABC ที่เลือกและ D รูปข้าวหลามตัด. Grid ภูมิภาคแสดงทั้งช่องที่มีค่าและช่องที่ไม่มีข้อมูล (สีเทา). ค่าของ D ไม่ถูกนำมาประมาณ. ไม่แก้สูตร IDW/ADD, ความสด, สิทธิ์ CoreEngine หรือ schema v1.
- Public v2 เพิ่มเฉพาะ `stations: [{id,name,lat,lon,pm25}]` ใน Air4Thai snapshot. ไม่เปิดเผย ABC/D, predicted/error, session หรือข้อมูลผู้ใช้. Simulation/v1 ยังคง schema เดิม. เก็บ cache ต่อรอบ ไม่ประมวลผลต่อคำขอ.
- ลดภาระด้วยการตัดจุด/anchor บนหรือนอก convex hull ก่อนค้นสามเหลี่ยม (ไม่เปลี่ยนผลที่เป็นไปได้); รวม hex ตามระดับสีสูงสุด 13 SVG paths และ cache geometry ระหว่างเลือกจุด. Render gzip ทั้ง public/private snapshot ล่วงหน้าต่อรอบ พร้อม ETag ตาม representation. PHP gateway รับ payload regional ได้ไม่เกิน 8 MiB แต่ขีดจำกัดบัญชีเดิม 128 KiB ไม่เปลี่ยน.

## ไฟล์และผลกระทบ

| ไฟล์ | รายละเอียด |
|---|---|
| engine/areas.js, engine/air4thai.js, engine/core.js | Grid, ingestion, station metadata, safe hull rejection |
| apps/shared/areas.js, basemap.js, style.css | Regional contract, grouped map layers, keyboard/click stations, zoom |
| apps/user/app.js, index.html; apps/core/app.js, index.html | Regional view and station readings; preserve auth/journey |
| services/area-cache.js, engine-view.js, server.js | Shared compressed snapshot, no per-viewer compute |
| deploy/hostatom/gateway.php, sync.php, public/.htaccess | Validate complete regional snapshot, same-hour legacy migration, optional Apache compression |
| tests/web-pilot.test.js, journey.browser.py, hostatom.test.js, hostatom-cache.php | Regression tests for expanded area and both web views |
| README.md, docs/HOSTATOM-031.md | Documentation |

ไม่มีไฟล์เดิมถูกลบ. Mobile native ใช้ v1 เดิม ไม่ได้เปลี่ยนในงานนี้.

## ทดสอบและข้อจำกัด

- `npm ci`; `npm test` และ `PHP_BIN=... npm test` (PHP WebAssembly CLI ในสภาพแวดล้อมนี้). ทดสอบ regional 20,300 ช่อง, legacy IDs, ระยะศูนย์กลาง, WGS84 round trip, ตัวอย่างขอบพื้นที่ 6 จังหวัด, station ingest, public schema, held-out D, cache/gzip/304 และ PHP publish/reject.
- `CHROMIUM_PATH=/tmp/chromium python tests/journey.browser.py` ใช้ Chromium headless กับ fixture และ map tiles จำลอง: ตรวจ User, station markers, resize 4 ขนาด, sign-up / ADD, logout, CoreEngine authorization และ ABC/D รวมถึงสถานีเมื่อเลือกช่องไม่มีข้อมูล.
- Benchmark synthetic 30/60/120 สถานี: regional compute + public serialization ประมาณ 378/540/1,297 ms ในเครื่องทดสอบนี้; raw 3.51–3.53 MB, gzip 0.59–0.64 MB; sample เปรียบเทียบผล hull optimization กับ estimate เดิมตรงกัน. ไม่ใช่ benchmark บน Render/HostAtom จริงหรือหลักฐานรองรับ 10,000 concurrent users.
- `npm run air4thai` ต้นทางตอบ HTTP 503 จากสภาพแวดล้อมทดสอบ จึงยังไม่มีหลักฐานจำนวนสถานี/ช่องที่คำนวณได้จริงรอบปัจจุบัน. ผลที่ใช้ใน test เป็น fixture ไม่ใช่การวัดจริง. ข้อมูลที่ไม่มีสามเหลี่ยมที่ถูกต้องยัง unavailable. ห้าม extrapolate เพื่อเติมพื้นที่สีเทา.

## Deploy

Deploy Render จาก commit 0.7 และเปิด AFGX_AIR4THAI ตามเดิม; build HostAtom ใหม่ใน path ว่างด้วย `npm run build:hostatom -- dist/airify-gx-07`. ติดตั้งทั้ง web root และ gateway/sync คู่กันตามขั้นตอนเดิมใน HOSTATOM-031. Gateway ใหม่อ่าน snapshot 105 ช่องได้ระหว่างรอ Render และยอมแทน snapshot legacy ด้วย regional schema ในชั่วโมงเดียวกัน. สำรองชุดเดิมก่อนสลับ root และ cron; ไม่วาง gateway/state ไว้ใน public. หลัง sync ตรวจ /api/v2/areas?source=air4thai ว่ามี 20,300 results และ stations, /healthz, เปิดแผนที่ User และ CoreEngine, ลองสถานี/ช่องไม่มีข้อมูล และตรวจ 304. ห้ามอ้างว่า production อัปเดตจนตรวจ URL จริงแล้ว.
