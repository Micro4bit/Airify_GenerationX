import englishNames from './thai-names-en.json'
import { useLanguage } from './Language.jsx'
import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { country, provinces } from './thai-grid.json'
import './thailand.css'




function tiles(grid) {
  const paths = {}
  grid.cells.forEach((code, index) => {
    if (!code) return
    const row = Math.floor(index / grid.cols)
    const x = 6 + 10 * (index % grid.cols) + (row % 2) * 5
    const y = 6 + row * 8.66
    paths[code] = (paths[code] || '') + 'M' + x + ' ' + y.toFixed(2) + 'l5 2.89v5.77l-5 2.89-5-2.89v-5.77Z'
  })
  return paths
}

export default function Thailand() {
  const { t, language } = useLanguage()
  const regions = {
    North: [t("เหนือ", "North"), '#3c91d5'],
    Northeast: [t("ตะวันออกเฉียงเหนือ", "Northeast"), '#8c78d7'],
    Central: [t("กลาง", "Central"), '#18b697'],
    East: [t("ตะวันออก", "East"), '#ec8597'],
    West: [t("ตะวันตก", "West"), '#ebad40'],
    South: [t("ใต้", "South"), '#27b9d9'],
  }
  const [province, setProvince] = useState('')
  const [district, setDistrict] = useState('')
  const [hover, setHover] = useState('')
  const selected = provinces[province]
  const grid = selected || country
  const paths = useMemo(() => tiles(grid), [grid])
  const names = selected ? selected.districts : provinces
  const provinceName = code => t(provinces[code].name, englishNames[code])
  const provinceOptions = useMemo(() => {
    const locale = language
    const label = id => locale === 'en' ? englishNames[id] : provinces[id].name
    return Object.keys(provinces).sort((a,b) => label(a).localeCompare(label(b), locale))
  }, [language])
  const name = code => selected
    ? t((province === '10' ? 'เขต' : 'อำเภอ') + names[code], englishNames[code] + ' District')
    : provinceName(code)
  const region = selected?.region || provinces[hover]?.region
  const active = hover || district
  const [report, setReport] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch('/data/air-stations.json', {cache:'no-store', signal:controller.signal})
        if (!response.ok) throw Error()
        const data = await response.json()
        data.areas={}
        const add=(key,value)=>{
          const total=data.areas[key]??={sum:0,count:0}
          total.sum+=value
          total.count++
        }
        for(const {area,value} of data.readings) {
          add('all',value)
          const parts=area.split(',')
          const province=parts.length>1?parts.pop().trim().replace(/^จ\.\s*/,'').normalize():''
          const address=parts.join(' ')
          const id=address.includes('เขต') && (!province || province.startsWith('กรุงเทพ')) ? '10' :
            Object.keys(provinces).find(k=>provinces[k].name.normalize()===province)
          if(!id) continue
          add(id,value)
          const district=address.split(id==='10'?'เขต':'อ.').pop().trim()
          const {name,districts}=provinces[id]
          const code=Object.keys(districts).find(k=>districts[k]===(district==='เมือง'?'เมือง'+name:district))
          if(code) add(id+'/'+code,value)
        }
        if (!data.areas?.all || !Number.isFinite(data.time)) throw Error()
        setReport(data)
      } catch {
        if (!controller.signal.aborted) setReport(false)
      }
    }
    load()
    const timer = setInterval(load, 300000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [])
  const area = selected ? active ? province + '/' + active : province : active || 'all'
  const reading = report?.areas?.[area]
  const place = active ? name(active) : selected ? provinceName(province) : t("ทั่วประเทศ", "Nationwide")
  const timestamp = report && new Date(report.time).toLocaleString(t('th-TH','en-GB'), {
    timeZone:'Asia/Bangkok', day:'numeric', month:'short', year:'2-digit', hour:'2-digit', minute:'2-digit'
  })
  function selectProvince(code) {
    setHover('')
    setProvince(code)
    setDistrict('')
  }
  function selectArea(code) {
    setHover('')
    if (selected) setDistrict(code)
    else selectProvince(code)
  }
  return <div className="thai-layout">
    <div className="thai-map">
      <div className="map-tools">
        {selected && <button onClick={() => selectProvince('')}><ChevronLeft size={16}/>{t("ย้อนกลับ", "Back")}</button>}
        <select aria-label={t("เลือกจังหวัด", "Choose a province")} value={province} onChange={e => selectProvince(e.target.value)}>
          <option value="">{t("ทุกจังหวัด", "All provinces")}</option>
          {provinceOptions.map(id => <option key={id} value={id}>{provinceName(id)}</option>)}
        </select>
        <div className="air-average">
          <strong>{place}{t(" · PM2.5 เฉลี่ย", " · Average PM2.5")}</strong>
          <span>{reading ? (reading.sum / reading.count).toFixed(1) + ' µg/m³' :
            report === null ? t("กำลังโหลด", "Loading") : report ? t("ไม่มีข้อมูลในรอบนี้", "No data for this period") : t("โหลดข้อมูลไม่ได้", "Unable to load data")}</span>
          <small>Air4Thai{reading && ' · ' + reading.count + t(" สถานี", " stations")}{timestamp && ' · ' + timestamp}</small>
        </div>
      </div>
      <svg className="thai-grid" viewBox={'0 0 ' + (grid.cols * 10 + 5) + ' ' + (grid.cells.length / grid.cols * 8.66 + 12)}
        aria-label={selected ? provinceName(province) : t("ประเทศไทย 6 ภาค", "Thailand’s six regions")} onPointerLeave={() => setHover('')}>
        {Object.entries(paths).map(([code, path], index) => {
          const group = selected?.region || provinces[code].region
          const muted = selected ? active && active !== code : region && group !== region
          return <path aria-label={name(code)} key={code} d={path} tabIndex={0} role="button"
            onFocus={() => setHover(code)} onBlur={() => setHover('')}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectArea(code) }
            }} fill={regions[group][1]}
            opacity={muted ? .21 : selected && !active ? .55 + index % 4 * .15 : 1}
            className={active === code ? 'highlight' : ''}
            onPointerMove={e => {if (e.pointerType !== 'touch') setHover(code)}}
            onClick={() => selectArea(code)}/>
        })}
      </svg>
      <div className="map-caption" aria-live="polite">
        {active ? t("ภาค", "") + regions[region][0] + ' · ' + name(active) : selected ? t("เลือกเขตหรืออำเภอใน", "Choose a district in ") + provinceName(province) : ''}
      </div>
    </div>
    <div className="dust-copy">
      <h3>{t("ทำไมฝุ่นถึงส่งผลต่อสุขภาพ?", "How does PM2.5 affect your health?")}</h3>
      <p>{t("PM2.5 มีขนาดเล็กจนแทรกซึมลึกถึงปอดและระบบไหลเวียนเลือดได้ งานวิเคราะห์ของ Berkeley Earth (Muller & Muller, 2015) ประมาณการว่าการหายใจรับฝุ่น PM2.5 เฉลี่ย 22 µg/m³ ตลอด 24 ชั่วโมง มีความเสี่ยงต่อสุขภาพในระยะยาวเทียบเท่าการสูบบุหรี่ประมาณ 1 มวนต่อวัน — ในหลายพื้นที่ของไทย เช่น กรุงเทพฯ และภาคเหนือ จึงเปรียบได้เหมือนถูกบังคับให้สูบบุหรี่ทั้งที่ไม่ได้สูบ", "PM2.5 can reach deep into your lungs and enter your bloodstream. Berkeley Earth (Muller & Muller, 2015) estimated that long-term exposure to an average of 22 µg/m³ over 24 hours carries roughly the health risk of smoking one cigarette a day.")}</p>
      <p>{t("แต่ละจังหวัดและภูมิภาคบนแผนที่มีระดับฝุ่นและช่วงเวลาที่เผชิญต่างกัน ยิ่งอยู่ในพื้นที่เสี่ยงนานหรือหายใจรับอากาศมาก ปริมาณมลพิษที่สะสมในแต่ละวันก็ยิ่งสูงขึ้น", "Dust levels vary by location and time. The longer you stay in polluted air and the more air you breathe, the more dust you may inhale.")}</p>
      <div className="region-key">{Object.entries(regions).map(([id,[label,color]]) =>
        <span key={id}><i style={{background:color}}/>{label}</span>)}</div>
      <div className="dust-links">
        <a href="https://berkeleyearth.org/air-pollution-and-cigarette-equivalence/">{t("อ่านงานวิเคราะห์ PM2.5 กับบุหรี่จาก Berkeley Earth", "Read the Berkeley Earth analysis")}</a>
        <a href="https://www.epa.gov/pm-pollution/health-and-environmental-effects-particulate-matter-pm">{t("อ่านเรื่องผลกระทบต่อสุขภาพจาก US EPA", "Read about health effects at the US EPA")}</a>
      </div>
    </div>
  </div>
}
