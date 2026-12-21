# AFGX-002 · รายงานส่งตรวจ

Base SHA `7d4315426564ec8a28af24c34df5d849d606ea9e` บน `main` · Node.js 24.18.0 · ทดสอบบนเครื่องเจ้าของโครงการกับ Supabase Local และ Mailpit · ส่งเป็น working tree และ patch สำหรับตรวจในเครื่อง

## พฤติกรรมก่อนและหลัง

- **บัญชี** จากหน้า demo เปิดได้ทันทีเป็นระบบสองโหมด โหมด demo ใช้ออฟไลน์ ส่วนโหมดบัญชีใช้ Supabase ตัวเดียวกันสำหรับสมัคร ยืนยันอีเมล เข้าสู่ระบบ คืนเซสชัน ขอและตั้งรหัสใหม่ และออกจากระบบ แอปเก็บเซสชันผ่าน SecureStore และตรวจปลายทางของ deep link
- **เว็บและแอป** Desktop คงสองคอลัมน์ Mobile Web แสดง PM2.5 และ ADD ก่อนฟอร์ม แอปใช้แท็บล่างและปุ่ม native ข้อมูลฝุ่นมีป้ายจำลองทั้งสองโหมด
- **API และสิทธิ์** User snapshot คงรูปแบบข้อมูลและ `Cache-Control: public, max-age=30, stale-if-error=300` คำขอ snapshot ของเว็บและแอปตัด credentials ผู้ใช้ทั่วไปถูกปฏิเสธจาก CoreEngine ในโหมดบัญชี และ RLS จำกัดการอ่านเขียน profile ให้เจ้าของข้อมูล
- **ความแม่นยำและโหลด** ไม่มี diff ใน engine, สูตร ADD, สัญญา snapshot หรือ Public API worker การเลือก ABC และ Anchor D คงตาม baseline ค่าจำลองทั้งสามจุดคือ 0.239, 0.206 และ 0.255 µg/kg/day สำหรับสมมติฐานเดิม User API ยังอ่าน snapshot ที่เตรียมไว้ การทดสอบโหลดเฉพาะ localhost ใช้ 50 คำขอพร้อมกัน
- **การตรวจรวม** เพิ่มการตัด credentials ใน User Web, ตรวจว่า integration test ชี้ไปยัง Supabase และ Mailpit แบบ loopback, ใช้ Supabase CLI จาก PATH แทนตำแหน่งในเครื่องผู้พัฒนา และเพิ่มวิธีรันใน README

## ผลทดสอบ

| สถานะ | ขอบเขต | ผลจริง |
|---|---|---|
| PASS | Baseline ก่อนแก้ | `npm test` 13/13, smoke 10,000 GET ผิดพลาด 0, เปิด CoreEngine และ User ผ่านเบราว์เซอร์, ติดตั้ง Expo dependencies และ export สองระบบผ่าน |
| PASS | `npm test` หลังรวม | 19/19 รวม unit และ mock สำหรับการคืนเซสชัน เซสชันหมดอายุ ข้อผิดพลาดเครือข่าย และ server gate |
| PASS | `npm run smoke` หลังรวม | 10,000 GET พร้อมกันครั้งละ 50 ผิดพลาด 0, 645 ms |
| PASS | `npm run test:supabase` หลังรวม | 1/1 กับ Supabase และ Mailpit จริง ครอบคลุมยืนยันลิงก์และ OTP, กู้รหัส, ลิงก์ใช้ซ้ำ, สิทธิ์ข้ามบัญชี, Core member 403 / operator 200 เทสต์ใช้ตัวเก็บเซสชันจำลองใน Node |
| PASS | `npm start` / `npm run start:demo` | โหมดบัญชี User 200 / Core ไม่มีเซสชัน 401 และ snapshot public cache ถูกต้อง โหมด demo ทั้งสองพอร์ต 200 และ auth config ปิดการเข้าสู่ระบบ |
| PASS | Chromium Desktop และ Mobile Web | ผลจากผู้รับผิดชอบเว็บ ผ่าน 320, 375, 390, 430, 768, 1024 และ 1440 px, keyboard Tab/Enter, เซสชันหมดอายุ, ข้อผิดพลาดและ flow บัญชีจริงผ่าน Mailpit |
| PASS | Expo export และกติกา deep link | `npm ci --prefix apps/mobile` และ `npm run mobile:check` ผ่าน TypeScript และ export iOS/Android, `node --test apps/mobile/auth-links.test.mjs` ผ่าน 2/2 |
| PASS | iOS Simulator | ผลจากผู้รับผิดชอบแอป ยืนยันและกู้รหัสด้วย deep link ผ่าน Mailpit, คืนเซสชันจาก Keychain หลังเปิดใหม่, ปฏิเสธลิงก์ผิดหรือใช้ซ้ำ, user ID ตรงกับ Web adapter ที่เข้า Supabase จริง, ค่า ADD และ demo offline ผ่าน |
| BLOCKED | Android Emulator | เครื่องที่ตรวจไม่มี JDK/Android SDK หรือ Emulator พร้อมใช้งาน จึงมีผล export เท่านั้น |
| BLOCKED | iPhone เครื่องจริง | ไม่มี signing identity ที่ใช้ติดตั้งในเครื่องทดสอบ |
| NOT RUN | การตรวจเพิ่มเติม | Android เครื่องจริงและปุ่ม Back, Safari/เว็บบนโทรศัพท์จริง, Core login ผ่าน UI เบราว์เซอร์, OTP และบังคับเซสชันหมดอายุผ่านหน้า iOS, resend/OTP ผ่านหน้าเว็บ, เทียบ user ID จากหน้า Chromium กับ iOS โดยตรง |
| PASS | `git diff --check` | ไม่พบปัญหาจาก diff ของไฟล์ที่ Git ติดตาม |

**FAIL** การลองเรียก Supabase CLI ผ่าน npm cache แบบ offline เพื่อหาคำสั่งแบบพกพาพบ dependency ที่ไม่ได้ cache ใช้ CLI ที่มีอยู่ผ่าน PATH แล้วรัน integration ผ่าน npm แจ้งระดับ moderate 3 รายการระหว่างติดตั้ง Expo ทั้ง baseline และหลังรวม ยังไม่ได้แก้ dependency ชุดนั้น

## ภาพและรายงานแยกแพลตฟอร์ม

ชุด evidence ที่แนบมีภาพ Desktop 1440 px, Mobile Web 390 px (หน้าผลและสมัคร), iOS Simulator (ผล ADD และหน้าตั้งรหัสใหม่) และรายงานผู้ทดสอบทั้งสองฝั่ง ภาพที่ส่งตรวจใช้ข้อมูลจำลองและผ่านการตรวจข้อมูลส่วนตัวตามรายงานผู้ทดสอบ ไม่มีภาพจาก Android หรือโทรศัพท์จริง

## ไฟล์ใน working tree

ไม่มีไฟล์ลบ รายการด้านล่างรวมไฟล์ untracked ส่วน `git diff --stat` แสดงเฉพาะไฟล์ที่ Git ติดตาม แพตช์ซอร์สครอบคลุมทั้งสองกลุ่มและแยกจากรายงานฉบับนี้

### git diff --stat

```text
 README.md                     |  12 +-
 apps/mobile/.env.example      |   4 +-
 apps/mobile/App.tsx           | 204 +++++++++++----
 apps/mobile/app.json          |  29 ++-
 apps/mobile/package-lock.json |  25 ++
 apps/mobile/package.json      |   6 +-
 apps/user/app.js              |   9 +-
 apps/user/index.html          |  63 +++--
 package.json                  |   3 +
 server.js                     | 569 ++++++++++++++++++++++++++++++++++++++++--
 10 files changed, 825 insertions(+), 99 deletions(-)
```

### git status --short --untracked-files=all

```text
 M README.md
 M apps/mobile/.env.example
 M apps/mobile/App.tsx
 M apps/mobile/app.json
 M apps/mobile/package-lock.json
 M apps/mobile/package.json
 M apps/user/app.js
 M apps/user/index.html
 M package.json
 M server.js
?? .env.example
?? AFGX_002_Execution_Receipt.md
?? apps/mobile/Account.tsx
?? apps/mobile/auth-links.test.mjs
?? apps/mobile/auth-links.ts
?? apps/mobile/auth.ts
?? apps/mobile/useAccount.ts
?? apps/shared/auth-callback.d.ts
?? apps/shared/auth-callback.js
?? apps/shared/auth-client.d.ts
?? apps/shared/auth-client.js
?? apps/shared/auth-storage.d.ts
?? apps/shared/auth-storage.js
?? apps/user/account.css
?? apps/user/account.js
?? supabase/.gitignore
?? supabase/config.toml
?? supabase/migrations/0001_accounts_and_roles.sql
?? supabase/seed.sql
?? tests/auth.test.js
?? tests/supabase.integration.mjs
```
