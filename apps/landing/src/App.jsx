import { useLanguage, LanguageSwitch } from './Language.jsx'
import Footer from './Footer.jsx'
import { SiApple, SiAndroid } from '@icons-pack/react-simple-icons'
import { ArrowDown, ArrowUp, Asterisk, ChevronDown, Clock, Cloud, Heart, MapPin, Menu, Plus, Sparkle, Wind, X } from 'lucide-react'
import './motion.css'
import Explore from './Explore.jsx'
import LoginPage from './LoginPage.jsx'
import { useEffect, useRef, useState } from 'react'
import Journey from './Journey.jsx'

const web = '/health'

function Sky({side, simple}) {
  return <div aria-hidden="true" className={'sky ' + side}>
    <div className="friend"><i/><i/><b/></div>
    {!simple && <>
      <span><Sparkle size="1em" fill="currentColor"/></span><span><Sparkle size="1em" fill="currentColor"/></span><span><Heart size="1em" fill="currentColor"/></span><span><Sparkle size="1em" fill="currentColor"/></span>
      <div className="leaf"/><div className="wind"><Wind size="0.8em"/></div>
    </>}
  </div>
}

function Device({mobile}) {
  return <div className="screen" aria-hidden="true">
    <div className={mobile ? 'phone' : 'browser'}>
      <div className="toolbar"/>
      {!mobile && <div className="sidebar"><Asterisk size="1em"/> Airify<i/><i/><i/></div>}
      <div className="mini">
        {[Cloud, MapPin, Clock, Wind, Heart].map((Icon, index) =>
          <div key={index}><b><Icon size="1em"/></b><i/></div>)}
      </div>
    </div>
    {mobile && <div className="sticker"><div className="friend"><i/><i/><b/></div>PM2.5</div>}
  </div>
}

export default function App() {
  const { t } = useLanguage()
  const questions = [
    [t("ค่าฝุ่นมาจากไหน", "Where does the PM2.5 data come from?"), t("แผนที่แสดงค่าเฉลี่ยจากสถานี Air4Thai ตามเวลาที่ระบุ ส่วนเครื่องคำนวณในหน้านี้ใช้ค่าฝุ่นจากสถานีเพื่อเปรียบเทียบพื้นที่และเวลา", "The map shows Air4Thai station averages at the displayed time. The calculator uses station readings to compare places and durations.")],
    [t("ค่าเฉลี่ยต่อวันหมายถึงอะไร", "What does the daily average mean?"), t("เป็นปริมาณฝุ่นที่คุณอาจสูดเข้าไปต่อวันต่อน้ำหนักตัว 1 กิโลกรัม โดยสมมติว่าค่าฝุ่นคงที่และคุณอยู่ในพื้นที่ตามเวลาที่เลือกทุกวันตลอดปี", "It estimates the dust you inhale per kilogram of body weight per day, assuming the same conditions and duration every day for a year.")],
    [t("ข้อมูลที่กรอกถูกประมวลผลที่ไหน", "Where is my data processed?"), t("Airify ใช้น้ำหนัก เวลา และอัตราการหายใจที่คุณกรอกเพื่อคำนวณผลในเบราว์เซอร์บนอุปกรณ์ของคุณ", "Airify uses your weight, time and breathing volume to calculate results in your browser.")],
  ]
  const dialog = useRef(null)
  const noticeDialog = useRef(null)
  const dropdownRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [platform, setPlatform] = useState('iOS')
  const [downloadNotice, setDownloadNotice] = useState(false)
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => {
    fetch('/api/member/session',{method:'POST',headers:{'Content-Type':'application/json','X-Airify':'1'},body:'{}'})
      .then(r => setLoggedIn(r.ok)).catch(() => {})
  },[])
  const [route, setRoute] = useState(() => window.location.pathname)

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (route === '/login' || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('arrived')
        observer.unobserve(entry.target)
      }
    }, {rootMargin: '0px 0px -5% 0px'})
    document.querySelectorAll('#top section, .feature, .preview-phone').forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [route])

  useEffect(() => {
    if (!dropdownOpen) return
    function onPointerDown(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false)
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') setDropdownOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [dropdownOpen])

  useEffect(() => {
    if (loggedIn && route === '/login') window.location.replace(web)
  }, [loggedIn, route])

  function navigate(path) {
    if (loggedIn && path === '/login') {
      window.location.replace(web)
      return
    }
    setMenuOpen(false)
    setDropdownOpen(false)
    if (noticeDialog.current?.open) noticeDialog.current.close()
    if (dialog.current?.open) dialog.current.close()
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path)
    }
    setRoute(path)
    window.scrollTo({ top: 0 })
  }

  function start() {
    setMenuOpen(false)
    dialog.current.showModal()
  }

  if (route === '/login' || route === '/signup') {
    return <LoginPage
      onBack={() => navigate('/')}
      onLoginSuccess={() => window.location.replace(web)}
    />
  }

  return <>
    <header className="site-bar">
      <a className="brand" href="#top"><Asterisk/>Airify</a>
      <button className="menu-toggle" aria-label={t("เมนู", "Menu")} aria-expanded={menuOpen}
        aria-controls="site-links" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
      <nav id="site-links" data-open={menuOpen}>
        <div className="nav-dropdown" ref={dropdownRef} data-open={dropdownOpen}>
          <button
            type="button"
            className="nav-dropdown-trigger"
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
            onClick={() => setDropdownOpen(open => !open)}
          >{t("แหล่งความรู้ ", "Resources ")}<ChevronDown size={15} />
          </button>
          <div className="nav-dropdown-menu" role="menu" onClick={() => { setDropdownOpen(false); setMenuOpen(false) }}>
            <a role="menuitem" href="#areas">{t("พื้นที่", "Locations")}</a>
            <a role="menuitem" href="#example">{t("คำนวณการรับฝุ่น", "Estimate exposure")}</a>
            <a role="menuitem" href="#method">{t("วิธีประเมิน", "How it works")}</a>
            <a role="menuitem" href="#faq">{t("คำถามที่พบบ่อย", "FAQ")}</a>
          </div>
        </div>
      </nav>
      <div className="header-actions">
        <LanguageSwitch/>
        <a className="pill light" href="/login" onClick={e => { e.preventDefault(); navigate('/login') }}>{t("เข้าสู่ระบบ", "Log in")}</a>
        <button onClick={start}>{t("เริ่มใช้งาน", "Get started")}</button>
      </div>
    </header>
    <main id="top">
      <div className="hero">
        <Sky side="left"/>
        <Sky side="right"/>
        <div className="air-friends" aria-hidden="true">
          <div className="sprout"><i/></div>
          <div className="droplet"><i/></div>
          <div className="butterfly"/>
          <div className="butterfly coral"/>
        </div>
        <div className="copy">
          <h1>{t("ในแต่ละวัน", "How much dust")}<br/>{t("เรารับฝุ่นแค่ไหน?", "do you breathe in?")}</h1>
          <p>{t("ฝุ่นอาจส่งผลต่อสุขภาพมากกว่าที่เราคิด ใช้ Airify", "Airify helps you estimate how much PM2.5")}<br/>{t("เพื่อประเมินปริมาณมลพิษในแต่ละวันที่ได้รับ", "you breathe in each day.")}</p>
          <div className="download-control">
            <button className="platform-switch" type="button" role="switch"
              aria-label={t("เลือก Android แทน iOS", "Switch from iOS to Android")} aria-checked={platform === 'Android'}
              onClick={() => {setPlatform(platform === 'iOS' ? 'Android' : 'iOS'); setDownloadNotice(false)}}>
              <span className="switch-thumb">
                <SiApple className="switch-apple" size={18} aria-hidden="true"/>
                <SiAndroid className="switch-android" size={18} aria-hidden="true"/>
              </span>
            </button>
            <button className="download-button" data-platform={platform} onClick={() => setDownloadNotice(true)}>
              Download on
              <span className="platform-word" aria-hidden="true">
                <span className="platform-words"><span>iOS</span><span>Android</span></span>
              </span>
              <span className="visually-hidden">{platform}</span>
            </button>
          </div>
          <a className="pill light" href="#dust-map">{t("ข้อมูลเพิ่มเติม ", "Learn more ")}<ArrowDown size={16}/></a>
          <div className="download-status" role="status">{downloadNotice && t("แอปกำลังอยู่ในขั้นพัฒนา", "The app is still in development.")}</div>
        </div>
      </div>
      <Explore/>
      <Journey/>
      <section id="faq">
        <h2>{t("คำถามที่พบบ่อย", "Frequently asked questions")}</h2>
        <div>{questions.map(([title, answer]) =>
          <details key={title}><summary><Plus size={18}/>{title}</summary><p>{answer}</p></details>)}</div>
      </section>
      <section className="closing">
        <Sky side="left" simple/><Sky side="right" simple/>
        <h2>{t("เริ่มต้นกับ Airify", "Get started with Airify")}</h2>
        <button onClick={start}>{t("เลือกแพลตฟอร์ม", "Choose a platform")}</button>
      </section>
    </main>
    <Footer navigate={navigate}/>
    <dialog className="platform-dialog" ref={dialog} aria-labelledby="title" onClick={event => {
      if (event.target === dialog.current) dialog.current.close()
    }}>
      <div className="panel">
        <div className="row"><h2 id="title">{t("เลือกแพลตฟอร์ม", "Choose a platform")}</h2>
          <button aria-label={t("ปิด", "Close")} onClick={() => dialog.current.close()}><X/></button>
        </div>
        <div className="choices">
          <button onClick={() => noticeDialog.current.showModal()}>
            <Device mobile/><strong>{t("แอป", "App")}</strong> <small>Mobile</small>
            <span>{t("สำหรับโทรศัพท์มือถือ", "For mobile devices")}</span>
          </button>
          <a
            href={loggedIn ? web : '/login'}
            onClick={e => {
              if (!loggedIn) {
                e.preventDefault()
                navigate('/login')
              }
            }}
          ><Device/><strong>{t("เว็บ", "Web")}</strong> <small>Web</small><span>{t("ประเมินการรับฝุ่น", "Estimate your exposure")}</span></a>
        </div>
      </div>
    </dialog>
    <dialog className="notice-dialog" ref={noticeDialog} aria-labelledby="notice-title" onClick={event => {
      if (event.target === noticeDialog.current) noticeDialog.current.close()
    }}>
      <div className="panel">
        <div className="row"><h2 id="notice-title">{t("แจ้งเตือน", "Notice")}</h2>
          <button aria-label={t("ปิด", "Close")} onClick={() => noticeDialog.current.close()}><X/></button>
        </div>
        <p className="notice-text">{t("แอปกำลังอยู่ในขั้นพัฒนา", "The app is still in development.")}</p>
        <div className="notice-actions">
          <button className="notice-confirm" onClick={() => noticeDialog.current.close()}>{t("ตกลง", "OK")}</button>
        </div>
      </div>
    </dialog>
  </>
}
