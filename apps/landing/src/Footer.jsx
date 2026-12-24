import { useLanguage } from './Language.jsx'
import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Asterisk } from 'lucide-react'
import './footer.css'

export default function Footer({navigate}) {
  const { t } = useLanguage()
  const word = useRef(null)
  const measure = useRef(null)
  const [time, setTime] = useState('')
  useEffect(() => {
    const tick = () => setTime(new Intl.DateTimeFormat('en-GB', {
      hour:'2-digit', minute:'2-digit', timeZone:'Asia/Bangkok',
    }).format(new Date()))
    tick()
    const timer = setInterval(tick, 15000)
    const box = word.current
    const fit = () => {
      const width = measure.current?.getBoundingClientRect().width
      if (width) box.style.setProperty('--word-size', box.clientWidth / width * 100 + 'px')
    }
    fit()
    const resize = new ResizeObserver(fit)
    resize.observe(box)
    let active = true
    document.fonts.ready.then(() => {if(active) fit()})
    return () => {active = false;clearInterval(timer);resize.disconnect()}
  }, [])
  return <footer className="word-footer">
    <div className="footer-inner">
      <div className="footer-top">
        <div className="footer-intro">
          <a className="brand" href="#top"><Asterisk/>Airify</a>
          <p>{t("เข้าใจฝุ่นในพื้นที่ของคุณ", "Understand local air quality")}<br/>{t("และการรับสัมผัสในแต่ละวัน", "and your daily exposure.")}</p>
        </div>
        <nav aria-label={t("ลิงก์ท้ายเว็บไซต์", "Footer links")} className="footer-links">
          <div><h3>Airify</h3><a href="#areas">{t("เลือกพื้นที่", "Locations")}</a><a href="#example">{t("ประเมินการรับฝุ่น", "Estimate exposure")}</a></div>
          <div><h3>{t("เรียนรู้", "Learn")}</h3><a href="#method">{t("วิธีประเมิน", "How it works")}</a><a href="#faq">{t("คำถามที่พบบ่อย", "FAQ")}</a></div>
          <div><h3>{t("บัญชี", "Account")}</h3><a href="/login" onClick={event => {event.preventDefault();navigate('/login')}}>{t("เข้าสู่ระบบ", "Log in")}</a></div>
        </nav>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Airify</span>
        <div><span>Bangkok <time>{time}</time></span>
          <button onClick={() => window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>{t("กลับด้านบน ", "Back to top ")}<ArrowUp size={15}/></button>
        </div>
      </div>
    </div>
    <div className="footer-word" ref={word} aria-hidden="true"
      onPointerMove={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        event.currentTarget.style.setProperty('--light-x',event.clientX - rect.left + 'px')
        event.currentTarget.style.setProperty('--light-y',event.clientY - rect.top + 'px')
      }}>
      <span className="word-measure" ref={measure}>Airify</span>
      <span className="word-letters">Airify</span>
    </div>
  </footer>
}
