# Airify GenerationX — Scientific and Technical Foundation

> เอกสารอธิบายหลักการออกแบบของ Airify ที่ตรวจสอบจาก Source Code และเอกสารวิจัยเดิม ไม่ใช่การประกาศว่า GenerationX มี implementation แล้ว  
> Baseline: Micro4bit/Airify @ f8a80f355df474e18df83dd6761623a41fb0d532  
> วันที่เรียบเรียง: 17 ธันวาคม 2026

## 1. จุดเริ่มต้นและแนวคิดหลัก

Airify เริ่มจากโจทย์การประมาณ PM2.5 ในบริเวณที่ไม่มีสถานีตรวจวัด (spatial blind spot) และการแจ้งเตือนความเสี่ยง ก่อนขยายเป็น Personal PM2.5 Exposure Intelligence Platform ภายใต้แนวคิด Zentia: เปลี่ยนข้อมูลความเข้มข้นในสิ่งแวดล้อมเป็นข้อมูลการสัมผัสรายบุคคล การตัดสินใจเชิงป้องกัน และข้อมูลสำหรับนักพัฒนาหรือการวางแผนเมือง ความเข้มข้น (µg/m³), AQI, มวลที่สูดเข้าไป (µg) และ dose ต่อน้ำหนักตัว (mg/kg) เป็นคนละปริมาณ ต้องไม่ใช้แทนกัน

ปัญหาทางวิทยาศาสตร์คือ C(x,y,t) ไม่ได้ถูกตรวจวัดทุกตำแหน่ง ผู้พัฒนาจึงตั้งสมมติฐานเกี่ยวกับ spatial autocorrelation (จุดใกล้กันมักมีค่าคล้ายกัน), directional transport (ลมทำให้ความสัมพันธ์เชิงพื้นที่ไม่สมมาตร), diffusion (ความเข้มข้นมีแนวโน้มกระจายจากบริเวณที่มี gradient สูง) และ local representativeness (สถานีโดยรอบต้องมีเรขาคณิตที่เหมาะสม) แล้วนำมาสร้าง estimators หลายตัวเพื่อทดสอบเปรียบเทียบ ไม่ใช่สมมติว่าตัวใดแม่นที่สุดเสมอ

ระบบเดิม COM1 เป็น research platform; รายงาน audit 24 มิถุนายน 2026 ระบุว่ามี Physics Engine, Live Providers, Historical CSV, Pure ML และ Physics-Informed XGBoost, Model Registry และ benchmark. COM2 ย้าย scientific runtime มาเป็น Python package อิสระ 18 modules (16 modules เดิม + protocol + package entry), จากนั้นเพิ่ม API, cache และ product demo. Public Airify snapshot พฤศจิกายน 2026 มีการแก้ packaging และข้อกำหนด PI-ML ใหม่ แต่สูตรหลักยังเป็น baseline เดิม. GenerationX เป็นพื้นที่รวบรวมความรู้ ไม่ใช่ production release.

## 2. แผนที่ความรู้และข้อมูลที่ใส่ในระบบ

| ระบบ | Input | หลักการ | Output |
|---|---|---|---|
| Data foundation | สถานี PM2.5, lat/lon, timestamp, wind | Validation, freshness, deduplication, cache | Prepared snapshot |
| Spatial geometry | พิกัดสถานีและเป้าหมาย | WGS84, local AEQD, linear algebra | ระยะเมตร, triangle, support stations |
| IDW | PM2.5, ระยะ | Inverse-square weighting | Nowcast |
| Wind-IDW | PM2.5, ระยะ, เวกเตอร์ลม | Dot product, exponential weighting | Wind-aware nowcast |
| ADE | สนามความเข้มข้นเริ่มต้น, ลม, เวลา | PDE, explicit finite differences | Forecast |
| Adaptive kernel | สถานีในรัศมี | Gaussian, angular balance, robust statistics | Nowcast + spread |
| Validation | ค่าที่ปกปิดและค่าทำนาย | Hold-out, residual metrics | Error evidence |
| Trust | เรขาคณิต, residual, support | Heuristic scoring, proxy intervals | Confidence, warnings |
| PI-ML research | Historical PM2.5, weather, time, physics features | Gradient boosted trees | Learned prediction (planned in current runtime) |
| Exposure | C, activity, duration, body weight assumptions | Inhalation mass and dose | Exposure estimates (demo) |

## 3. Data foundation: ข้อมูลที่เข้าเครื่องคำนวณ

Air4Thai/PCD เป็นแหล่ง PM2.5 หลักตามข้อกำหนดเดิม; Open-Meteo ใช้ข้อมูลลม/อากาศ; OpenWeatherMap เป็น weather-only fallback ไม่ใช้ PM2.5. StationObservation เก็บ station ID, latitude/longitude, PM2.5, AQI แยกกัน, timestamp และ metadata. WindObservation เก็บ speed (m/s), direction-from และ direction-to. SelectionRequest กำหนดตำแหน่งเป้าหมายและโหมด free-point หรือ station validation. WindProvider protocol ทำให้ core ไม่ต้องรู้ว่าลมมาจาก API หรือ mock.

ก่อนคำนวณ build_station_snapshot ตรวจ ID ว่าง, พิกัดนอก WGS84, PM2.5 missing/nonfinite/นอกช่วง 0–500 µg/m³, สถานีซ้ำ, เวลาอนาคตเกิน 5 นาที และข้อมูลเก่ากว่า 180 นาที. ค่าเหล่านี้คือ configured rules ไม่ใช่ขอบเขตฟิสิกส์สากล; เหตุการณ์ฝุ่นรุนแรงอาจถูกตัดทิ้ง. กรณี ID ซ้ำเก็บ record ล่าสุด (tie-break deterministic); timestamp ไม่ทราบได้ freshness 0.5 พร้อมคำเตือน.

Freshness ของ record ที่มีเวลา = max(0, 1 - age_minutes/180) หลังจัดการ future skew. Snapshot quality = 100 × accepted/input × mean freshness. SHA-256 ของรายการที่จัดลำดับและปัด precision แล้วใช้ระบุ snapshot เพื่อ audit; ไม่ใช่การพิสูจน์ความถูกต้องของ measurement. AQI เป็น optional field ไม่ถูกแปลงเป็น PM2.5.

API normalizers แปลงข้อมูล provider เป็น contracts, cache-first adapter รับ prepared payloads และมี mock fallback. ปัจจุบันยังไม่มี live network fetch/scheduler ที่สมบูรณ์ในเส้นทางนี้. User request ไม่ควรเรียก provider ต่อ click. data_status แยก engine_demo/cached/live_cached/unavailable. Historical data collection, durable persistence, event-time alignment และ model training ยังเป็นงานต่อยอด.

## 4. Geographic mathematics และ Computational Geometry

### 4.1 Metric projection
Latitude/longitude เป็นองศา ไม่ใช่ระยะเมตร. การเอาความต่างขององศาไปหารน้ำหนักโดยตรงทำให้ระยะในแกน longitude ผิดสัดส่วนตาม latitude. MetricProjector ใช้ PyProj สร้าง WGS84 azimuthal-equidistant (AEQD) ที่มีศูนย์กลางจุดเป้าหมาย, แปลง EPSG:4326 ไปยัง local x,y หน่วยเมตร. ระยะจากศูนย์กลางใช้ Euclidean norm d = sqrt((xq-xi)^2+(yq-yi)^2). การแปลงกลับใช้ inverse transformer. AEQD รักษาระยะจากศูนย์กลาง ไม่ได้รับประกันระยะทุกคู่ในระนาบ. Core ต้องมี PyProj.

### 4.2 Triangle geometry
ผู้พัฒนาใช้สถานี 3 จุดเป็น backbone เพื่อจำกัดการประมาณใน local region. จาก candidate pool รอบเป้าหมายและ anchor ใช้ combinations สร้างสามเหลี่ยม, คำนวณ edge lengths, shoelace area, minimum internal angle และ barycentric coordinates.

ให้ q = λ1 p1 + λ2 p2 + λ3 p3 และ λ1+λ2+λ3=1. แก้ linear system 3×3 ด้วย NumPy; ถ้า matrix singular จะได้ NaN และไม่ใช่ triangle ที่ใช้ได้. ถ้า λ ทุกตัว ≥ -1e-8 ถือว่าจุดอยู่ภายในหรือบนขอบ. min(λ) คือ depth ratio; ใกล้ศูนย์หมายถึงใกล้ขอบ. Barycentric ใช้ตรวจ geometry ไม่ใช่น้ำหนัก IDW.

### 4.3 Candidate selection และ scoring
ค้นหารัศมี 10,25,50,100 km แบบขยายจนเจอ covering triangle; anchor pool 10, fallback pool 16, candidate distance/vertex distance สูงสุด 100 km, max edge 140 km, min area 100 m², min angle 5°. ตัด triangle ที่ไม่เหมาะสม แล้วจัดอันดับด้วย score:

$$S=100(0.30L+0.25G+0.20B+0.15F+0.10W)$$

L = clip(1 - mean target distance / search radius,0,1).
G = mean(edge_score, angle_score, area_score), edge_score = clip(1-max_edge/140000,0,1), angle_score = clip(min_angle/45,0,1), area_score = clip(1-area/(π radius²),0,1).
B = clip(min(λ)/(1/3),0,1).
F = mean station freshness (unknown default 0.5).
W = clip((max alignment among vertices +1)/2,0,1), calm/absent wind = 0.5.
คะแนนนี้เป็น weighted heuristic ไม่ใช่ผล calibration.

Workflow จริงต้องมีอย่างน้อย 4 quality-approved stations. Free-point: hold out สถานีใกล้สุดเป็น proxy reference, เลือก triangle จากสถานีที่เหลือให้ครอบทั้งจุดเป้าหมายและ anchor ที่ถูกปกปิด (joint-cover). Station-validation: hold out สถานีที่ต้องการวัด error แล้วหา triangle จากสถานีที่เหลือให้ครอบ target. ถ้าหาไม่ได้ให้ unavailable/error ไม่ extrapolate เงียบ ๆ. ฟังก์ชัน selector มี fallback extrapolation เมื่อเรียกด้วย require_cover=False และไม่มี extra cover points แต่ workflow หลักไม่ได้เปิดทางนั้น. Support set เริ่ม 3 vertices แล้วเติมสถานีใกล้ตามระยะถึง cap 6 และ 100 km; ไม่จำกัดเฉพาะสถานีภายใน triangle. Interior stations เป็นอีกชุดหนึ่งสำหรับตรวจสอบ.

## 5. IDW: inverse distance weighting

สมมติฐาน: ความเข้มข้นที่วัดได้ใกล้เป้าหมายมีความเกี่ยวข้องมากกว่าจุดไกล. ใช้ weighted mean ไม่ใช้การฝึก ML.

$$w_i=d_i^{-p},\quad \hat C=\frac{\sum_i w_i C_i}{\sum_i w_i}$$

p=2; epsilon=1 m. ถ้า d≤epsilon คืนค่า observation ของสถานีแรกที่ตรงเงื่อนไข. Skip missing scalar, ถ้า weight sum≤0 คืน None. คำนวณ PM2.5 และ AQI เป็น scalar fields แยกกัน.

ตัวอย่าง A 30 µg/m³ ที่ 2 km, B 50 ที่ 5 km, C 70 ที่ 8 km: raw weights 0.25,0.04,0.015625 เมื่อใช้ km อย่างสม่ำเสมอ; normalized weights 81.80%,13.09%,5.11%; estimate ≈34.66 µg/m³. ใช้เมตรแทน km จะได้สัดส่วนเท่ากันเมื่อไม่มี epsilon snap. Instrumentation แสดง weight และ contribution = normalized weight × C_i; ผลรวมต้องตรงกับ prediction.

ข้อจำกัด: ไม่รู้ทิศลม, emission source, street canyon, vertical mixing; weighted mean ไม่สามารถสร้างค่าที่สูงกว่าหรือต่ำกว่าช่วงสถานีได้ตามสูตรปกติ.

## 6. Wind-IDW: vector physics + interpolation

ผู้พัฒนาเพิ่มแนวคิด anisotropy: สถานีเหนือลมอาจสะท้อนอากาศที่จะเคลื่อนมายังเป้าหมายมากกว่าสถานีใต้ลม. Meteorological direction-from ต้องแปลงเป็น direction-to โดยบวก 180° mod 360. ถ้า θ เป็น bearing ไปทางปลายลม (เหนือ=0°, ตะวันออก=90°): u=V sin θ, v=V cos θ. sanitize_wind_observation แก้ malformed speed/direction และมี warning.

ให้ r_i เป็น unit vector จากสถานีไปเป้าหมาย, û เป็น unit transport vector. Alignment a_i=û·r_i ∈[-1,1]; +1 คือพัดจากสถานีไปยังเป้าหมาย, -1 ตรงข้าม. s=min(V/6,1).

$$w_i=d_i^{-2}\exp(\alpha s a_i),\qquad \hat C=\frac{\sum_i w_i C_i}{\sum_i w_i}$$

α=1, reference speed=6 m/s, epsilon=1 m. Calm wind s=0 กลับเป็น IDW เมื่อใช้สถานี/parameters เดียวกัน. ตัวอย่างสถานีสองแห่งระยะเท่ากัน 40 และ 20 µg/m³, alignment +1/-1 และ V=6: weight factor e และ e^-1 → 88.08%/11.92%, estimate≈37.62 แทน IDW 30. นี่เป็นตัวอย่างจำลอง.

เป็น directional weighting heuristic ที่อาศัยฟิสิกส์ ไม่ใช่การแก้สมการขนส่งฝุ่นจริง. ลมจุดเดียวอาจไม่แทนลมทุกพื้นที่; parameters ต้อง validate.

## 7. ADE: Advection–Diffusion Engine

ผู้พัฒนาใช้สมการ PDE เพื่อจำลองการเคลื่อนที่ของสนาม PM2.5 ตามเวลา:

$$\frac{\partial C}{\partial t}+u\frac{\partial C}{\partial x}+v\frac{\partial C}{\partial y}=D\left(\frac{\partial^2 C}{\partial x^2}+\frac{\partial^2 C}{\partial y^2}\right)$$

Advection คือการขนส่งโดยลม, diffusion คือการกระจายตาม gradient. C เป็น µg/m³, x,y เป็น m, t เป็น s, u,v เป็น m/s, D เป็น m²/s. ใน code D=clip(3+2V,1,25) เป็น empirical coefficient ไม่ใช่ atmospheric diffusivity ที่วัดจริง. ตัวอย่าง V=4 → D=11.

ขั้นตอน: สร้าง rectangular numerical grid ครอบ local triangle; active mask ระบุ node ภายใน; สร้าง initial PM2.5 field จาก IDW; ใช้ adaptive grid spacing (base 4000 m, min 750, max 8000, max grid nodes 900, target inside triangle nodes 36, padding 2000 m). ใช้ explicit Euler time stepping, first-order upwind derivatives ตามเครื่องหมาย u,v และ central difference Laplacian. Neighbor นอก active mask ใช้ค่า center; clamp ค่าติดลบเป็น 0. Bilinear interpolation ที่ query point คืน forecast estimate.

$$C^{n+1}_{ij}=C^n_{ij}-\Delta t(uD_x^{up}C+vD_y^{up}C)+D\Delta t\,\nabla_h^2C$$

dt limit ใน code = 0.8 × min(1/[2D(1/dx²+1/dy²)], dx/|u|, dy/|v|); ใช้ default step ≤60 s และแบ่งขั้นให้ลงท้ายที่ target time. เงื่อนไขที่ใช้เป็น heuristic step control; ต้องตรวจ combined advection-diffusion stability และ convergence เพิ่ม ไม่ควรอ้างว่า guarantee ทุกกรณี. Target คือชั่วโมงถัดไปจากเวลารัน ไม่ใช่ fixed 60-minute horizon เสมอ (14:45 → 15:00). ADE เป็น forecast-only. ไม่มี source/sink emission, chemistry, deposition, vertical mixing หรือ spatially varying wind field ใน PDE นี้. Grid resolution ไม่เท่ากับ validated predictive resolution. Historical forecast validation ต้องเทียบ observation ณ valid time; code local report บางส่วนยังเทียบ forecast กับ observation ปัจจุบัน จึงไม่ใช่ forecast skill evidence.

## 8. Adaptive Sector Kernel: robust statistics

แก้ข้อจำกัดที่สถานีกระจุกตัวหรือมี outlier โดยให้ estimator ไม่ต้องพึ่ง triangle containment ของตัวเอง. Workflow หลักยังต้องผ่าน triangle gate ก่อนเรียก estimator. เลือกสถานีตาม adaptive radii 10/25/50/100 km, min support target 6 (ถ้ามีน้อยใช้จำนวนที่มี), max 20, sectors 8, bandwidth h=max(distance to kth support,1000 m). จัด sector ด้วย atan2.

Gaussian distance weight: w_d=exp(-0.5(d/h)^2).
Sector balance: w_s=1/sqrt(count in sector).
หา weighted median m ด้วย structural weight w_d*w_s; weighted MAD = median_w(|C_i-m|). robust scale σ_r=max(1.4826 MAD,IQR/1.349,1). threshold T=2.5 σ_r. Huber-like weight w_r=1 เมื่อ residual≤T, มิฉะนั้น T/|C_i-m|.

$$w_i=w_{d,i}w_{s,i}w_{r,i},\quad \hat C=\frac{\sum w_i C_i}{\sum w_i}$$

Output เพิ่ม weighted spread sqrt(Σw(C_i-Ĉ)^2/Σw), effective sample size (Σw)^2/Σw², support IDs, bandwidth, radius และ occupied sectors. ถ้าตรงสถานีใน epsilon จะ snap ค่า. Outlier downweight ไม่ใช่การพิสูจน์ว่าสถานีผิด; hotspot จริงอาจถูกลดน้ำหนัก. Spread ไม่ใช่ prediction error โดยตรง.

## 9. Validation, confidence และ explainability

### 9.1 Hold-out
ปัญหา spatial blind spot ไม่มี ground truth ที่ตำแหน่งจริง จึงใช้สถานีที่มีข้อมูลเป็น virtual unobserved location: ถอด target ออกจาก input ก่อนสร้าง triangle, support, features; ใช้ observation ที่เก็บไว้เฉพาะเปรียบเทียบ. สำหรับ free-point ถือ nearest station เป็น proxy, ไม่ใช่ actual ณ user point. มี anchor self-check, interior holdouts, vertex cases ที่ re-estimate หลังถอด vertex ออก. ประเมินทั้ง error ที่วัดได้และ coverage ของ cases; กรณีไม่สามารถคำนวณได้ต้องบันทึก failure ไม่ทิ้งเงียบ ๆ.

e_i=predicted-actual; MAE=mean(|e|); RMSE=sqrt(mean(e²)); Bias=mean(e). RMSE ลงโทษ error ใหญ่กว่า MAE; bias บอกทิศทาง over/underestimate ไม่ใช่ absolute accuracy. สถิติจาก sample เดียวไม่สามารถแสดง generalization. ใช้ spatial hold-out และ chronological hold-out ข้ามฤดูกาล; forecast ต้องใช้เวลาที่ตรงกัน.

### 9.2 Confidence
เริ่ม score=100, หักตาม geometry/local support: outside -35; edge >140 km -25 หรือ >80 km -12; area >6000 km² -20 หรือ >2500 -10; min angle <15° -25 หรือ <25° -12; depth <0.05 -20 หรือ <0.12 -10; max support distance >100 km -20 หรือ >60 -10; mean vertex consistency <0.4 -15 หรือ <0.6 -8; anchor abs error >20 -15 หรือ >10 -8. valid vertex cases 0:-10, 1:0, 2:+5, 3:+10; valid case count ไม่ได้แปลว่า error ต่ำทุก case. Clip 0–100; high≥80, medium≥55, low<55. Local vertex consistency ใช้ weighted geometry/density/proximity. Confidence ไม่ใช่ probability และไม่ได้ calibrate จาก historical residuals.

### 9.3 Free-point reference
Half-width = max(2, local residual term,0.75×kernel spread, distance term, method disagreement). Residual term ใช้ p90 absolute residual หาก ≥3 values ไม่เช่นนั้น max หรือ 0; distance term=spread×clip(anchor distance/bandwidth,0,2); disagreement=std ของ nowcast methods. ช่วง [max(0, anchor PM2.5-halfwidth),anchor PM2.5+halfwidth] เป็น proxy interval ที่ center อยู่ที่ anchor ไม่ใช่ prediction interval รอบ target. ต้องมี calibration ที่เป็นอิสระก่อนอ้าง nominal coverage.

### 9.4 Error explanation
Rule-based evidence categories: geometry (long edge, small angle, shallow depth), interpolation (spread), wind dynamics (wind speed และ IDW–ADE disagreement), model limits. IDW/Wind-IDW instrumentation แสดง station ID, role, PM2.5, distance, raw/normalized weight, contribution; ช่วยตอบว่าค่า estimate ถูกถ่วงขึ้นลงอย่างไร. ไม่ได้พิสูจน์สาเหตุจริงของ residual; IDW–ADE ต่าง horizon จึงไม่ใช่หลักฐานเชิงเหตุผลที่ชี้ว่าลมทำให้ error โดยตรง.

## 10. Hybrid workflow: สิ่งที่รวมเข้า Core Engine จริง

run_hybrid_workflow(selection,stations,wind_provider,settings) → snapshot quality → minimum count → holdout → wind sanitize → projection/triangle search → support selection → parallel IDW/Wind-IDW/Adaptive Kernel nowcasts + ADE forecast → holdout/self checks → confidence/error explanation/proxy reference → EstimationResult.

ผลลัพธ์แยกทุก method พร้อม data snapshot, wind, triangle search, station contributions, target_time, grid, warnings, validation. Hybrid คือ orchestration ไม่ใช่ weighted ensemble หรือ ML model fusion. Engine ใช้ NumPy, PyProj; ไม่มี network request ใน runtime core. API adapter /v1/engine/simulate เรียก engine ด้วย cached/mock snapshots. Streamlit Engine Console เป็นเครื่องมือวิจัยที่แสดงผลและ benchmark demo. การทดสอบ historical report ระบุ 116 core tests, 13 adapter tests, 14 provider/cache tests, API suite 163 passed/1 failed ใน phase 3; ไม่ได้รันใหม่ และไม่ใช่การยืนยัน scientific accuracy.

## 11. Machine Learning: สองแนวทางที่ต้องแยกออกจากกัน

รายงาน COM1 audit ใน public source ระบุว่าเดิมมี XGBoost สองแบบ: pure_ml ใช้ neighbor/weather/time features; physics_informed เพิ่ม triangle geometry, upwind/downwind delta, diffusion proxy. ห้ามใช้ prediction outputs ของ IDW/ADE เป็น ML features ตาม design เดิม. มี global model และ lazy station-fold models, time weighting none/7/14/30 days (exponential decay), promotion gate candidate MAE < champion MAE และ candidate RMSE ≤1.05×champion RMSE. ตัวเลขและ artifacts เดิมมาจากรายงาน ไม่ได้ตรวจสอบ model weights จริง.

Airify latest draft เปลี่ยนเป็น Physics-as-Features: ใช้ผล IDW/Wind-IDW จากสถานีที่อนุญาตเป็น features ร่วมกับ weather, time, station geometry. XGBoost คือ gradient boosted decision trees; เรียนรู้ additive trees ที่ลด loss ของ residual จาก training data. ไม่มีการแก้ PDE ใน loss ตาม design นี้ จึงเป็น physics-informed feature engineering ไม่ใช่ PINN. Target MVP คือ same-time held-out station; 1h/2h forecast และ arbitrary point เป็นเฟสต่อไป. Draft minimum ≥15 stations, ≥30 days hourly data; เป็นเริ่มทดลอง ไม่รับประกันความเพียงพอ.

ข้อเสนอเพื่อทดสอบ GenerationX (ยังไม่อนุมัติ): สร้าง baseline A IDW, B Wind-IDW, C Kernel, D pure ML, E COM1-style physics-derived ML, F Physics-as-Features, และพิจารณา residual learning ภายหลัง; ใช้ folds/time windows เดียวกัน, compute physics features โดย exclude target ในทุก row, ห้าม future values, แยก hyperparameter tuning จาก final test, รายงาน MAE/RMSE/bias/p90, per-station/per-season, coverage/latency. ADE forecast เปรียบเทียบกับ persistence/forecast model ที่ horizon เดียวกัน. ไม่มีหลักฐานว่า XGBoost แบบใดชนะจริง. Current training package เป็น scaffold ไม่มี trained weights หรือ validation results.

## 12. Exposure science: จาก concentration ไปสู่มนุษย์

C ไม่เท่ากับมวลที่สูดเข้าไป. ถ้าความเข้มข้นคงที่ M=C×IR×ET (µg/m³ × m³/hr × hr = µg). กรณีหลายช่วงเวลา M_total=Σ C_k IR_k Δt_k. Demo ใช้ walking 1.5, running 3.2, motorbike 1.8, car 0.6, indoor 0.5, outdoor sitting 0.7 m³/hr. ที่ C=40 เป็นเวลา 1h: นั่ง 28, เดิน 60, วิ่ง 128 µg; ค่าจำลองไม่ใช่ respiratory measurement.

ADD framework: (C×IR×ET×EF×ED)/(BW×AT), ต้องให้หน่วย frequency/duration/averaging time สอดคล้องและแปลง µg→mg เมื่อใช้ mg/kg/day. Implementation demo ใช้เพียง M/1000/70 mg/kg สำหรับ session เรียก add_estimate ไม่ใช่ full averaged daily dose. Daily intake demo = session mass + C×0.5×0.5×(24−session hours). Indoor ratio=0.5, resting rate=0.5 m³/hr, body weight=70 kg เป็น assumption. Operational reference budget ไม่ใช่ safe medical limit. Inhaled mass ไม่ใช่ deposited dose/absorbed dose และไม่ใช่การวินิจฉัยโรค. Personal timeline ระยะยาวต้องมี consent, actual activity/location timestamps, uncertainty, retention/deletion.

## 13. Product architecture: สิ่งที่ใส่ใน application

Health App มี Today, Places, Timeline, Profile; Developer Portal มี catalog, playground, model hub, dataset catalog, dashboard; Engine Console แยกเพื่อทดสอบ. React/Vite/TypeScript + PWA; FastAPI/Pydantic; Streamlit/NumPy/PyProj; Docker/Nginx; SQLite events; PostgreSQL/Redis/MinIO เป็น infrastructure ที่เตรียมไว้ ไม่ได้หมายความว่ามี production storage ครบ. Auth ใช้ mock localStorage session ไม่ใช่ real identity backend; RAG/ML registry เป็น scaffold.

สำคัญ: Health App เรียก /v1/prediction/estimate, /v1/exposure/estimate, /v1/timeline/demo; ใช้ Prediction Lite+ ซึ่งคำนวณ IDW จาก 5 demo sample points (lat/lon degrees), deterministic MD5 micro variation ±15%, temporal drift ประมาณ −8.1 ถึง +9.9% ต่อชั่วโมง, clip 3–90, uncertainty=0.12 C+2+1.8×horizon. ไม่ใช่ real atmospheric forecast หรือ trained model. Exposure demo เรียก predict(nowcast). ส่วน Core Engine API /v1/engine/simulate ใช้ algorithm จริงที่คำนวณจาก prepared snapshots. ทั้งสองเส้นทางยังแยกกัน; ห้ามอ้างว่า Health App ใช้ physics engine หรือ validated PI-ML อยู่แล้ว.

## 14. ขอบเขต GenerationX และสิ่งที่ต้องพิสูจน์

องค์ความรู้ที่ควรเก็บเป็น baseline: 4 estimators, geometry + quality, hold-out, instrumentation, API/data contracts, exposure mathematics, ML experiment designs. สิ่งที่ต้องปรับปรุง/พิสูจน์ก่อนนำไปใช้จริง: historical dataset quality and provenance; forecast valid-time alignment; no-leakage spatial/temporal tests; stability/convergence for ADE; uncertainty calibration; sensitivity to station sparsity and outliers; live data ingestion, unified inference, privacy/security, authentic user identity and persistence. แยก method implementation จาก scientific validation และ production readiness เสมอ.

เอกสารนี้ไม่ใช่การอนุมัติ architecture ใหม่ ไม่ได้แก้ source code ไม่ได้ฝึกโมเดลหรือ deploy. ใช้ public Airify เป็นแหล่งอ้างอิงสำหรับ public repository นี้; ไม่เผยแพร่เนื้อหาที่มีเฉพาะใน repository ส่วนตัว. ข้อมูล COM1 มาจาก audit ที่อยู่ใน public source ไม่ได้เข้าถึงเครื่องต้นฉบับ.

## 15. Source register (pinned public baseline)

- [Project definition](https://github.com/Micro4bit/Airify/blob/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_docs/00_project_entry/01_airify_current_truth.md)
- [Core solution](https://github.com/Micro4bit/Airify/blob/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_docs/00_project_entry/08_airify_core_solution_truth.md)
- [Data pillars](https://github.com/Micro4bit/Airify/blob/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_docs/00_project_entry/09_airify_data_pillars.md)
- [Core engine source: config, geo, triangle, idw, wind_idw, wind_logic, ade_grid, adaptive_kernel, data_quality, validation, quality, error_explainer, free_point_reference, sanity, workflow, models, protocols](https://github.com/Micro4bit/Airify/tree/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_code/packages/core_engine/src/airify_core_engine)
- [Core engine tests](https://github.com/Micro4bit/Airify/tree/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_code/packages/core_engine/tests)
- [COM1 core audit](https://github.com/Micro4bit/Airify/blob/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_docs/05_reference_materials/airify_com1_ultra_export/05_CORE_ENGINE_AUDIT.md)
- [COM1 validation audit](https://github.com/Micro4bit/Airify/blob/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_docs/05_reference_materials/airify_com1_ultra_export/07_VALIDATION_AND_TEST_AUDIT.md)
- [PI-ML design](https://github.com/Micro4bit/Airify/blob/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_docs/00_project_entry/34_airify_piml_training_requirement_and_model_design.md)
- [Dataset pipeline spec](https://github.com/Micro4bit/Airify/blob/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_docs/00_project_entry/36_airify_piml_dataset_pipeline_spec.md)
- [API services including prediction_demo, exposure_demo, provider refresh, engine adapter](https://github.com/Micro4bit/Airify/tree/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_code/apps/api/app/services)
- [PI-ML training scaffold](https://github.com/Micro4bit/Airify/tree/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_code/packages/piml_training)
- [Engine integration reports](https://github.com/Micro4bit/Airify/tree/f8a80f355df474e18df83dd6761623a41fb0d532/airify_all_docs/04_agent_reports/claude/AIRIFY_CORE_ENGINE)
