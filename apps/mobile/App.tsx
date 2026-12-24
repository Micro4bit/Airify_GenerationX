import { useCallback, useEffect, useState } from 'react'
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import * as Location from 'expo-location'
import { s, TabIcon } from './MobileLayout'
import { annualScenario } from '../shared/dose'
import { validateSnapshot } from '../shared/snapshot'
import demo from './demo.json'
import { Account, AccountSettings } from './Account'
import { LungGauge } from './LungGauge'
import { Timeline } from './Timeline'
import { useAccount } from './useAccount'

type Snapshot = {
  observedAt: string
  results: Array<
    { id: string; name: string } & (
      | { status: 'ok'; pm25: number }
      | { status: 'unavailable'; pm25: null }
    )
  >
}

const fields = {
  kg: 'น้ำหนักตัว (กก.)',
  hours: 'เวลาที่อยู่ในพื้นที่ต่อวัน (ชั่วโมง)',
  rate: 'อัตราการหายใจ (ม³/ชั่วโมง)',
}
const keys = Object.keys(fields) as (keyof typeof fields)[]
const parse = (s: string) => Number(s.trim().replace(',', '.'))

const NEARBY_DISTRICTS: Array<{ name: string; lat: number; lon: number; pm25: number }> = [
  { name: 'หลักสี่', lat: 13.8878, lon: 100.5795, pm25: 38.2 },
  { name: 'ดอนเมือง', lat: 13.9168, lon: 100.5974, pm25: 40.5 },
  { name: 'บางเขน', lat: 13.8738, lon: 100.5964, pm25: 36.8 },
  { name: 'จตุจักร', lat: 13.8282, lon: 100.5597, pm25: 39.1 },
  { name: 'ลาดพร้าว', lat: 13.8037, lon: 100.6075, pm25: 35.4 },
  { name: 'ปากเกร็ด', lat: 13.9126, lon: 100.4980, pm25: 34.8 },
  { name: 'เมืองนนทบุรี', lat: 13.8621, lon: 100.5144, pm25: 35.6 },
  { name: 'ปทุมวัน', lat: 13.7449, lon: 100.5301, pm25: 42.3 },
  { name: 'พญาไท', lat: 13.7800, lon: 100.5428, pm25: 41.0 },
  { name: 'ดินแดง', lat: 13.7697, lon: 100.5528, pm25: 43.2 },
  { name: 'คลองเตย', lat: 13.7082, lon: 100.5838, pm25: 44.1 },
  { name: 'บางนา', lat: 13.6682, lon: 100.6140, pm25: 41.8 },
]

function distKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLon = (lon2 - lon1) * rad
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function findNearestDistrict(lat: number, lon: number) {
  let best = NEARBY_DISTRICTS[0]
  let bestKm = distKm(lat, lon, best.lat, best.lon)
  for (const d of NEARBY_DISTRICTS.slice(1)) {
    const km = distKm(lat, lon, d.lat, d.lon)
    if (km < bestKm) {
      best = d
      bestKm = km
    }
  }
  return { ...best, km: bestKm }
}

function getHealthAdvice(pm25: number | null, inhaledUg: number | null) {
  if (pm25 === null || !Number.isFinite(pm25)) {
    return {
      title: 'รอข้อมูลคุณภาพอากาศ',
      badge: 'รอข้อมูล',
      bg: '#f3f5fa',
      color: '#59697d',
      message: 'เปิดตำแหน่ง GPS หรือเลือกพื้นที่เพื่อรับคำแนะนำสุขภาพที่เหมาะกับคุณ',
    }
  }
  const highLoad = inhaledUg !== null && inhaledUg >= 180
  if (pm25 > 50 || highLoad) {
    return {
      title: 'วันนี้อากาศมีค่าฝุ่นเฉลี่ยสูงมาก',
      badge: 'เสี่ยงสูง',
      bg: '#fef2f2',
      color: '#dc2626',
      message:
        'แนะนำให้ใส่หน้ากาก N95 / KF94 ทุกครั้งเมื่อออกนอกอาคาร ลดกิจกรรมกลางแจ้ง และปิดหน้าต่างหรือเปิดเครื่องฟอกอากาศ',
    }
  }
  if (pm25 > 37.5) {
    return {
      title: 'วันนี้อากาศไม่ค่อยดี',
      badge: 'เริ่มเสี่ยง',
      bg: '#fff7ed',
      color: '#ea580c',
      message:
        'ระดับฝุ่นเริ่มสูง แนะนำให้ใส่หน้ากากเมื่ออยู่กลางแจ้ง และหลีกเลี่ยงการออกกำลังกายหนักนอกอาคาร',
    }
  }
  if (pm25 > 25) {
    return {
      title: 'อากาศปานกลาง ควรเฝ้าระวัง',
      badge: 'ปานกลาง',
      bg: '#fefce8',
      color: '#ca8a04',
      message:
        'บุคคลทั่วไปทำกิจกรรมได้ตามปกติ แต่กลุ่มเสี่ยง (เด็ก ผู้สูงอายุ ผู้เป็นภูมิแพ้) ควรเตรียมหน้ากากไว้หากอยู่นาน',
    }
  }
  return {
    title: 'วันนี้อากาศค่อนข้างดี',
    badge: 'ปลอดภัย',
    bg: '#ecfdf5',
    color: '#059669',
    message: 'สามารถทำกิจกรรมกลางแจ้งได้ตามปกติ และติดตามค่าฝุ่นระหว่างวันอย่างต่อเนื่อง',
  }
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 5) return 'สวัสดียามดึก'
  if (hour < 12) return 'สวัสดีตอนเช้า'
  if (hour < 17) return 'สวัสดีตอนบ่าย'
  return 'สวัสดีตอนเย็น'
}


if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true)
}

export default function App() {
  const [area, setArea] = useState(0)
  const [tab, setTab] = useState(0)
  const [inputs, setInputs] = useState({ kg: '70', hours: '2', rate: '0.7' })
  const [snapshot, setSnapshot] = useState<Snapshot>(() =>
    validateSnapshot(demo),
  )
  const [snapshotNotice, setSnapshotNotice] = useState('')
  const [loadingSnapshot, setLoadingSnapshot] = useState(false)
  const [demoLoggedIn, setDemoLoggedIn] = useState(false)
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'ok' | 'denied' | 'error'>('idle')
  const [gpsLabel, setGpsLabel] = useState('')
  const [gpsPm25, setGpsPm25] = useState<number | null>(null)
  const [gpsDist, setGpsDist] = useState<number | null>(null)
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lon: number } | null>(null)
  const [greeting, setGreeting] = useState(() => getGreeting())

  const syncGps = useCallback(async () => {
    setGpsStatus('loading')
    try {
      const perm = await Location.requestForegroundPermissionsAsync()
      if (perm.status !== 'granted') {
        setGpsStatus('denied')
        setGpsLabel('ไม่ได้รับอนุญาตเข้าถึงตำแหน่ง')
        return
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      })
      const { latitude, longitude } = pos.coords
      setGpsCoords({ lat: latitude, lon: longitude })
      const nearest = findNearestDistrict(latitude, longitude)
      setGpsLabel(nearest.name)
      setGpsPm25(nearest.pm25)
      setGpsDist(nearest.km)
      setGpsStatus('ok')
    } catch {
      setGpsStatus('error')
      setGpsLabel('ไม่สามารถดึงตำแหน่ง GPS ได้ในขณะนี้')
    }
  }, [])

  useEffect(() => {
    const id = setInterval(() => setGreeting(getGreeting()), 60000)
    return () => clearInterval(id)
  }, [])
  const snapshotUrl = process.env.EXPO_PUBLIC_SNAPSHOT_URL
  const openArea = useCallback(() => setTab(0), [])
  const openAccount = useCallback(() => setTab(2), [])
  const clearPrivate = useCallback(() => {
    setArea(0)
    setDemoLoggedIn(false)
    setInputs({ kg: '70', hours: '2', rate: '0.7' })
  }, [])
  const account = useAccount(openAccount, openArea, clearPrivate)
  const isLoggedIn = Boolean(account.session) || demoLoggedIn

  useEffect(() => {
    if (isLoggedIn) void syncGps()
  }, [isLoggedIn, syncGps])

  const refresh = useCallback(async () => {
    if (!snapshotUrl) return
    setLoadingSnapshot(true)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 6000)
    try {
      const response = await fetch(snapshotUrl, {
        signal: controller.signal,
        credentials: 'omit',
      })
      if (!response.ok) throw Error('Snapshot unavailable')
      const next: Snapshot = validateSnapshot(await response.json())
      setSnapshot(next)
      setSnapshotNotice('')
    } catch {
      setSnapshotNotice('อัปเดตข้อมูลไม่ได้ กำลังแสดงข้อมูลชุดล่าสุดที่มี')
    } finally {
      clearTimeout(timer)
      setLoadingSnapshot(false)
    }
  }, [snapshotUrl])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const { busy, form, go, setPassword, setOtp } = account
  useEffect(() => {
    if (tab !== 2) {
      setPassword('')
      setOtp('')
    }
  }, [setOtp, setPassword, tab])

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (tab === 0) return false
        if (tab === 2 && busy) return true
        if (tab === 2 && form !== 'login' && form !== 'reset') go('login')
        else {
          Keyboard.dismiss()
          openArea()
        }
        return true
      },
    )
    return () => subscription.remove()
  }, [busy, form, go, openArea, tab])

  const row = snapshot.results[area] ?? snapshot.results[0]
  const [kg, hours, rate] = [
    parse(inputs.kg),
    parse(inputs.hours),
    parse(inputs.rate),
  ]
  const valid =
    [kg, hours, rate].every(Number.isFinite) &&
    kg >= 0.1 &&
    hours >= 0.01 &&
    hours <= 24 &&
    rate >= 0.01
  const ready = row.status === 'ok'
  const inhaledUg = valid && ready ? row.pm25 * rate * hours : null
  const advice = getHealthAdvice(ready ? row.pm25 : null, inhaledUg)
  const dose =
    valid && ready ? annualScenario(row.pm25, rate, hours, kg).toFixed(3) : '—'

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[s.page, !isLoggedIn && s.loginPage]}
        edges={isLoggedIn ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}
      >
        <KeyboardAvoidingView
          style={s.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {!isLoggedIn ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={s.loginContent}
            >
              <Account
                account={account}
                onDemoLogin={() => {
                  setTab(0)
                  setDemoLoggedIn(true)
                }}
              />
            </ScrollView>
          ) : (
          <>
          <ScrollView
            key={tab === 2 ? 'account' : tab === 1 ? 'timeline' : 'overview'}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.content}
          >
            <View style={s.welcome}>
              <Text style={s.greeting}>{greeting}</Text>
              {tab === 0 ? null : (
                <Text style={s.heroTitle}>
                  {tab === 2 ? 'บัญชีของคุณ' : 'Timeline'}
                </Text>
              )}
            </View>

            {tab === 2 ? (
              <AccountSettings
                userLabel={account.session?.user.email || 'ผู้ใช้งาน Airify'}
                isDemo={!account.session}
                onLogout={() => {
                  if (account.session) {
                    account.act('logout')
                  } else {
                    setDemoLoggedIn(false)
                    setTab(0)
                  }
                }}
              />
            ) : tab === 1 ? (
              <Timeline />
            ) : (
              <>
                <LungGauge massUg={inhaledUg} />

                <View style={[s.adviceCard, { backgroundColor: advice.bg, borderColor: advice.color + '33' }]}>
                  <View style={s.adviceHead}>
                    <Text style={[s.adviceTitle, { color: advice.color }]}>
                      {advice.title}
                    </Text>
                    <View style={[s.adviceBadge, { backgroundColor: advice.color }]}>
                      <Text style={s.adviceBadgeText}>{advice.badge}</Text>
                    </View>
                  </View>
                  <Text style={s.adviceMessage}>{advice.message}</Text>
                </View>

                <View style={s.card}>
                  <View style={s.gpsHead}>
                    <Text style={s.cardTitle}>เลือกพื้นที่</Text>
                    <Pressable
                      accessibilityRole="button"
                      disabled={gpsStatus === 'loading'}
                      onPress={() => void syncGps()}
                      style={s.gpsBtn}
                    >
                      <Text style={s.gpsBtnText}>
                        {gpsStatus === 'loading' ? 'กำลังค้นหา…' : 'ซิงค์ GPS'}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={s.list}>
                    {NEARBY_DISTRICTS.slice(0, 5).map((d, i) => {
                      const isNearest = gpsStatus === 'ok' && gpsLabel === d.name
                      const selected = isNearest || (gpsStatus !== 'ok' && i === area)
                      return (
                        <Pressable
                          key={d.name}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            setGpsStatus('ok')
                            setGpsLabel(d.name)
                            setGpsPm25(d.pm25)
                            setGpsDist(null)
                            setArea(i)
                          }}
                          style={[s.choice, selected && s.selected]}
                        >
                          <View style={s.flex}>
                            <Text style={s.choiceName}>เขต{d.name}</Text>
                            <Text style={s.choiceMeta}>
                              PM2.5 {d.pm25.toFixed(1)} µg/m³
                              {isNearest && gpsDist !== null
                                ? ` · ใกล้ที่สุด (~${gpsDist.toFixed(1)} กม.)`
                                : ''}
                            </Text>
                          </View>
                          <Text style={[s.choiceAction, selected && s.choiceActionActive]}>
                            {selected ? 'เลือกแล้ว' : 'เลือก'}
                          </Text>
                        </Pressable>
                      )
                    })}
                  </View>
                </View>

                <View style={s.card}>
                  <Text style={s.cardTitle}>ปริมาณรับสัมผัสเฉลี่ยต่อวัน</Text>
                  <Text style={s.doseLarge}>
                    {dose} <Text style={s.doseUnit}>µg/kg/day</Text>
                  </Text>
                  <Text style={s.helper}>
                    {row.name} · {hours} ชม./วัน · {rate} ม³/ชม. · {kg} กก.
                  </Text>
                </View>

                {snapshotNotice ? (
                  <Text accessibilityLiveRegion="polite" style={s.notice}>
                    {snapshotNotice}
                  </Text>
                ) : null}

                {snapshotUrl ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={loadingSnapshot}
                    style={s.secondaryBtn}
                    onPress={() => void refresh()}
                  >
                    <Text style={s.secondaryBtnText}>
                      {loadingSnapshot ? 'กำลังอัปเดตข้อมูล…' : 'อัปเดตข้อมูล'}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </ScrollView>

          <SafeAreaView edges={['bottom']} style={s.tabsWrap} pointerEvents="box-none">
            <View style={s.tabs}>
              {['สุขภาพ', 'Timeline', 'บัญชี'].map((label, i) => {
                const active = tab === i
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="tab"
                    accessibilityLabel={label}
                    accessibilityState={{ selected: active }}
                    style={[s.tab, active && s.tabActive]}
                    onPress={() => {
                      Keyboard.dismiss()
                      LayoutAnimation.configureNext(
                        LayoutAnimation.Presets.easeInEaseOut,
                      )
                      setTab(i)
                    }}
                  >
                    <TabIcon index={i} active={active} />
                    {active ? (
                      <Text style={s.tabTextActive}>{label}</Text>
                    ) : null}
                  </Pressable>
                )
              })}
            </View>
          </SafeAreaView>
          </>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
