# Airify · HostAtom

The public site uses `apps/landing` for /, /login and /signup and `apps/dashboard` for /health and /account. Run `npm ci` then `npm run build:hostatom` into a new release directory. The PHP entry point is public/index.php. The separate Node service provides prepared CoreEngine snapshots. The older Horizon UI below is retained for compatibility with the Node service.

Keep the MariaDB configuration file .airify-gx-db.php in the private parent of the release folder, outside Git and the document root. It returns an array with host, db, user and password. Run PHP CLI install.php once for each database and sync.php on the existing schedule. Verify healthz, the station cache and email delivery. Use PHP 8.4 with pdo_mysql, curl and mail. Registration requires email OTP. Session cookies require HTTPS. Timeline values stay in session storage. Consent and withdrawal events are stored per account.

# Airify GenerationX · เว็บ 0.9 · Horizon

[คู่มือตั้งค่า Google, SMS และโฮสต์](docs/WEB-08-SETUP-TH.md) · [เส้นทางผู้ใช้](docs/USER-JOURNEY.md) · [หลักการคำนวณ](docs/BASELINE.md)

หน้าแรกแสดง OpenStreetMap ผ่าน Leaflet พร้อมกริดจาก CoreEngine เลือก “ประเทศไทย” เพื่อดูแผนผังหกเหลี่ยม 77 จังหวัด ผู้ใช้ดู PM2.5 ได้โดยไม่ต้องมีบัญชี เปิดเลือกเฉพาะกรุงเทพมหานคร นนทบุรี ปทุมธานี นครปฐม สมุทรปราการ และสมุทรสาคร เมื่อเลือกจังหวัดจะแสดงช่องระยะศูนย์กลาง 1 กม. พร้อมสถานี ▲ ที่มีข้อมูลในรอบนั้น

CoreEngine เตรียมค่าจาก Air4Thai เป็นรายชั่วโมง หน้าเว็บอ่านข้อมูลที่เตรียมไว้และแยกค่าจากสถานีออกจากค่าประมาณในช่อง สมาชิกจึงเข้าหน้า `/health` เพื่อคำนวณ ADD บนอุปกรณ์ของตนเอง สิทธิ์ดู `/engine/` แยกจากบัญชีสมาชิก

## เริ่มเว็บ

ใช้ Node.js 22 ขึ้นไปและรันจาก root ของ repo

```sh
npm ci
npm test
npm start
```

เปิด [เว็บในเครื่อง](http://127.0.0.1:4200/) หากยังไม่มี Supabase เว็บจะปิดการยืนยันบัญชีไว้ ถ้า Air4Thai ไม่มีรอบที่ใช้ได้ ระบบจะแสดงสถานะข้อมูลและเว้นค่า ไม่มีข้อมูลตัวอย่างปะปนกับเว็บสาธารณะ คำสั่งเดิม `npm run start:pilot` เริ่มเว็บเดียวกับ `npm start` เพื่อรองรับการตั้งค่าโฮสต์เดิม

ใช้ `npm run start:demo` สำหรับตรวจชุดข้อมูลออฟไลน์ที่ [CoreEngine ในเครื่อง](http://127.0.0.1:4100/) และ API ภายในเครื่องเท่านั้น รายงานรุ่นเก่าใน docs เก็บไว้เป็นประวัติ ใช้คู่มือ 0.8 สำหรับการตั้งค่าบัญชีและโฮสต์ โดยรุ่นนี้สร้างชุด HostAtom ที่ `dist/airify-gx-09` และต้องอนุญาตภาพจาก `https://tile.openstreetmap.org`

## ระบบบัญชีในเครื่อง

เปิด Docker แล้วรัน `supabase start` จาก root โดยใช้ Supabase CLI จากนั้นคัดลอก `.env.example` เป็น `.env` หากยังไม่มี ตั้ง `AFGX_AUTH_MODE=supabase`, `SUPABASE_URL=http://127.0.0.1:55321`, `SUPABASE_ANON_KEY` เป็นคีย์สาธารณะจาก `supabase status` และ `SUPABASE_MAIL_CAPTURE_URL=http://127.0.0.1:55324`

รัน `npm run start:auth` แล้วเปิด User ที่ `http://127.0.0.1:4200` อ่านเมลยืนยันและกู้รหัสที่ Mailpit พอร์ต 55324 ผู้ใช้ทั่วไปเข้า CoreEngine ในโหมดบัญชีไม่ได้ ผู้ดูแลสิทธิ์ต้องกำหนดบทบาท `core_operator` ในฐานข้อมูล local

ใช้ `npm run test:supabase` เมื่อต้องการตรวจบัญชี เมล การแยกข้อมูลผู้ใช้ และสิทธิ์ CoreEngine กับบริการ local หากไม่ได้ติดตั้ง CLI ไว้ใน `PATH` ให้ส่ง `SUPABASE_SERVICE_ROLE_KEY` ของระบบ local ให้คำสั่งทดสอบโดยตรง เก็บคีย์นี้ในเครื่องและใช้คีย์สาธารณะสำหรับเว็บกับแอป

## แอป iOS และ Android

**[คำสั่งรับช่วงงาน Native สำหรับ AI Local · AFGX-005](docs/AFGX-005-Mobile-Horizon.md)**

แอป Expo ใน `apps/mobile` รุ่น 0.2.0 ใช้ข้อมูลจำลองและแยก dependency จากเว็บ Horizon 0.9 ใช้ Node.js 24 สำหรับชุดคำสั่งด้านล่าง โฟลเดอร์ `prototypes/airify-horizon` เก็บต้นแบบ UI เดิมไว้ดูประกอบเท่านั้น ห้ามนำข้อมูล โลโก้ หรือระบบบัญชีตัวอย่างไปใช้ในรุ่นเผยแพร่

```sh
npm ci --prefix apps/mobile
npm run mobile:check
npm run mobile
```

mobile:check ตรวจ TypeScript และ export JavaScript bundle ทั้ง iOS และ Android การติดตั้งบนอุปกรณ์และการลงนามเป็นงานแยก ใช้ npm run demo:export เพื่อสร้าง demo.json ใหม่เมื่อเปลี่ยน fixtures/hour.json

สำหรับโหมดบัญชี ให้ใช้ `apps/mobile/.env.example` ตั้งค่า `apps/mobile/.env` ด้วย URL และคีย์สาธารณะของ Supabase ตัวเดียวกับเว็บ ใช้ `EXPO_PUBLIC_SNAPSHOT_URL` เฉพาะกับ `/api/v1/snapshot` จำลองในเครื่อง Production ปิด v1 แล้ว การใช้ข้อมูลจริงจาก `/api/v2/areas?source=air4thai` ต้องเปลี่ยนตัวอ่านข้อมูลแอปตาม AFGX-005 ก่อน ใช้ native build ที่ลงทะเบียน scheme `airify-generationx` เพื่อรับลิงก์ยืนยันและกู้รหัส บน Android Emulator ใช้ `10.0.2.2` เพื่อเข้าถึงพอร์ตของเครื่องที่รันบริการ

## เอกสารวิศวกรรม

- [สถาปัตยกรรมและรายงานการเปลี่ยนแปลง](docs/BASELINE.md)
- [ข้อตกลงของ AI Local](AGENTS.md) · [งานด้านข้อมูล](docs/LOCAL-001.md) · [Design](DESIGN.md)
- [Scientific & Technical Foundation ฉบับเดิม](docs/SCIENTIFIC_TECHNICAL_FOUNDATION.md) ครอบคลุม IDW, Wind-IDW, ADE, Adaptive Kernel, การตรวจสอบ, ML และ Exposure
- [Source เดิมของ Airify](https://github.com/Micro4bit/Airify/tree/f8a80f355df474e18df83dd6761623a41fb0d532)
