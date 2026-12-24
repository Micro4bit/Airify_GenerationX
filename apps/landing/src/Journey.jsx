import { useLanguage } from './Language.jsx'
import { HeartPulse, ArrowDown, ArrowUpRight, Asterisk, Check, Clock, ShieldCheck, Sparkle, Store, Trees, Waves, Weight, Wind } from 'lucide-react'
import { useEffect, useState } from 'react'
import { annualScenario } from '../../shared/dose.js'
import './journey.css'


const symbols = {park:<Trees/>,river:<Waves/>,market:<Store/>}

function PreviewPhone({title, children}) {
  return <figure className="preview-phone">
    <div className="phone-stage">
      <div className="handset">
        <div className="phone-brand"><Asterisk size={16}/> Airify</div>
        {children}
      </div>
    </div>
    <figcaption>{title}</figcaption>
  </figure>
}

function Story({id, title, text, children, icon: Icon, label}) {
  return <section className="story" id={id}>
    <div>{Icon && <strong className="topic"><Icon size={18}/>{label}</strong>}<h2>{title}</h2><p>{text}</p></div>
    <div className="art">{Icon ?
      <div className="handset">
        <div className="phone-brand"><Asterisk size={16}/> Airify</div>
        <Icon size={40} className="dial-icon"/>
        {children}
      </div> : children}</div>
  </section>
}

function Dial({label, value, unit, min, max, step, change}) {
  return <label className="dial">{label}
    <strong>{value.toLocaleString('th-TH')} <small>{unit}</small></strong>
    <input aria-label={label} type="range" min={min} max={max} step={step}
      value={value} onChange={event => change(event.target.valueAsNumber)}/>
  </label>
}

export default function Journey() {
  const { t } = useLanguage()
  const placeName = place => t(place.name, {park:'City Park',river:'Riverside',market:'Morning Market'}[place.id] || place.name)
  const [areas, update] = useState(null)
  const [selected, choose] = useState(null)
  useEffect(() => {
    let active=true
    const load=()=>fetch('/data/air-stations.json',{cache:'no-store'})
      .then(r=>r.json()).then(data=>{
        if(!data.readings?.length || Date.now()-data.time>=7200000) throw Error()
        if(active) update(data.readings.slice(0,3).map(s=>({id:s.id,name:s.name,pm25:s.value})))
      }).catch(()=>{if(active)update([])})
    load()
    const timer=setInterval(load,300000)
    return ()=>{active=false;clearInterval(timer)}
  },[])
  const [hours, setHours] = useState(1)
  const [litresPerHour, setLitresPerHour] = useState(500)
  const rate = litresPerHour / 1000
  const [kg, setKg] = useState(70)
  if (!areas?.length) return <section id="areas">{areas ? t("ยังไม่มีข้อมูลสถานีล่าสุด","No recent readings") : t("กำลังโหลดข้อมูลสถานี","Loading station readings")}</section>
  const area = areas.find(item=>item.id===selected?.id) || areas[0]
  const dose = place => annualScenario(place.pm25, rate, hours, kg).toFixed(3)
  const volume = rate * hours
  const mass = area.pm25 * volume
  return <div className="journey">
    <section id="areas">
      <h2>{t("เลือกพื้นที่ ปรับเวลา", "Pick a place and time.")}<br/>{t("เห็นผลทันที", "See results instantly.")}</h2>
      <p>{t("แตะเลือกพื้นที่ แล้วเลื่อนเวลาในจอถัดไปเพื่อดูผลจากค่าฝุ่นจากสถานี Air4Thai", "Choose a location and adjust the time to compare exposure using station PM2.5 readings.")}</p>
      <div className="phones">
        <PreviewPhone title={t("เลือกพื้นที่", "Choose a location")}>
          <strong>{t("วันนี้คุณอยู่ที่ไหน?", "Where are you today?")}</strong>
          <div className="area-grid">{areas.map(place =>
            <button key={place.id} aria-pressed={area === place} onClick={() => choose(place)}>
              <span aria-hidden="true">{Object.values(symbols)[areas.indexOf(place)]}</span>
              <span>{placeName(place)}<small>{place.pm25.toFixed(2)} µg/m³</small></span>
              {area === place && <b><Check size={16}/></b>}
            </button>)}
          </div>
        </PreviewPhone>
        <PreviewPhone title={t("ปรับเวลา", "Adjust time")}>
          <strong>{placeName(area)}</strong>
          <div className="time-face" style={{'--turn': hours / 24 + 'turn'}}>
            <b>{hours}</b>{t("ชม./วัน", "hr/day")}</div>
          <input type="range" min="1" max="24" aria-label={t("เวลาต่อวันในหน้าจอโทรศัพท์", "Hours per day")}
            value={hours} onChange={event => setHours(event.target.valueAsNumber)}/>
          <div className="time-scale"><span>{t("1 ชม.", "1 hr")}</span><span>{t("24 ชม.", "24 hr")}</span></div>
        </PreviewPhone>
        <PreviewPhone title={t("ดูผลประเมิน", "View results")}>
          <strong>{t("ปริมาณรับสัมผัสเฉลี่ย", "Average daily exposure")}</strong>
          <div className="phone-result">
            <output>{dose(area)}</output>µg/kg/day
          </div>
          <div>{placeName(area)} · {hours}{t(" ชม./วัน", " hr/day")}</div>
          <small>{kg}{t(" กก. · ", " kg · ")}{litresPerHour.toLocaleString('th-TH')}{t(" ลิตร/ชม.", " L/hr")}</small>
          <a href="#example">{t("ปรับข้อมูลเพิ่มเติม ", "Adjust details ")}<ArrowDown size={14}/></a>
        </PreviewPhone>
      </div>
      <p className="assumption">{t("คำนวณเฉพาะเวลาที่เลือก โดยถือว่าค่าฝุ่นคงที่และเกิดซ้ำทุกวันเป็นเวลา 1 ปี", "Estimates cover the selected period at a constant concentration, repeated daily for a year.")}</p>
    </section>
    <Story title={t("ฝุ่นในอากาศหนึ่งลูกบาศก์เมตร", "Dust in one cubic meter of air")} text={t("ที่", "At ") + placeName(area) + t(" อากาศหนึ่งลูกบาศก์เมตรมีฝุ่น PM2.5 ตามค่าที่เลือก นี่คือจุดเริ่มต้นของการคำนวณ", ", the PM2.5 concentration shown here is the starting point for your estimate.")}>
      <div className="bubble">PM2.5<strong>{area.pm25.toFixed(2)}</strong>µg/m³</div>
    </Story>
    <Story icon={Clock} label={t("เวลาในพื้นที่", "Time in the area")} id="example" title={t("อยู่ที่เดิมนานขึ้น รับฝุ่นเพิ่มแค่ไหน?", "What if you stay longer?")} text={t("ที่", "At ") + placeName(area) + t(" เมื่อใช้อัตราหายใจเดิม ปริมาณฝุ่นที่คำนวณได้ใน ", ", at the same breathing rate, your estimated intake over") + hours + t(" ชั่วโมงอยู่ที่ ", " hr is ") + mass.toFixed(2) + ' µg'}>
      <Dial label={t("เวลาในพื้นที่", "Time in the area")} value={hours} unit={t("ชม./วัน", "hr/day")} min={1} max={24} step={1} change={setHours}/>
    </Story>
    <Story icon={Wind} id="breathing" label={t("ปริมาณอากาศ", "Air volume")} title={t("เราหายใจเอาอากาศเข้าไปเท่าไร?", "How much air do you breathe in?")}
      text={`${t("ถ้าหายใจเข้าชั่วโมงละ ", "At ")}${litresPerHour.toLocaleString('th-TH')}${t(" ลิตร ใน ", " liters per hour, in ")}${hours}${t(" ชั่วโมง จะได้รับอากาศรวม ", " hr you breathe in ")}${(litresPerHour * hours).toLocaleString('th-TH')}${t(" ลิตร ยิ่งหายใจเข้าไปมาก ปริมาณฝุ่นที่รับเข้าไปก็ยิ่งมากเมื่อค่าฝุ่นเท่าเดิม", " liters. At the same concentration, more air means more dust inhaled.")}`}>
      <Dial label={t("อากาศที่หายใจเข้า", "Air inhaled")} value={litresPerHour} unit={t("ลิตร/ชั่วโมง", "liters/hour")}
        min={100} max={3000} step={100} change={setLitresPerHour}/>
    </Story>
    <Story icon={Weight} label={t("น้ำหนักตัว", "Body weight")} title={t("น้ำหนักตัวเกี่ยวข้องอย่างไร?", "Why does weight matter?")} text={t("Airify หารปริมาณฝุ่นที่คำนวณได้ด้วยน้ำหนักตัว เพื่อแสดงผลต่อหนึ่งกิโลกรัม", "Airify divides estimated intake by body weight to show exposure per kilogram.")}>
      <Dial label={t("น้ำหนักตัว", "Body weight")} value={kg} unit={t("กก.", "kg")} min={1} max={200} step={1} change={setKg}/>
    </Story>
    <section className="privacy">
      <div className="cloud-guard" aria-hidden="true">
        <div className="friend"><i/><i/><b/></div>
        <ShieldCheck className="guard-shield" size={86}/><Sparkle/><Sparkle/>
      </div>
      <div>
        <strong>{t("คุ้มครองข้อมูลส่วนบุคคล", "Personal data")}</strong>
        <h2>{t("คุ้มครองข้อมูลส่วนตัว", "Your privacy")}<br/>{t("ตามกฎหมาย PDPA", "under the PDPA")}</h2>
        <p>{t("Airify ปกป้องและคุ้มครองข้อมูลส่วนบุคคลตามกฎหมาย PDPA เพื่อให้คุณประเมินความเสี่ยงจากมลพิษได้อย่างมั่นใจ", "Airify’s approach to personal data protection follows Thailand’s Personal Data Protection Act (PDPA).")}</p>
        <ul><li><Check size={16}/>{t("คุ้มครองตามกฎหมาย PDPA", "PDPA protection")}</li><li><Check size={16}/>{t("ปกป้องข้อมูลส่วนตัว", "Personal privacy")}</li></ul>
      </div>
    </section>
    <section className="total" id="dust-impact">
      <div className="impact-copy">
        <HeartPulse size={42} aria-hidden="true"/>
        <h2>{t("PM2.5 เข้าลึกถึงปอด", "PM2.5 reaches deep into your lungs")}<br/><span>{t("และอาจกระทบหัวใจ", "and can affect your heart")}</span></h2>
        <p>{t("ฝุ่นบางส่วนเล็กจนเข้าสู่กระแสเลือดได้ การสัมผัสฝุ่นอาจทำให้หอบหืดกำเริบ และเพิ่มความเสี่ยงต่อภาวะหัวใจขาดเลือดเฉียบพลัน", "Some particles can enter the bloodstream. Exposure may worsen asthma and increase the risk of heart attacks.")}</p>
        <a href="https://www.epa.gov/pm-pollution/health-and-environmental-effects-particulate-matter-pm">{t("อ่านผลกระทบต่อสุขภาพจาก US EPA ", "Read the US EPA health guide ")}<ArrowUpRight size={16}/></a>
      </div>
      <div className="impact-data">
        <strong>{t("ใน ", "In ")}{hours}{t(" ชั่วโมง คุณอาจสูดฝุ่นเข้าไป", " hr you may inhale")}</strong>
        <output>{mass.toFixed(2)} <small>{t("ไมโครกรัม", "micrograms")}</small></output>
        <p>{t("ถ้าลดเวลาลงครึ่งหนึ่งที่ค่าฝุ่นและอัตราหายใจเดิม ปริมาณฝุ่นที่สูดเข้าจะลดเหลือ ", "At the same PM2.5 level and breathing rate, halving your time reduces your estimated intake to ")}<b>{(mass / 2).toFixed(2)}{t(" ไมโครกรัม", " micrograms")}</b></p>
        <small>{placeName(area)} · {litresPerHour.toLocaleString('th-TH')}{t(" ลิตร/ชม. · ", " L/hr · ")}{kg}{t(" กก.", " kg")}<br/>{t("เฉลี่ย ", "Average ")}{dose(area)}{t(" µg/kg/day หากทำซ้ำทุกวันตลอดปี", " µg/kg/day if repeated daily for a year")}<br/>{t("คำนวณจากค่าฝุ่นจากสถานี Air4Thai ไม่ใช่ผลวินิจฉัยสุขภาพ", "Based on Air4Thai readings. This is not a medical diagnosis.")}</small>
      </div>
    </section>
    <Story title={t("ถ้าเปลี่ยนพื้นที่ล่ะ?", "What if you change locations?")} text={t("เปรียบเทียบปริมาณรับสัมผัสเฉลี่ยต่อวัน โดยคงเวลา อัตราหายใจ และน้ำหนักตัวไว้เท่ากัน", "Compare daily exposure with the same duration, breathing rate and weight.")}>
      <div className="bars">{areas.map(place => <div key={place.id}>
        {placeName(place)} <b>{dose(place)}</b>
        <i style={{width: 100 * place.pm25 / Math.max(...areas.map(item => item.pm25)) + '%'}}/>
      </div>)}<small>µg/kg/day</small></div>
    </Story>
    <section className="method-flow" id="method">
      <h2>{t("Airify ประเมินการรับฝุ่นอย่างไร?", "How does Airify estimate exposure?")}</h2>
      <div>
        <p>{t("เราใช้ค่าฝุ่นในพื้นที่ที่คุณเลือก ร่วมกับเวลาที่อยู่ในพื้นที่และปริมาณอากาศที่คุณหายใจเข้า เพื่อประเมินว่าคุณอาจสูดฝุ่น PM2.5 เข้าไปเท่าไร", "We use local PM2.5 levels, time spent in the area and the air you breathe in to estimate how much dust you may inhale.")}</p>
        <p>{t("คุณเปลี่ยนพื้นที่หรือปรับเวลาเพื่อเปรียบเทียบผลได้ทันที ส่วนค่าเฉลี่ยต่อวันจะคำนึงถึงน้ำหนักตัวของคุณด้วย", "Change your location or time to compare results. Your daily average also accounts for your body weight.")}</p>
      </div>
    </section>
  </div>
}
