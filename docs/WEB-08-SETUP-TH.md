# ตั้งค่า Airify Web 0.8

คู่มือนี้ใช้กับเว็บ User และ CoreEngine บน Node/Render และชุด PHP ของ HostAtom ส่วนแอป Expo แยกจากการเปลี่ยนแปลงนี้ เมื่อยังไม่มีโปรเจกต์ Supabase ให้เว้นค่าทั้งสองตัวไว้ ระบบปิดปุ่มยืนยันตัวตนและยังแสดงแผนผังประเทศได้

## 1. สร้างโครงการของ Airify เมื่อพร้อม

สร้างโครงการใหม่ที่ [Supabase Dashboard](https://supabase.com/dashboard) แยกจาก CentralWork เก็บ Project URL และ Publishable key ของโครงการเดียวกัน บัญชีชั่วคราวในหน่วยความจำของเว็บรุ่นเก่าไม่ได้ย้ายมา ผู้ใช้ต้องสมัครใหม่

ใน Authentication → URL Configuration ตั้ง Site URL เป็น `https://airify.micro4bit.com` และเพิ่ม Redirect URLs ให้ตรงกับที่ใช้งาน

```text
https://airify.micro4bit.com/auth/callback
https://airify.micro4bit.com/auth/confirm
https://airify.micro4bit.com/auth/recovery
```

ถ้าเปิดหน้า User ที่ `https://airify-generationx.onrender.com` หรือ `http://127.0.0.1:4200` ด้วย ให้เพิ่ม URL ทั้งสามเส้นทางสำหรับแต่ละ origin ที่ใช้จริง หลีกเลี่ยง wildcard ใช้เบราว์เซอร์และโดเมนเดิมตอนกลับจากผู้ให้บริการเพื่อให้ PKCE ทำงาน

## 2. Google

1. เปิด Google ใน Authentication → Providers ของ Supabase แล้วคัดลอก Callback URL ของโครงการ ปกติเป็น `https://<project-ref>.supabase.co/auth/v1/callback`
2. ใน [Google Cloud](https://console.cloud.google.com/) ตั้งค่า Google Auth Platform สำหรับ Airify ระบุชื่อ แอป โดเมน ช่องทางติดต่อ และผู้ใช้ที่อนุญาต สร้าง OAuth Client ประเภท Web application
3. ใส่ origin ของเว็บ เช่น `https://airify.micro4bit.com` ใน Authorized JavaScript origins และใส่ Callback URL ที่คัดลอกจาก Supabase ใน Authorized redirect URIs เส้นทาง `/auth/callback` ของ Airify ใช้รับผลจาก Supabase อีกทอดหนึ่ง
4. กรอก Client ID และ Client secret ใน Google provider ของ Supabase เปิดใช้งานและบันทึก ตรวจสถานะการเผยแพร่และข้อกำหนดของ Google ก่อนเปิดให้บุคคลทั่วไป
5. การใช้ Google ครั้งแรกสามารถสร้างสมาชิกเมื่อเปิดรับสมัครใน Supabase เว็บแลกรหัสด้วย PKCE และตรวจบัญชีด้วย `getUser()` ก่อนเปิดหน้าสมาชิก

## 3. มือถือไทยและอีเมล

- เปิด Phone ใน Authentication → Providers เชื่อมผู้ให้บริการ SMS ที่รองรับการส่งในไทย เช่น Twilio ตั้งค่าผู้ส่งและข้อมูลลับที่ผู้ให้บริการกำหนดใน Supabase ตรวจสิทธิ์ส่งไปไทยและงบประมาณก่อนเปิดใช้งาน
- เปิดรับสมัครและยืนยันเบอร์ ตั้งข้อความ SMS ให้มี `{{ .Code }}` ตรวจอายุรหัสและจำกัดจำนวนคำขอที่ Supabase และผู้ให้บริการ การเว้น 60 วินาทีในหน้าเว็บเป็นเพียงการช่วยผู้ใช้ ตั้งวงเงินและติดตามค่าใช้จ่ายแยกด้วย
- หน้า `/signup` ให้สร้างบัญชีได้ ส่วน `/login` ใช้ `shouldCreateUser: false` ให้สมัครก่อน รองรับเบอร์ขึ้นต้น 06, 08, 09 จำนวน 10 หลัก หรือรูปแบบ +66 และส่งรหัสผ่าน SMS
- หากใช้ทางเลือกอีเมล เปิด Email provider และยืนยันอีเมล ตั้ง SMTP สำหรับส่งจริง ตรวจเทมเพลตยืนยันบัญชีและกู้รหัสผ่านด้วยลิงก์ที่ Supabase สร้าง
- ช่องโปรดเก็บใน `user_metadata.airify_area` เก็บเฉพาะรหัสช่อง ห้ามใช้ metadata ที่ผู้ใช้เขียนได้เป็นตัวกำหนดสิทธิ์ผู้ดูแล ฟังก์ชันเว็บชุดนี้ไม่ต้องสร้างตารางใหม่

อ้างอิง [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Phone](https://supabase.com/docs/guides/auth/phone-login) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

## 4. ตั้งค่าบนโฮสต์

กำหนดสองค่านี้ให้ตรงกันในทุกโฮสต์ที่เปิดหน้า User แทนที่ข้อความตัวอย่างก่อนใช้งาน หรือเว้นว่างทั้งคู่หากยังไม่พร้อม

```dotenv
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_<publishable-key>
```

เว็บส่งสองค่านี้ให้เบราว์เซอร์ ห้ามใส่ service_role, sb_secret, Google Client secret, กุญแจ CoreEngine หรือข้อมูลลับของผู้ส่ง SMS ที่นี่ ห้าม commit ไฟล์ .env และห้ามบันทึก OTP หรือ access token ใน log

### Render / Node.js

1. ใช้ Node.js 22 ขึ้นไป ตั้ง Build command เป็น `npm ci` และ Start command เป็น `npm start` ตั้งค่าทั้งสองใน Environment ของบริการ Airify แล้วเริ่มบริการใหม่ ในเครื่องใช้ไฟล์ .env ที่ root สำหรับ URL และ publishable key ได้
2. ตั้ง `AFGX_AIR4THAI=1` ใน environment ของโปรเซสสำหรับดึงข้อมูลรายชั่วโมง หากต้องปิดให้ใช้ 0
3. สำหรับ `/engine/` ใช้ `AFGX_CORE_VIEW_KEY` แยกใน Environment ของ Node เท่านั้น ใช้กุญแจสุ่มเลขฐานสิบหกตัวพิมพ์เล็ก 64 ตัว เช่น สร้างในเครื่องที่เชื่อถือได้ด้วย `openssl rand -hex 32` เก็บในตัวจัดการรหัสลับ เซสชันดูข้อมูลมีอายุ 30 นาที
4. ตรวจ Render ก่อนเปลี่ยนเว็บ HostAtom เพราะตัวซิงก์ต้องอ่านข้อมูลจาก Render

### HostAtom / Plesk

1. รัน `npm ci` แล้ว `npm run build:hostatom -- dist/airify-gx-08` ใช้โฟลเดอร์ปลายทางใหม่ทุกครั้ง อัปโหลดทั้งชุดไปยังไดเรกทอรีรุ่นใหม่ผ่าน Plesk และเก็บรุ่นเก่าไว้สำหรับย้อนกลับ
2. ใช้ PHP 8.4 พร้อม cURL, HTTPS และการเขียนเส้นทางตาม `public/.htaccess` ส่งค่า SUPABASE ทั้งสองให้ PHP ของโดเมนผ่าน environment ที่ `getenv()` อ่านได้ หากแผงควบคุมตั้งค่าไม่ได้ให้ผู้ดูแลโฮสต์ตั้งที่ PHP-FPM ของโดเมน การตั้งค่าที่ Render อย่างเดียวไม่ส่งมาถึง PHP
3. รัน `php /absolute/path/airify-gx-08/sync.php` ผ่าน CLI โดยเปลี่ยน path ให้ตรงกับเครื่องจริง ตรวจว่าข้อมูลผ่านการตรวจสอบ แล้วตั้ง Scheduled Task ทุก 5 นาทีให้รันไฟล์เดียวกัน ใช้สิทธิ์ที่สร้างและเขียน state ได้ พร้อมให้ PHP ของเว็บไซต์อ่านไฟล์แคชได้
4. ชี้ document root ของ airify.micro4bit.com ไปที่ `airify-gx-08/public` เท่านั้น ให้ state, gateway.php, sync.php และ web.html อยู่นอก public ตรวจ HTTPS และ callback ก่อนสลับผู้ใช้งาน หากมีปัญหาให้ชี้กลับรุ่นเดิมและคืนงานซิงก์เดิม

## 5. ตรวจรับก่อนเปิดบริการ

- ตรวจ `/api/v1/auth/config` ที่แต่ละ origin ต้องได้ mode เป็น supabase และ configured เป็น true เมื่อตั้งค่าแล้ว ฟิลด์ supabaseAnonKey เป็นชื่อเดิมของฟิลด์ที่ส่ง publishable key ค่านี้บอกว่ารูปแบบการตั้งค่าผ่านเท่านั้น
- ตรวจ `/healthz` และ `/api/v2/status` ดู snapshotReady และ observedAt แล้วเปิด `/api/v2/areas?source=air4thai` ดูเวลารอบและ stations ยืนยันว่าข้อมูลมีอายุน้อยกว่า 2 ชั่วโมง
- เปิดหน้าต่างส่วนตัว เลือกกรุงเทพฯ กด ▲ เทียบรหัสและค่า PM2.5 กับรอบเดียวกัน เปิดจังหวัดนอกเขตไม่ได้ ลิงก์ช่องนอกเขตต้องไม่เปิดค่าประเมิน
- ใช้บัญชีที่ได้รับอนุญาตตรวจ Google ทั้งยินยอมและยกเลิก ตรวจสมัครด้วยเบอร์จริง ยืนยัน SMS ลองรหัสผิดและหมดอายุ ออกจากระบบแล้วเข้าซ้ำ ตรวจว่าบัญชีทั่วไปเปิดข้อมูล `/engine/live` ไม่ได้ และดูว่า `/health` กลับไปหน้าเข้าสู่ระบบหลังออก
- ตรวจอีเมล การกู้รหัส และการบันทึกช่องโปรดแยกตามผู้ใช้ การทดสอบในโค้ดใช้ตัวตอบแทนผู้ให้บริการ จึงยังต้องตรวจการส่งจริงเมื่อเปิดระบบ

## 6. ขอบเขตและผลตรวจรุ่น 0.8

- เพิ่ม `apps/shared/thailand.js` สำหรับผัง 77 จังหวัดตามแนวคิด [Hex Map ด้วย Tableau](https://medium.com/@pichitchai.pim/สร้าง-hex-map-ประเทศไทย-ด้วย-tableau-4576520f617e) และ `apps/shared/metro.js` สำหรับตรวจจุดในเขตด้วย [Natural Earth Admin 1 1:10m](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) รุ่น 5.1.1 ข้อมูลสาธารณสมบัติ เส้นขอบเป็นค่าประมาณและอาจคลาดเคลื่อนใกล้รอยต่อ แผนผังประเทศใช้ตำแหน่งแสดงผลที่กำหนดเอง
- แก้ `engine/areas.js`, `apps/shared/{areas,basemap}.js` และหน้า User/Core ให้หยุดโหลดแผนที่พื้นหลัง จากกรอบเดิม 20,300 ช่อง เก็บโครงสร้างการส่งข้อมูลเดิม มี 8,639 ศูนย์กลางอยู่ในพื้นที่ให้บริการ กทม. 1,811 สมุทรปราการ 1,037 นนทบุรี 680 ปทุมธานี 1,707 นครปฐม 2,433 สมุทรสาคร 971 ช่องนอกเขตเป็น unavailable และ PM2.5 เป็น null
- ระยะศูนย์กลาง 1 กม. คงการฉาย WGS84 และ IDW-3 โดย D อยู่ภายใน ABC เลือก D ใกล้จุดประเมินและกันออกจากการประมาณ สถานีขอบเขตภายนอกอาจช่วยคำนวณใน CoreEngine ค่าเฉลี่ยที่หน้าแรกคิดเฉพาะช่องที่มีผลในรอบนั้น จำนวนช่องที่เปิดใช้งานไม่ได้รับประกันความครอบคลุมของสถานีหรือความแม่นยำ คำนวณล่วงหน้าเฉพาะพื้นที่บริการ แคชและส่งผลเดิมร่วมกัน ไม่มีการวัดโหลดพร้อมกัน 10,000 คนในรอบนี้
- แก้ `server.js`, `services/engine-view.js`, `apps/user/account.js`, `.env.example`, package และ lockfile, ตัวสร้างชุด HostAtom และ PHP gateway ให้ใช้ Supabase SDK และปิดเส้นทางบัญชีชั่วคราวและข้อมูลจำลองใน production แก้ README และ USER-JOURNEY ไม่มีการลบไฟล์ ไม่เปลี่ยนแอป native
- เพิ่ม `tests/country.test.js` ปรับการตรวจแผนที่ HostAtom และเส้นทางเบราว์เซอร์ ตรวจด้วย Node 24, PHP ผ่าน php-wasm-cli และ Chromium ผ่าน Playwright ผล `npm ci` สำเร็จ `npm test` ผ่าน 39 รายการเมื่อกำหนด PHP_BIN, `python tests/journey.browser.py` ผ่านที่ความกว้าง 320, 390, 768 และ 1440 px ใช้ CHROMIUM_PATH เมื่อไม่มี Chromium เริ่มต้น ตรวจ Google PKCE และ SMS ด้วยการดักคำขอในชุดทดสอบ ไม่ได้ส่ง SMS จริง
- `npm run build:hostatom` สำเร็จ และ `php -l deploy/hostatom/public/index.php` ผ่าน คำสั่ง `npm run air4thai` ได้ HTTP 503 จากสภาพแวดล้อมที่ตรวจ จึงยังยืนยันข้อมูลสดไม่ได้ ไม่มีการสร้าง Supabase หรืออัปโหลดชุด PHP จากการทดสอบนี้
