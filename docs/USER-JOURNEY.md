# AFGX 0.6 — Product journey / separation
## หลักฐานจากต้นทาง
- Airify และ AirifyV2: `airify_all_code/apps/web/src/App.tsx` แบ่ง Health, Developer Portal และ auth routes ของแต่ละฝั่ง
- `pages/HealthAuthPage.tsx` สมัครและเข้าสู่ระบบแยกจาก Developer; `domains/health/pages/HealthPage.tsx` กำหนด login gate และมีมุมมอง Today, Places (map-first 70/30), History, Account. ทั้งสองต้นทางใช้ mock session ไม่ใช่บัญชี production.
- GenerationX ปรับตามเจ้าของ: public map อยู่หน้าแรก ไม่บังคับบัญชีเพื่อดู PM2.5; เข้าบัญชีเพื่อใช้การประเมินส่วนบุคคล ไม่ย้าย UI developer มาปะปน
## Routing
| Route | Access | Function |
|---|---|---|
| / | Everyone | OSM, PM2.5 estimated per cell, timestamp, map interaction |
| /signup | Guest | Register existing trial or configured Supabase flow |
| /login | Guest | Existing registered account |
| /health | Authenticated user | Selected location, locally entered exposure inputs; explicit ADD calculation |
| /account | Authenticated user | Account/logout |
| /engine/ | Owner access only for internal live data | Core dashboard, explicit simulation option, separate credentials |
## Change
- apps/user/index.html + account.css: map dominates desktop, first on mobile; separate member surface, login and signup actions. No ADD in guest visible UI. Simulation selector is not public navigation; explicit simulation deep links remain for testing. Hosted URLs keep the real map even if an hourly snapshot is unavailable.
- apps/user/account.js: session-driven route and assessment state; login and signup success opens /health; expired/logged-out users return to login/public map. No mock account bypass; account validation remains in existing server.
- apps/user/app.js: no ADD calculated without session-driven member state and explicit valid inputs; removed assumed default input values; reset on account clear.
- server.js and deploy/hostatom/public: support /health routing and same basemap referrer policy.
- Core algorithm, station geometry, hourly cache, ADD formula, API contract and native app untouched. ADD formula remains public client-side code (not a server-side authorization barrier); no personal fields sent to server.
- Trial accounts remain temporary until real database/auth configured. No retrospective exposure history invented.
## Verification
- `PHP_BIN=/path/to/php npm test`: 35 tests passed, including Core owner gate and trial session tests.
- `CHROMIUM_PATH=/path/to/chromium python tests/journey.browser.py` (requires Playwright Python, run from repo root): local mocked Air4Thai snapshot and mocked tile responses. Browser journey passed across 320/390/768/1440px, signup, selected area retention, explicit ADD calculation, logout, direct-route auth redirect, re-login, Core owner gate. No real data, secrets or new accounts are submitted externally by the test.
