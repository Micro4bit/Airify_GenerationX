import { createContext, useContext, useEffect, useState } from 'react'

const Language = createContext(null)
export const useLanguage = () => useContext(Language)

export function LanguageProvider({children}) {
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem('airify.language') === 'en' ? 'en' : 'th' }
    catch { return 'th' }
  })
  const t = (th, en) => language === 'en' ? en : th
  useEffect(() => {
    document.documentElement.lang = language
    document.title = language === 'en' ? 'Airify · Daily PM2.5 exposure' : 'Airify · เข้าใจฝุ่นในแต่ละวัน'
    try { localStorage.setItem('airify.language', language) } catch { /* Session only */ }
  }, [language])
  return <Language.Provider value={{language,setLanguage,t}}>{children}</Language.Provider>
}

export function LanguageSwitch() {
  const {language, setLanguage,t} = useLanguage()
  return <div className="language-switch" role="group" aria-label={t('ภาษา','Language')}>
    {['th','en'].map(code => <button key={code} type="button" lang={code}
      aria-label={code === 'th' ? 'ไทย' : 'English'} aria-pressed={language === code}
      onClick={() => setLanguage(code)}>{code.toUpperCase()}</button>)}
  </div>
}
