# Airify GenerationX · การติดตั้งบน HostAtom

> อัปเดต 0.7: สำหรับ Grid 20,300 ช่องและสถานี Air4Thai ต้อง build ชุด HostAtom ใหม่ตาม [REGIONAL-GRID-07.md](REGIONAL-GRID-07.md) เนื้อหาด้านล่างเป็นผลทดสอบ/ขั้นตอนของรุ่นเดิม 105 ช่อง


ปลายทางคือ [airify.micro4bit.com](https://airify.micro4bit.com/) เท่านั้น ตรวจหัวข้อเว็บหลังติดตั้งให้เห็น Airify หน้า “ประเมินการรับสัมผัสฝุ่น” และเปิด [healthz](https://airify.micro4bit.com/healthz) เพื่อตรวจว่าส่ง host เป็น hostatom และ snapshotReady เป็น true เอกสารนี้อธิบายวิธีติดตั้ง การเผยแพร่โค้ดบน GitHub แยกจากการสลับเว็บไซต์จริง

## สถานะติดตั้ง 21 ธันวาคม 2569

- เปิดใช้งานจริงแล้วที่ https://airify.micro4bit.com/ ผ่าน Plesk ของ HostAtom รุ่น PHP 8.4.29 ใช้ Git branch `release/hostatom-031` แบบ Manual, deployment directory `/airify-gx-release-031`, Document Root `airify-gx-release-031/public`
- Scheduled Task ใช้ PHP CLI 8.4.29 รัน `airify-gx-release-031/sync.php` ที่ `7,24,44 * * * *` ตามเวลาไทย งาน Run Now ผ่านและตรวจ snapshot 2026-12-21T16:00:00Z
- ตรวจ /healthz ได้ 200, host=hostatom, snapshotReady=true; UI แสดง 105 ช่อง รอบ 23.00 น. ค่า PM2.5 19.09 และ ADD 0.136 ที่ bkk-E6 ด้วยค่าตั้งต้น /gateway.php และ /sync.php ตอบ 404
- เก็บเว็บเดิมไว้ที่ Document Root `airify.micro4bit.com` และ ZIP สำรอง `airify-legacy-before-generationx-20261221.zip` ใน Home directory ที่ไม่ได้เปิดผ่านเว็บ ไม่แก้ฐานข้อมูลเก่าหรือเว็บไซต์ micro4bit.com
- CoreEngine รุ่น 0.4 อยู่บน Render เหมือนเดิม เตรียม patch 0.3.2 ให้ PHP ส่ง JSON ตอบกลับโดยรักษาชนิดข้อมูลเดิม (รวม favorites ว่างเป็น object) และนำการอ่าน #area ของ User 0.4 มาใช้กับ HostAtom แอป Mobile ใช้ API สาธารณะ HostAtom ได้หลังตรวจ readiness ทุกครั้ง
- ยังต้องติดตามงานซิงก์ที่ทำงานเองในชั่วโมงถัดไป บัญชีอยู่ใน RAM ของ Render ตามเงื่อนไขเดิม ยังไม่ได้ทดสอบโหลด 10,000 คน

## สิ่งที่เปลี่ยนจาก 0.3

- เพิ่ม `deploy/hostatom` สำหรับ PHP 8.4 เปิด cURL และ HTTPS พร้อม `scripts/build-hostatom.js` และคำสั่ง `npm run build:hostatom` ใน package.json เพื่อสร้างชุดติดตั้งที่มีเฉพาะไฟล์ที่ใช้จริง เพิ่มการทดสอบใน tests/hostatom.test.js และ tests/hostatom-cache.php
- ใช้หน้าเว็บเดิมจาก apps/user และ apps/shared ปรับเวลารอและการลองยืนยันเซสชันใหม่ใน apps/user/trial.js ให้รองรับการเชื่อมต่อผ่าน PHP และการเริ่มต้นบริการที่หยุดพัก
- Render ทำงานคำนวณเดิมจาก Air4Thai ตัวอ่านใน HostAtom เรียกเฉพาะผลสาธารณะจาก Render ตามเวลา ตรวจเวลารอบ แหล่งข้อมูล หน่วย กรอบพิกัด ค่าฝุ่นและโครงสร้างครบ 105 ช่อง แล้วเขียนไฟล์ใหม่ก่อนสลับด้วย rename ภายใต้ lock หากต้นทางตอบผิด จะเก็บรอบล่าสุดไว้จนข้อมูลมีอายุครบสองชั่วโมง จากนั้น API ตอบ 503 สำหรับข้อมูลจริง ผู้ชมอ่านไฟล์ผลลัพธ์ร่วมและใช้ ETag
- รักษา WGS84, ABC และ Anchor D, IDW และ ADD เดิม ลดคำขอข้อมูลแผนที่จากผู้ชมไป Render ไม่มีการเปลี่ยนความละเอียดหรืออ้างความแม่นยำเพิ่ม ไม่เปิดพอร์ตผู้ดูแล และไม่มีการลบไฟล์เดิมใน repo
- บัญชีทดลองใช้ PHP ส่งต่อคำขอเฉพาะเส้นทางบัญชีไปยัง Render ผ่าน HTTPS ตรวจ Origin และแยกคุกกี้ตามโดเมน เมื่อย้ายโดเมนต้องเข้าระบบอีกครั้ง ใช้ชื่อสมมติและรหัสทดลองเท่านั้น บัญชีใน RAM อายุมากสุด 24 ชม. เซสชันมากสุด 2 ชม. อาจหายก่อนเมื่อบริการเริ่มใหม่ โฮสต์เป็นทางออกเดียวจึงอาจใช้โควตาคำขอบัญชีร่วมกัน ยังไม่มีฐานข้อมูลถาวร
- ไม่มีการแก้ DNS ของ micro4bit.com อีเมล ฐานข้อมูล ระบบอื่น หรือโค้ด native ในรุ่นนี้

## ขั้นตอนติดตั้งแบบย้อนกลับได้

1. ใน Plesk เลือก airify.micro4bit.com ตรวจ Document Root จริงจาก Hosting Settings บันทึกค่าเดิมและสำรองไฟล์ของเว็บนี้ก่อนเปลี่ยน ระวังอย่าเก็บไฟล์สำรองในโฟลเดอร์สาธารณะ ตรวจว่ามีผู้ใช้ API เดิมหรือ scheduled task อื่นที่ต้องย้ายหรือไม่ แยกชุดเก่าไว้เพื่อย้อนกลับ
2. เตรียมโฟลเดอร์ใหม่ในพื้นที่ subscription ข้างโฟลเดอร์เว็บเดิม เช่น `airify-gx-031` ห้ามวางใน Document Root ของเว็บไซต์ใด อัปโหลด ZIP แล้วแตกในโฟลเดอร์แม่ด้วย Files หรือใช้ Plesk Git แบบ manual กับ repo [Micro4bit/Airify_GenerationX](https://github.com/Micro4bit/Airify_GenerationX.git) โดยใช้สาขา `release/hostatom-031` ลงโฟลเดอร์ใหม่ที่ว่างเท่านั้น ตรวจว่าระดับนี้มี gateway.php, sync.php, web.html และโฟลเดอร์ public ซึ่งมีไฟล์ .htaccess
3. เปิด PHP 8.4 และ cURL สำหรับเว็บไซต์นี้ ใช้ Apache ที่รองรับการ rewrite ด้วย .htaccess และเปิด HTTPS ด้วยใบรับรองโดเมนนี้ ถ้าใช้ nginx เพียงตัวเดียวให้กำหนดการส่งเส้นทางเข้าหน้า index.php เทียบเท่าก่อนสลับ
4. เพิ่ม Scheduled Task แบบ Run a PHP script เลือก `airify-gx-031/sync.php` จากตัวเลือกไฟล์ของบัญชี ใช้ PHP 8.4 เลือก Cron style `7,24,44 * * * *` และ Run Now หนึ่งครั้ง หากรอบนี้ครบแล้ว งานในนาที 24 และ 44 จะจบโดยไม่เรียก Render ซ้ำ หากไม่สำเร็จให้ตรวจ PHP cURL การเชื่อมต่อ HTTPS สิทธิ์เขียน state และสถานะ [Render](https://airify-generationx.onrender.com/api/v2/status) ก่อนดำเนินการต่อ
5. ตรวจว่ามี state/air4thai.json และเวลาใกล้ปัจจุบัน เปลี่ยน Document Root ของ airify.micro4bit.com ไปยัง `airify-gx-031/public` เท่านั้น ห้ามเปิดทั้งโฟลเดอร์แพ็กเกจให้สาธารณะเข้าถึง เปิด redirect ไป HTTPS ที่ Plesk ตรวจหน้าแรก /healthz, /api/v2/status, /api/v2/areas?source=air4thai, /signup, /login และ /account ทดสอบด้วยบัญชีสมมติ บันทึกและลบพื้นที่โปรด ออกและเข้าใหม่ ทดสอบจากเครื่องที่ใช้เว็บเดิมด้วย
6. ตรวจ /api/v1/core/mode, /gateway.php และ /state/air4thai.json ต้องอ่านไม่ได้ ตรวจรอบถัดไปเพื่อยืนยันว่าการตั้งเวลาทำงานจริง หากมีปัญหาสำคัญ คืนค่า Document Root เดิม และปิดเฉพาะ Scheduled Task ของ GenerationX ห้ามลบชุดเดิม

## ทดสอบและสร้างจากซอร์ส

ใช้ Node.js 24 และ PHP 8.4 ในเครื่องทดสอบ ให้มี PHP อยู่ใน PATH หรือตั้ง PHP_BIN เป็นพาธของ PHP CLI เพื่อรันการทดสอบ PHP ให้ครบ

```sh
npm ci
npm test
npm run build:hostatom
```

คำสั่ง build สร้าง dist/airify-gx-031 ใช้ไดเรกทอรีใหม่เสมอ ไม่เขียนทับโฟลเดอร์เดิม สร้าง ZIP ก่อนรัน sync.php เพื่อไม่ให้ข้อมูลชั่วคราวติดไปกับชุดติดตั้ง เปิดใช้งานจริงเฉพาะ public

อ้างอิง [Scheduled Tasks ของ HostAtom](https://kb.hostatom.com/content/8943/) และ [ตัวจัดการไฟล์ Plesk](https://docs.plesk.com/en/reseller-documentation/website-management/website-content/uploading-content-with-file-manager/)

## ผลตรวจก่อนติดตั้ง วันที่ 21 ธันวาคม 2569

- ใช้ PHP 8.4 CLI และ cURL ในเครื่องทดสอบ เรียก sync.php ผ่าน HTTPS กับ Render ได้รอบเวลาไทย 22.00 น. ครบ 105 ช่อง และทดสอบ ETag ได้ 304
- ทดสอบสมัคร อ่านเซสชัน บันทึกพื้นที่โปรด ออกจากระบบ เข้าซ้ำและลบพื้นที่ผ่าน PHP ไปยัง Render จริงด้วยชื่อสมมติ คำขอจาก Origin อื่นได้ 403
- ทดสอบ Chromium ด้วยการจำลองการส่งต่อ HTTPS เข้า PHP ที่รันในเครื่อง ผ่านที่ความกว้าง 320, 390, 768 และ 1,440 พิกเซล ตรวจการเปลี่ยนข้อมูลจริงกับข้อมูลจำลอง ลงทะเบียน โหลดหน้าซ้ำ และออกจากระบบ
- npm test ผ่าน 32 รายการเมื่อกำหนด PHP_BIN ครบ ทดสอบ parser ของ PHP ทั้งสี่ไฟล์ผ่าน ผลนี้ยังไม่ยืนยันการทำงานของ .htaccess, สิทธิ์ไฟล์, HTTPS และ Scheduled Tasks บนเครื่อง HostAtom จริง
