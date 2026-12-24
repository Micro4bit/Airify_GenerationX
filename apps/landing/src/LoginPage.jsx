import { useLanguage } from './Language.jsx'
import { TH, US, GB, SG, JP, KR, AU, DE, FR, NL, CH, CA, HK, TW, MY, ID, VN, PH, IN, AE } from 'country-flag-icons/react/3x2'
import { Check, Search, ChevronLeft, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import './LoginPage.css'

const COUNTRIES = [
  { code: 'TH', name: 'Thailand', dial: '+66' },
  { code: 'US', name: 'United States', dial: '+1' },
  { code: 'GB', name: 'United Kingdom', dial: '+44' },
  { code: 'SG', name: 'Singapore', dial: '+65' },
  { code: 'JP', name: 'Japan', dial: '+81' },
  { code: 'KR', name: 'South Korea', dial: '+82' },
  { code: 'AU', name: 'Australia', dial: '+61' },
  { code: 'DE', name: 'Germany', dial: '+49' },
  { code: 'FR', name: 'France', dial: '+33' },
  { code: 'NL', name: 'Netherlands', dial: '+31' },
  { code: 'CH', name: 'Switzerland', dial: '+41' },
  { code: 'CA', name: 'Canada', dial: '+1' },
  { code: 'HK', name: 'Hong Kong', dial: '+852' },
  { code: 'TW', name: 'Taiwan', dial: '+886' },
  { code: 'MY', name: 'Malaysia', dial: '+60' },
  { code: 'ID', name: 'Indonesia', dial: '+62' },
  { code: 'VN', name: 'Vietnam', dial: '+84' },
  { code: 'PH', name: 'Philippines', dial: '+63' },
  { code: 'IN', name: 'India', dial: '+91' },
  { code: 'AE', name: 'United Arab Emirates', dial: '+971' },
]

const FLAGS = { TH, US, GB, SG, JP, KR, AU, DE, FR, NL, CH, CA, HK, TW, MY, ID, VN, PH, IN, AE }

function CountryFlag({code}) {
  const Flag = FLAGS[code]
  return <span className="fl-flag" aria-hidden="true"><Flag preserveAspectRatio="xMidYMid slice"/></span>
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isPhoneInput(val) {
  const trimmed = val.trim()
  if (!trimmed) return false
  if (trimmed.includes('@') || /[a-zA-Z]/.test(trimmed)) return false
  return /^[\d+\s()-]+$/.test(trimmed)
}

function normalizeDigits(val) {
  return val.replace(/\D/g, '')
}

function BrandMark() {
  return <div className="fl-logo-box" aria-hidden="true">
    <div className="friend"><i/><i/><b/></div>
  </div>
}

export default function LoginPage({ onBack, onLoginSuccess }) {
  const { t } = useLanguage()
  const [register, setRegister] = useState(location.pathname === '/signup')
  const [codeSent, setCodeSent] = useState(false)
  const [step, setStep] = useState('identifier') // 'identifier' | 'otp'
  const [value, setValue] = useState('')
  const [country, setCountry] = useState(COUNTRIES[0])
  const [draftCountry, setDraftCountry] = useState(COUNTRIES[0])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [resendIn, setResendIn] = useState(30)
  const inputRef = useRef(null)
  const otpRefs = useRef([])

  const phoneMode = useMemo(() => isPhoneInput(value), [value])
  const rawDigits = normalizeDigits(value)
  const digits = value.trim().startsWith(country.dial)
    ? rawDigits.slice(country.dial.length - 1)
    : rawDigits
  const thaiPhone = phoneMode && country.code === 'TH'
  const formatted = thaiPhone && digits && (!value.startsWith('+') || value.startsWith('+66'))
    ? digits.replace(/^(0?\d{2})(\d{1,3})?(\d+)?$/, (_, prefix, middle, end) =>
        [prefix, middle, end].filter(Boolean).join(' '))
    : value
  const isValidEmail = useMemo(() => EMAIL_RE.test(value.trim()), [value])
  const isValidPhone = thaiPhone
    ? /^0?[1-9]\d{8}$/.test(digits)
    : phoneMode && digits.length >= 8 && digits.length <= 15
  const validIdentifier = isValidEmail || isValidPhone
  const passwordRef = useRef(null)
  const [hasPassword, setHasPassword] = useState(false)
  const canContinue = validIdentifier && hasPassword

  const displayTarget = useMemo(() => {
    if (isValidPhone) return `${country.dial} ${digits.replace(/^0+/, '')}`
    return value.trim()
  }, [isValidPhone, country.dial, digits, value])

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return COUNTRIES
    return COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dial.includes(q) ||
        c.code.toLowerCase().includes(q),
    )
  }, [search])

  useEffect(() => {
    if (step === 'identifier') {
      inputRef.current?.focus()
    } else if (step === 'otp') {
      setTimeout(() => otpRefs.current[0]?.focus(), 80)
    }
  }, [step])

  useEffect(() => {
    if (step !== 'otp' || resendIn <= 0) return
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [step, resendIn])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && pickerOpen) setPickerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pickerOpen])

  function handleIdentifierChange(e) {
    const field = e.target
    const next = field.value
    const before = next.slice(0, field.selectionStart)
    if (isPhoneInput(next) && country.code === 'TH' && !next.startsWith('+')) {
      const count = normalizeDigits(before.replace(/^\+66/, '')).length
      requestAnimationFrame(() => {
        if (field !== document.activeElement) return
        let pos = 0
        while (pos < field.value.length && normalizeDigits(field.value.slice(0, pos)).length < count) pos++
        field.setSelectionRange(pos, pos)
      })
    }
    setError('')
    setHasPassword(false)
    setValue(thaiPhone && !isPhoneInput(next) ? next.replace(/ /g, '') : next)
    if (next.startsWith('+1')) {
      const us = COUNTRIES.find((c) => c.code === 'US')
      if (us) setCountry(us)
    } else if (next.startsWith('+66')) {
      const th = COUNTRIES.find((c) => c.code === 'TH')
      if (th) setCountry(th)
    }
  }

  async function authenticate(action) {
    if (loading) return
    setLoading(true)
    setError('')
    const password = passwordRef.current?.value
    const unavailable = t('ระบบบัญชียังไม่พร้อมใช้งาน กรุณาลองใหม่ภายหลัง', 'Account services are unavailable. Please try again later.')
    try {
      if (isValidPhone) return setError(t('ยังไม่เปิดให้ใช้ SMS กรุณาใช้อีเมล', 'SMS is unavailable. Please use email.'))
      const response = await fetch('/api/member/' + action, {
        method:'POST', headers:{'Content-Type':'application/json','X-Airify':'1'},
        body:JSON.stringify({email:value.trim(), password:action==='signup'||action==='login'?password:undefined, token:action==='verify'?otp.join(''):undefined}),
        signal:AbortSignal.timeout(15000)
      })
      if (response.status === 429) return setError(t('ทำรายการบ่อยเกินไป กรุณาลองอีกครั้งใน 10 นาที','Please retry in 10 minutes.'))
      if (response.status === 404) return setError(t('ไม่พบบัญชีนี้ กรุณาลงทะเบียนก่อน','Account not found. Please sign up first.'))
      if (response.status === 409) return setError(t('มีบัญชีนี้แล้ว กรุณาเข้าสู่ระบบ','Account exists. Please log in.'))
      if (response.status === 401) return setError(action==='verify' ? t('รหัสไม่ถูกต้องหรือหมดอายุ','Invalid or expired code') : t('อีเมลหรือรหัสผ่านไม่ถูกต้อง','Invalid email or password'))
      if (!response.ok) return setError(unavailable)
      await response.json()
      if (action === 'signup' || action === 'resend') {
        setCodeSent(true)
        setOtp(Array(6).fill(''))
        setResendIn(30)
        setStep('otp')
      } else onLoginSuccess()
    } catch {
      setError(unavailable)
    } finally {
      setLoading(false)
    }
  }

  function handleIdentifierSubmit(e) {
    e.preventDefault()
    if (loading) return
    if (!validIdentifier) {
      setError(t("กรุณากรอกอีเมลให้ถูกต้อง", "Enter a valid email address."))
      return
    }
    if (!canContinue || !passwordRef.current?.value) {
      passwordRef.current?.focus()
      return
    }
    if (register && passwordRef.current.value.length < 8) {
      setError(t('ตั้งรหัสผ่านอย่างน้อย 8 ตัวอักษร', 'Use at least 8 characters.'))
      return
    }
    authenticate(register ? 'signup' : 'login')
  }

  function handleOtpChange(idx, raw) {
    const cleaned = raw.replace(/\D/g, '')
    setError('')
    if (cleaned.length > 1) {
      const next = [...otp]
      cleaned
        .slice(0, 6)
        .split('')
        .forEach((ch, i) => {
          if (idx + i < 6) next[idx + i] = ch
        })
      setOtp(next)
      const focusIdx = Math.min(idx + cleaned.length, 5)
      otpRefs.current[focusIdx]?.focus()
      return
    }
    const next = [...otp]
    next[idx] = cleaned
    setOtp(next)
    if (cleaned && idx < 5) otpRefs.current[idx + 1]?.focus()
  }

  function handleOtpKeyDown(idx, e) {
    if (e.key === 'Backspace' && !otp[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus()
    }
  }

  function openPicker() {
    setDraftCountry(country)
    setSearch('')
    setPickerOpen(true)
  }

  function confirmCountry() {
    if (country.code !== draftCountry.code) setHasPassword(false)
    setCountry(draftCountry)
    setPickerOpen(false)
    setTimeout(() => inputRef.current?.focus(), 60)
  }

  return (
    <div className="fl-page">
      <button type="button" className="fl-back-home" onClick={onBack}>
        <ChevronLeft size={14}/>{t("กลับ", "Back")}</button>

      <main className="fl-center">
        <div className="fl-column">
          <button
            type="button"
            onClick={onBack}
            aria-label={t("กลับหน้าหลัก", "Back to home")}
            style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}
          >
            <BrandMark />
          </button>

          <div className="fl-heading">
            <h1>
              {step === 'identifier' && (register ? t('ลงทะเบียน Airify', 'Create your Airify account') : t('ยินดีต้อนรับสู่ Airify', 'Welcome to Airify'))}
              {step === 'otp' && (codeSent ? t('ยืนยันการลงทะเบียน','Verify your registration') : t('ส่งรหัสไม่ได้','Verification unavailable'))}
            </h1>
            <p>
              {step === 'identifier' && (validIdentifier ? t("กรอกรหัสผ่านเพื่อดำเนินการต่อ", "Enter your password to continue") : t("กรอกอีเมลหรือเบอร์โทรศัพท์ของคุณ", "Enter your email or phone number"))}
              {step === 'otp' && (
                <>{codeSent ? t("กรอกรหัส 6 หลักที่ส่งไปยัง ", "Enter the six-digit code sent to ") : t("ไม่ได้ส่งรหัสยืนยัน ระบบยืนยันตัวตนยังไม่พร้อมใช้งานสำหรับ ", "No code sent. Verification is unavailable for ")}<strong>{displayTarget}</strong>
                </>
              )}
            </p>
          </div>

          <div className="fl-stage" style={{ minHeight: step === 'otp' ? 168 : validIdentifier ? 196 : 132 }}>
            {step === 'identifier' && (
              <form className="fl-form" onSubmit={handleIdentifierSubmit} noValidate>
                <div className={`fl-input-shell${error ? ' is-error' : ''}`}>
                  <div className={`fl-country-reveal${phoneMode ? ' is-open' : ''}`}>
                    <div className="fl-country-reveal-inner">
                      <button
                        type="button"
                        className="fl-country-trigger"
                        aria-label={`${t("รหัสประเทศ: ", "Country code: ")}${country.name} ${country.dial}`}
                        aria-haspopup="dialog"
                        tabIndex={phoneMode ? 0 : -1}
                        onClick={openPicker} disabled={loading}
                      >
                        <CountryFlag code={country.code}/>
                        <span>{country.dial}</span>
                      </button>
                    </div>
                  </div>
                  <input
                    ref={inputRef} disabled={loading}
                    id="email-or-number"
                    type="text"
                    autoComplete={'username'}
                    placeholder={t("อีเมลหรือเบอร์โทรศัพท์", "Email or phone number")}
                    aria-label={t("อีเมล", "Email")}
                    autoCapitalize="none"
                    spellCheck={false}
                    value={formatted}
                    onChange={handleIdentifierChange}
                  />
                </div>

                {validIdentifier && (
                  <div className="fl-input-shell fl-password-reveal">
                    <input
                      key={country.code + value}
                      ref={passwordRef}
                      type="password"
                      autoComplete={register ? 'new-password' : 'current-password'}
                      placeholder={t("รหัสผ่าน", "Password")}
                      aria-label={t("รหัสผ่าน", "Password")}
                      required
                      disabled={loading}
                      onChange={e => { setError(''); setHasPassword(e.target.value.length > 0) }}
                    />
                  </div>
                )}
                <div className="fl-slot">
                  {canContinue && (
                    <button type="submit" className="fl-btn-primary" disabled={loading}>
                      {loading ? <span className="fl-spinner"/> : register ? t('ขอรหัส OTP', 'Send OTP') : t('ดำเนินการต่อ','Continue')}
                    </button>
                  )}
                  {error && <p role="alert" className="fl-helper is-error">{error}</p>}
                  <p className="fl-helper">
                    {register ? t('มีบัญชีแล้ว? ', 'Already registered? ') : t('ยังไม่มีบัญชี? ', 'New to Airify? ')}
                    <button type="button" disabled={loading} className="fl-register-accent" onClick={() => {
                      setRegister(!register)
                      setError('')
                      setHasPassword(false)
                      if (passwordRef.current) passwordRef.current.value = ''
                      ;(passwordRef.current || inputRef.current)?.focus()
                    }}>{register ? t('เข้าสู่ระบบ','Log in') : t('ลงทะเบียน','Sign up')}</button>
                    {!register && (
                      <>
                        {' · '}
                        <button type="button" disabled={loading} className="fl-register-accent" onClick={() => {
                          setError(t('ระบบรีเซ็ตรหัสผ่านทางอีเมลกำลังเปิดใช้งานเร็วๆ นี้', 'Email password reset is coming soon.'))
                        }}>{t('ลืมรหัสผ่าน', 'Forgot password?')}</button>
                      </>
                    )}
                  </p>
                </div>
              </form>
            )}

            {step === 'otp' && (
              <form
                className="fl-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (codeSent && otp.every(Boolean)) authenticate('verify')
                }}
              >
                <div className={`fl-otp-row${error ? ' is-error' : ''}`}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => (otpRefs.current[i] = el)}
                      className="fl-otp-box" disabled={!codeSent || loading}
                      placeholder=" "
                      onFocus={e => e.currentTarget.select()}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      aria-label={`${t("หลักที่ ", "Digit ")}${i + 1}`}
                      value={digit}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  className="fl-btn-primary"
                  disabled={!codeSent || loading || !otp.every(Boolean)}
                >
                  {loading ? <span className="fl-spinner" /> : t("ยืนยัน", "Verify")}
                </button>

                {error && <p role="alert" className="fl-helper is-error">{error}</p>}
                <div className="fl-otp-actions">
                  <button
                    type="button"
                    className="fl-text-btn" disabled={loading}
                    onClick={() => {
                      setError('')
                      setHasPassword(false)
                      setStep('identifier')
                    }}
                  >{t("เปลี่ยน", "Change")}</button>
                  {codeSent && <><span className="fl-dot" />
                  <button
                    type="button"
                    className="fl-text-btn"
                    disabled={loading || resendIn > 0}
                    onClick={() => authenticate('resend')}
                  >
                    {resendIn > 0 ? `${t("ส่งรหัสอีกครั้งใน ", "Resend in ")}${resendIn}${t(" วินาที", " s")}` : t("ส่งรหัสอีกครั้ง", "Resend code")}
                  </button></>}
                </div>
              </form>
            )}

          </div>
        </div>
      </main>

      {pickerOpen && (
        <div className="fl-backdrop" onClick={() => setPickerOpen(false)}>
          <div
            className="fl-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t("รหัสประเทศ", "Country code")}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fl-modal-head">
              <h2>{t("รหัสประเทศ", "Country code")}</h2>
              <button
                type="button"
                className="fl-close"
                aria-label={t("ปิด", "Close")}
                onClick={() => setPickerOpen(false)}
              >
                <X size={18}/>
              </button>
            </div>

            <div className="fl-search">
              <Search size={18}/>
              <input
                type="search"
                placeholder={t("ค้นหาประเทศ", "Search countries")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </div>

            <div className="fl-country-list-wrap">
              <div className="fl-country-list">
                {filteredCountries.map((c) => {
                  const selected = draftCountry.code === c.code
                  return (
                    <button
                      type="button"
                      key={c.code}
                      className="fl-country-item"
                      onClick={() => setDraftCountry(c)}
                    >
                      <CountryFlag code={c.code}/>
                      <span className="fl-country-meta">
                        <span className="fl-country-name">{c.name}</span>
                        <span className="fl-country-dial">{c.dial}</span>
                      </span>
                      {selected ? (
                        <span className="fl-check" aria-hidden="true">
                          <Check size={12}/>
                        </span>
                      ) : (
                        <span className="fl-check-empty" aria-hidden="true" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <button type="button" className="fl-btn-primary" onClick={confirmCountry}>{t("ตกลง", "OK")}</button>
          </div>
        </div>
      )}
    </div>
  )
}