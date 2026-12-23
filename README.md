# Airify GenerationX · AFGX 0.7

[CoreEngine](https://airify.micro4bit.com/engine/) · [User (HostAtom)](https://airify.micro4bit.com/) · [สมัครด้วยชื่อสมมติ](https://airify.micro4bit.com/signup) · [เข้าสู่ระบบ](https://airify.micro4bit.com/login) · [User (Render)](https://airify-generationx.onrender.com/)

เว็บนำร่องเปิดด้วยแผนที่ PM2.5 สาธารณะ ส่วนสมาชิกจึงเข้าหน้า /health เพื่อคำนวณ ADD ในเครื่องผู้ใช้ มี [รายงานการเปลี่ยนแปลง ขอบเขตข้อมูล และวิธีเปิดเว็บทดลอง](docs/WEB-PILOT-03.md)

หลังติดตั้งด้วย `npm ci` ให้รัน `npm run start:pilot` แล้วเปิด [เว็บ](http://127.0.0.1:4200/) หรือ [สมัครบัญชีทดลอง](http://127.0.0.1:4200/signup) ใช้ชื่อสมมติและรหัสทดสอบเท่านั้น บัญชีอยู่ใน RAM ไม่เกิน 24 ชม. และหายได้เมื่อเซิร์ฟเวอร์พักหรือเริ่มใหม่ โหมดนี้ไม่เปิดพอร์ต CoreEngine

## ขอบเขตกรุงเทพฯ และปริมณฑล (รุ่น 0.7)

Grid ข้อมูลจริงขยายจาก 105 เป็น **20,300 ช่อง** ระยะศูนย์กลาง 1 กม. ครอบคลุมกรุงเทพฯ นนทบุรี ปทุมธานี สมุทรปราการ สมุทรสาคร และนครปฐมด้วยกรอบสี่เหลี่ยมบนระนาบ WGS84 เดิม ทั้งหน้า User และ CoreEngine แสดงสถานี Air4Thai เป็นสามเหลี่ยม กดเพื่อดูชื่อ รหัส และค่า PM2.5 ที่วัดจริง ช่องสีเทาไม่มีชุด ABC + Anchor D ที่ใช้ได้ ไม่ประเมินแทนด้วยศูนย์หรือข้อมูลจำลอง

[รายงานการเปลี่ยนแปลง การตรวจสอบ และลำดับ deploy](docs/REGIONAL-GRID-07.md)

## Journey (รุ่น 0.6)

[ข้อกำหนดและเปรียบเทียบกับ Airify รุ่นเดิม](docs/USER-JOURNEY.md)

## แผนที่จริง (รุ่น 0.5)

เว็บ User และ CoreEngine แสดงผลจริงบนแผนที่ OpenStreetMap โดยใช้ WGS84 inverse projection จาก GeographicLib ที่มีอยู่แล้ว และ Web Mercator เฉพาะการวาด ไม่เปลี่ยน IDW, ABC, Anchor D, สูตร ADD หรือสัญญา v2. ชุดจำลองไม่ส่งคำขอแผนที่ ภาพพื้นหลังโหลดจากผู้ให้บริการโดยตรงเฉพาะพื้นที่ที่กำลังแสดงและมีเครดิต ผู้ดูแลต้องเปลี่ยนไปใช้บริการ tiles ที่รองรับโหลดจริงก่อนเปิดให้ 10,000 คนใช้พร้อมกัน ตาม [นโยบาย OSM](https://operations.osmfoundation.org/policies/tiles/).

CoreEngine เปิดหน้าข้อมูลจริงก่อนและใช้กุญแจเดิมสำหรับเข้าถึงผลภายใน เลือกชุดจำลองได้แยกต่างหาก. ค่าเฉลี่ยความคลาดเคลื่อน D บน dashboard เป็นค่าเฉลี่ยต่อช่องในรอบเดียวกัน สถานีและชุดสามเหลี่ยมอาจใช้ซ้ำ จึงไม่ใช่การประเมินความแม่นยำโดยสถานีอิสระ. HostAtom /engine/ ส่งต่อไป Render.

## เปิดสองหน้าที่จุดเดียวกัน

1. เปิด CoreEngine บน Render เลือกจุดประเมินแล้วเปิดชั้นความเข้มข้น เลือกเปิดชุดทดสอบจำลอง 3 จุด หรือเข้าสู่ข้อมูลจริงด้วยสิทธิ์เจ้าของ สถานี A B C ใช้ประมาณ PM2.5 ส่วน D ภายในสามเหลี่ยมใช้ตรวจสอบความคลาดเคลื่อน
2. กด **เปิดหน้า User** เพื่อดูพื้นที่เดียวกัน จากนั้นสมัครหรือเข้าสู่ระบบเพื่อเปิด /health และป้อนน้ำหนัก เวลา และอัตราหายใจก่อนกดคำนวณผล ADD บนอุปกรณ์ ระบบส่งต่อเฉพาะแหล่งข้อมูลและรหัสพื้นที่
3. เจ้าของเปิดข้อมูลจริงแบบอ่านอย่างเดียวด้วยปุ่ม **เปิดข้อมูลจริงสำหรับเจ้าของ** และกุญแจ `AFGX_CORE_VIEW_KEY` ใน Render Environment สิทธิ์นี้แยกจากบัญชีทดลองและมีอายุ 30 นาที ออกจากระบบเมื่อเสร็จ หากไม่มีข้อมูลภายใน 2 ชั่วโมง ระบบจะระงับการแสดงข้อมูลจริงฝั่ง CoreEngine

โหมด `--pilot` เพิ่มหน้า `/engine/` แยกจากเซิร์ฟเวอร์ผู้ดูแลที่พอร์ต 4100 โดยใช้ผลที่คำนวณไว้แล้ว สูตร IDW และ ADD คงเดิม การตั้งกุญแจเป็นตัวเลือก ใช้เลขฐานสิบหกตัวพิมพ์เล็ก 64 ตัวจากตัวสร้างค่าสุ่มที่ปลอดภัย เก็บเฉพาะใน environment ฝั่งเซิร์ฟเวอร์ หากไม่ตั้งจะเปิดได้เฉพาะตัวอย่าง เปลี่ยนกุญแจแล้วเริ่มบริการใหม่เพื่อยกเลิกเซสชันทั้งหมด

## ชุดติดตั้ง HostAtom

[การติดตั้งสำหรับ airify.micro4bit.com การสำรองข้อมูลและการย้อนกลับ](docs/HOSTATOM-031.md) ใช้ PHP สำหรับเว็บและ Scheduled Tasks ของ Plesk สำหรับดึงผลคำนวณร่วมจาก Render

## เริ่มใช้งาน

ใช้ Node.js 22 ขึ้นไปพร้อม npm ติดตั้ง dependency ตามไฟล์ล็อก รันจาก root ของ repo

```sh
git clone https://github.com/Micro4bit/Airify_GenerationX.git
cd Airify_GenerationX
npm ci
npm test
npm run start:demo
```

| เปิดในเบราว์เซอร์ | สิ่งที่ลองได้ |
|---|---|
| [CoreEngine](http://127.0.0.1:4100/) | เลือกจุดทดสอบ ดูสามเหลี่ยม ABC, Anchor D และค่าคลาดเคลื่อน เปิดชั้นความเข้มข้นได้ |
| [User](http://127.0.0.1:4200/) | เลือกจุดเดียวกัน ดู PM2.5 จำลอง (ADD ต้องใช้บัญชีในโหมด pilot หรือ auth) |

ภาพประกอบจากรุ่น 0.2

![CoreEngine](docs/core.png)
![Desktop Web](docs/user-1440.png)

[ดู Mobile Web](docs/user-390.png) · [การเปลี่ยนแปลงรุ่น 0.2](docs/PILOT-02.md) · [งานถัดไปสำหรับ AI Local](docs/LOCAL-002.md)

## ระบบบัญชีในเครื่อง

เปิด Docker แล้วรัน `supabase start` จาก root โดยใช้ Supabase CLI จากนั้นคัดลอก `.env.example` เป็น `.env` หากยังไม่มี ตั้ง `AFGX_AUTH_MODE=supabase`, `SUPABASE_URL=http://127.0.0.1:55321`, `SUPABASE_ANON_KEY` เป็นคีย์สาธารณะจาก `supabase status` และ `SUPABASE_MAIL_CAPTURE_URL=http://127.0.0.1:55324`

รัน `npm run start:auth` แล้วเปิด User ที่ `http://127.0.0.1:4200` อ่านเมลยืนยันและกู้รหัสที่ Mailpit พอร์ต 55324 ผู้ใช้ทั่วไปเข้า CoreEngine ในโหมดบัญชีไม่ได้ ผู้ดูแลสิทธิ์ต้องกำหนดบทบาท `core_operator` ในฐานข้อมูล local

ใช้ `npm run test:supabase` เมื่อต้องการตรวจบัญชี เมล การแยกข้อมูลผู้ใช้ และสิทธิ์ CoreEngine กับบริการ local หากไม่ได้ติดตั้ง CLI ไว้ใน `PATH` ให้ส่ง `SUPABASE_SERVICE_ROLE_KEY` ของระบบ local ให้คำสั่งทดสอบโดยตรง เก็บคีย์นี้ในเครื่องและใช้คีย์สาธารณะสำหรับเว็บกับแอป

## แอป iOS และ Android

ทดสอบด้วย Node.js 24 โครง Expo ใช้ข้อมูลสาธารณะจำลองที่บรรจุในแอป แยก dependency ออกจากเว็บ

```sh
npm ci --prefix apps/mobile
npm run mobile:check
npm run mobile
```

mobile:check ตรวจ TypeScript และ export JavaScript bundle ทั้ง iOS และ Android การติดตั้งบนอุปกรณ์และการลงนามเป็นงานแยก ใช้ npm run demo:export เพื่อสร้าง demo.json ใหม่เมื่อเปลี่ยน fixtures/hour.json

สำหรับโหมดบัญชี ให้ใช้ `apps/mobile/.env.example` ตั้งค่า `apps/mobile/.env` ด้วย URL และคีย์สาธารณะของ Supabase ตัวเดียวกับเว็บ ตั้ง `EXPO_PUBLIC_SNAPSHOT_URL` เป็น URL ของ User API `/api/v1/snapshot` หากต้องการอ่านรอบข้อมูลเดียวกับเว็บ ใช้ native build ที่ลงทะเบียน scheme `airify-generationx` เพื่อรับลิงก์ยืนยันและกู้รหัส บน Android Emulator ใช้ `10.0.2.2` เพื่อเข้าถึงพอร์ตของเครื่องที่รันบริการ

## ทดสอบรอบใหม่

ครั้งแรกระบบสร้าง data/snapshot.json จาก fixtures/hour.json ให้อัตโนมัติ ใช้ผู้เขียนไฟล์เพียงหนึ่งตัว คัดลอกไฟล์ตัวอย่างเป็น data/next.json เปลี่ยน observedAt เป็นชั่วโมงถัดไปและแก้ pm25 แล้วรันในอีก terminal

```sh
node engine/publish.js data/next.json
npm run smoke
```

หลังเขียนไฟล์สำเร็จ server อ่านใหม่ภายในประมาณ 1 วินาที Core ตรวจทุก 60 วินาที ส่วน User กดอัปเดตหรือกลับเข้าหน้าเว็บเพื่อโหลดผล โดย User API มี cache 30 วินาที รัน `npm run smoke` (v1) หรือ `npm run smoke -- --areas` (v2) ได้แยกอิสระเพื่อทดสอบ GET 10,000 ครั้ง โดยทำพร้อมกัน 50 คำขอในเครื่อง

## ขอบเขต

- ตั้ง `AFGX_AIR4THAI=1` ใน environment ก่อนเริ่มโปรเซสเพื่อเปิดการตรวจรอบข้อมูลและการเลือกช่องใกล้ GPS เมื่อมีข้อมูลที่ผ่านเกณฑ์ เมื่อเปิดตัวอ่าน เว็บเริ่มด้วย Air4Thai และระบุแหล่งข้อมูลทุกครั้ง เปิดชุดทดสอบผ่านลิงก์[ข้อมูลจำลอง](https://airify-generationx.onrender.com/?source=simulation)ได้ด้วยตนเอง
- ใช้ IDW กับ 3 สถานีเท่านั้น D อยู่ภายในและมีไว้ตรวจสอบเท่านั้น ผล ADD เป็นสถานการณ์สมมติ
- [สถาปัตยกรรมและรายงานการเปลี่ยนแปลง](docs/BASELINE.md)
- [ข้อตกลงของ AI Local](AGENTS.md) · [งานด้านข้อมูล](docs/LOCAL-001.md) · [Design](DESIGN.md)
- [Scientific & Technical Foundation ฉบับเดิม](docs/SCIENTIFIC_TECHNICAL_FOUNDATION.md) ครอบคลุม IDW, Wind-IDW, ADE, Adaptive Kernel, การตรวจสอบ, ML และ Exposure
- [Source เดิมของ Airify](https://github.com/Micro4bit/Airify/tree/f8a80f355df474e18df83dd6761623a41fb0d532)
