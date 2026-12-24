import { useLanguage } from './Language.jsx'
import Thailand from "./Thailand.jsx"
import { ArrowRight, Check, Clock, MapPin, Store, Trees, Waves, Weight, Wind } from 'lucide-react'
import './explore.css'


function Feature({ title, description, children }) {
  return <div className="feature">
    <div className="illustration" aria-hidden="true">{children}</div>
    <h3>{title}</h3>
    <p>{description}</p>
  </div>
}

export default function Explore() {
  const { t } = useLanguage()
  const inputs = [
    [MapPin, t("พื้นที่", "Location"), t("คำนวณค่าฝุ่นในพื้นที่ของคุณจาก GPS", "Check local PM2.5 using GPS")],
    [Clock, t("เวลา", "Time"), t("ติดตามไทม์ไลน์ของคุณในทุกพื้นที่เสี่ยง", "Track time in affected areas")],
    [Weight, t("น้ำหนักและส่วนสูง", "Weight and height"), t("น้ำหนักและส่วนสูงใช้บอกความเสี่ยงได้", "Personalize your estimate")],
    [Wind, t("ผลการประเมิน", "Results"), t("ระบุปริมาณมลพิษที่อาจได้รับต่อชั่วโมง", "See estimated exposure per hour")],
  ]
  return <section className="explore" aria-labelledby="explore-title">
    <h2 id="explore-title">{t("Airify ผู้ช่วยติดตามสุขภาพของคุณ", "Airify, your daily health companion")}</h2>
    <div className="features">
      <Feature title={t("ระบบที่ออกแบบมาเพื่อคุณ", "Built around you")} description={t("ระบบที่เข้าใจง่ายไม่ซับซ้อนและแม่นยำ", "Simple steps to understand your exposure.")}>
        <div className="input-list">
          {inputs.map(([Icon, name, hint]) =>
            <div key={name}><b><Icon size={18}/></b><div>{name}<small>{hint}</small></div></div>)}
        </div>
      </Feature>
      <Feature title={t("คุ้มครองข้อมูลส่วนตัว", "Your privacy")} description={t("ปกป้องและคุ้มครองข้อมูลส่วนบุคคลตามกฎหมาย PDPA", "Personal data protection under Thailand’s PDPA.")}>
        <strong className="local-check"><Check size={18}/>{t(" คุ้มครองข้อมูลส่วนบุคคล", " Data protection")}</strong>
      </Feature>
      <Feature title={t("อ่านผลได้ในสามขั้น", "Three simple steps")} description={t("เลือกพื้นที่ ปรับข้อมูล แล้วดูปริมาณฝุ่นเฉลี่ยต่อวันต่อน้ำหนักตัว", "Choose a location, adjust your details and see your daily exposure per kilogram.")}>
        <div className="progress-list">
          {[t("เลือกพื้นที่", "Choose a location"), t("ปรับข้อมูล", "Adjust details"), t("ดูผลประเมิน", "View results")].map(step => <div key={step}><b><Check size={13} strokeWidth={3}/></b>{step}</div>)}
        </div>
      </Feature>
      <Feature title={t("ตรวจสอบความเสี่ยง", "Time and exposure")} description={t("ตรวจสอบความเสี่ยงเมื่ออยู่ในพื้นที่ที่มีฝุ่นควันหนาแน่น", "See how time in polluted areas affects your exposure.")}>
        <div className="duration">{t("เวลาในพื้นที่ ", "Time in the area ")}<b>1 <ArrowRight size={19}/>{t(" 3 ชม.", " 3 hr")}</b></div>
      </Feature>
      <Feature title={t("สำรวจแต่ละพื้นที่", "Explore locations")} description={t("สำรวจพื้นที่ก่อนออกไปทำกิจกรรมกลางแจ้งหรือจุดหมายที่ต้องการไป", "Check your destination before heading outdoors.")}>
        <div className="places"><b><Trees/></b><b><Waves/></b><b><Store/></b></div>
      </Feature>
    </div>
    <h2 className="dust-title" id="dust-map">{t("เข้าใจฝุ่น PM2.5 ในชีวิตประจำวัน", "Understanding everyday PM2.5 exposure")}</h2>
    <Thailand/>
  </section>
}
