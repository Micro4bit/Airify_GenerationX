import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'

import * as Location from 'expo-location'
import { s, TabIcon } from './MobileLayout'
import { member, MemberError, origin, type Profile } from './hostatom'
import { MemberLogin, Button, styles } from './MemberLogin'
import { AccountSettings } from './Account'
import { LungGauge } from './LungGauge'
import { Timeline, type TimelineEntry } from './Timeline'
import { annualScenario } from '../shared/dose'
type Area = { name: string; id: string; lat: number; lon: number; pm25: number }
type Entry = TimelineEntry
const greetingByHour = () => {
  const h = new Date().getHours()
  if (h < 12) return 'สวัสดีตอนเช้า'
  if (h < 16) return 'สวัสดีตอนบ่าย'
  if (h < 19) return 'สวัสดีตอนเย็น'
  return 'สวัสดีตอนค่ำ'
}
const getAdvice = (pm25: number) => {
  if (pm25 <= 15)
    return {
      level: 'ดีมาก',
      title: 'อากาศดีมาก เหมาะกับกิจกรรมกลางแจ้ง',
      body: 'คุณภาพอากาศอยู่ในเกณฑ์ปลอดภัย สามารถออกกำลังกายและทำกิจกรรมกลางแจ้งได้ตามปกติ',
      bg: '#ecfdf5',
      border: '#a7f3d0',
      text: '#047857',
      badge: '#059669',
    }
  if (pm25 <= 25)
    return {
      level: 'ดี',
      title: 'อากาศดี ทำกิจกรรมกลางแจ้งได้',
      body: 'คุณภาพอากาศอยู่ในระดับดี กลุ่มเสี่ยงควรสังเกตอาการหากออกกำลังกายหนักเป็นเวลานาน',
      bg: '#f0fdf4',
      border: '#bbf7d0',
      text: '#15803d',
      badge: '#16a34a',
    }
  if (pm25 <= 37.5)
    return {
      level: 'ปานกลาง',
      title: 'อากาศปานกลาง ควรเฝ้าระวัง',
      body: 'บุคคลทั่วไปทำกิจกรรมได้ตามปกติ แต่กลุ่มเสี่ยง (เด็ก ผู้สูงอายุ ผู้เป็นภูมิแพ้) ควรเตรียมหน้ากากไว้หากอยู่นาน',
      bg: '#fefce8',
      border: '#fde68a',
      text: '#a16207',
      badge: '#b45309',
    }
  if (pm25 <= 75)
    return {
      level: 'เริ่มมีผล',
      title: 'ค่าฝุ่นเริ่มสูง แนะนำให้สวมหน้ากาก',
      body: 'ควรลดระยะเวลาทำกิจกรรมกลางแจ้ง และสวมหน้ากากป้องกัน PM2.5 เมื่อออกนอกอาคาร',
      bg: '#fff7ed',
      border: '#fed7aa',
      text: '#c2410c',
      badge: '#ea580c',
    }
  return {
    level: 'มีผลต่อสุขภาพ',
    title: 'ค่าฝุ่นสูงมาก ควรงดกิจกรรมกลางแจ้ง',
    body: 'หลีกเลี่ยงการอยู่นอกอาคาร ปิดหน้าต่างและเปิดเครื่องฟอกอากาศ หากจำเป็นต้องออกควรสวมหน้ากาก N95',
    bg: '#fef2f2',
    border: '#fecaca',
    text: '#b91c1c',
    badge: '#dc2626',
  }
}
const today = () =>
  new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
const decimal = (v: string) => Number(v.replace(',', '.'))
const time = (min: number) =>
  String(Math.floor(min / 60)).padStart(2, '0') +
  ':' +
  String(min % 60).padStart(2, '0')
function Field({
  label,
  value,
  set,
  number = false,
}: {
  label: string
  value: string
  set: (v: string) => void
  number?: boolean
}) {
  return (
    <View style={{ gap: 5 }}>
      <Text style={s.choiceName}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={set}
        keyboardType={number ? 'decimal-pad' : 'default'}
        style={styles.input}
      />
    </View>
  )
}
export default function HostApp() {
  const [user, setUser] = useState<Profile | null>(null),
    [checking, setChecking] = useState(true),
    [failed, setFailed] = useState(false)
  const version = useRef(0)
  const restore = useCallback(async () => {
    const id = ++version.current
    try {
      const profile = await member('session')
      if (id === version.current) {
        setFailed(false)
        setUser(profile)
      }
    } catch (e) {
      if (id === version.current) {
        setFailed(!(e instanceof MemberError && e.status === 401))
        setUser(null)
      }
    } finally {
      if (id === version.current) setChecking(false)
    }
  }, [])
  useEffect(() => {
    void restore()
    return () => {
      version.current++
    }
  }, [restore])
  useEffect(() => {
    if (!user) return
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void restore()
    })
    const timer = setInterval(restore, 300000)
    return () => {
      sub.remove()
      clearInterval(timer)
    }
  }, [user?.id, restore])
  function update(u: Profile | null) {
    version.current++
    setUser(u)
  }
  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[s.flex, { backgroundColor: user ? '#f3f5fa' : 'white' }]}
      >
        <KeyboardAvoidingView
          style={s.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {user ? (
            <Dashboard key={user.id} user={user} update={update} />
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={s.loginContent}
            >
              <View
                style={{ width: '100%', maxWidth: 340, alignSelf: 'center' }}
              >
                {checking ? (
                  <ActivityIndicator />
                ) : failed ? (
                  <Button title="เชื่อมต่อ Airify อีกครั้ง" onPress={restore} />
                ) : (
                  <MemberLogin onLogin={update} />
                )}
              </View>
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
function Dashboard({
  user,
  update,
}: {
  user: Profile
  update: (u: Profile | null) => void
}) {
  const [tab, setTab] = useState(0),
    [nickname, setNickname] = useState(user.nickname),
    [kg, setKg] = useState(''),
    [agree, setAgree] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([]),
    [day, setDay] = useState(today),
    [start, setStart] = useState('08:00'),
    [duration, setDuration] = useState('1'),
    [rate, setRate] = useState('0.5')
  const [areas, setAreas] = useState<Area[]>([]),
    [area, setArea] = useState(''),
    [stamp, setStamp] = useState(''),
    [gpsStatus, setGpsStatus] = useState('กำลังค้นหา...'),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const lock = useRef(false)
  useEffect(() => {
    if (!user.timeline) setEntries([])
  }, [user.timeline])
  useEffect(() => {
    function rollover() {
      if (today() !== day) {
        setDay(today())
        setEntries([])
      }
    }
    const timer = setInterval(rollover, 15000)
    const sub = AppState.addEventListener('change', rollover)
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [day])
  async function run(fn: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      if (e instanceof MemberError && e.status === 401) update(null)
      else setError((e as Error).message)
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  const autoGps = useCallback(async (rows: Area[]) => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync()
      if (perm.status !== 'granted') {
        setGpsStatus('เลือกพื้นที่ด้วยตนเอง')
        return
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      })
      const distance = (r: Area) =>
        Math.hypot(
          r.lat - coords.latitude,
          (r.lon - coords.longitude) *
            Math.cos((coords.latitude * Math.PI) / 180),
        ) * 111
      const nearest = [...rows].sort((a, b) => distance(a) - distance(b))[0]
      if (nearest) {
        setArea(nearest.id)
        setGpsStatus('ซิงค์ GPS อัตโนมัติแล้ว')
      } else {
        setGpsStatus('ไม่พบพื้นที่ใกล้เคียง')
      }
    } catch {
      setGpsStatus('ไม่สามารถดึง GPS ได้')
    }
  }, [])
  const refresh = useCallback(async () => {
    const res = await fetch(origin + '/api/v2/areas?source=air4thai', {
      credentials: 'omit',
    })
    const data = await res.json()
    if (!res.ok || data.source !== 'air4thai' || !Array.isArray(data.results))
      throw Error('ยังไม่มีข้อมูล Air4Thai')
    const rows: Area[] = data.results.filter(
      (r: Area & { status: string }) =>
        r.status === 'ok' &&
        [r.lat, r.lon, r.pm25].every(Number.isFinite) &&
        r.pm25 >= 0,
    )
    if (!rows.length) throw Error('ยังไม่มีข้อมูลในพื้นที่')
    setAreas(rows)
    setStamp(
      new Date(data.observedAt).toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    )
    setArea((a) => (rows.some((r) => r.id === a) ? a : rows[0].id))
    void autoGps(rows)
  }, [autoGps])
  useEffect(() => {
    if (!user.terms) return
    void run(refresh)
    const timer = setInterval(() => {
      void run(refresh)
    }, 30 * 60 * 1000)
    return () => clearInterval(timer)
  }, [user.terms, refresh])
  const row = areas.find((r) => r.id === area)
  const weight = decimal(kg),
    hours = decimal(duration),
    breath = decimal(rate)
  const valid = Number.isFinite(weight) && weight >= 0.1
  const dose =
    row &&
    valid &&
    Number.isFinite(hours) &&
    hours > 0 &&
    hours <= 24 &&
    Number.isFinite(breath) &&
    breath > 0
      ? annualScenario(row.pm25, breath, hours, weight)
      : null
  const periods = [0, 480, 960].map((t) =>
    entries.reduce(
      (sum, e) =>
        sum +
        (Math.max(0, Math.min(t + 480, e.end) - Math.max(t, e.start)) / 60) *
          e.rate *
          e.pm25,
      0,
    ),
  )
  function record() {
    if (!row || dose === null || !user.timeline || day !== today()) return
    const [h, m] = start.split(':').map(Number),
      from = h * 60 + m,
      to = from + Math.round(hours * 60)
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) ||
      to > 1440 ||
      to <= from ||
      entries.some((e) => e.start < to && e.end > from)
    )
      return setError('ตรวจสอบเวลาเริ่มและช่วงเวลาที่ซ้อนกันภายในวัน')
    setEntries(
      [...entries, { start: from, end: to, rate: breath, pm25: row.pm25 }].sort(
        (a, b) => a.start - b.start,
      ),
    )
    setError('')
    setTab(1)
  }
  const logout = (
    <Button
      disabled={busy}
      title="ออกจากระบบ"
      onPress={() =>
        run(async () => {
          await member('logout')
          update(null)
        })
      }
    />
  )
  const profile = user.terms ? (
    <AccountSettings
      userLabel={user.email}
      isDemo={false}
      initialDisplayName={user.nickname || 'ผู้ใช้งาน Airify'}
      initialWeightKg={kg || '70'}
      onSaveProfile={(nextName, nextWeight) =>
        run(async () => {
          if (nextWeight) setKg(nextWeight)
          if (nextName && nextName !== user.nickname) {
            setNickname(nextName)
            update(
              await member('accept', {
                nickname: nextName,
                version: 1,
                confirmed: true,
              }),
            )
          }
        })
      }
      onLogout={() =>
        run(async () => {
          await member('logout')
          update(null)
        })
      }
    />
  ) : (
    <View style={s.card}>
      <Text style={s.cardTitle}>ข้อมูลพื้นฐาน</Text>
      <Text>{user.email}</Text>
      <Field label="ชื่อเล่น (ไม่บังคับ)" value={nickname} set={setNickname} />
      <Field label="น้ำหนัก (กก.)" number value={kg} set={setKg} />
      <Text>
        Airify เก็บอีเมล ชื่อเล่น และประวัติความยินยอมในบัญชีบน HostAtom
        จนลบบัญชี ผลประเมินใช้ประกอบการตัดสินใจเท่านั้น
        ไม่มีผลเป็นการวินิจฉัยโรค กรุณากรอกข้อมูลของคุณเอง
      </Text>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agree }}
        onPress={() => setAgree(!agree)}
      >
        <Text style={styles.accent}>
          {agree ? '☑' : '☐'} ฉันยอมรับข้อตกลงการใช้งาน
        </Text>
      </Pressable>
      <Button
        disabled={busy || !agree || !valid || nickname.length > 24}
        title="ดำเนินการต่อ"
        onPress={() =>
          run(async () => {
            update(
              await member('accept', {
                nickname,
                version: 1,
                confirmed: true,
              }),
            )
            setTab(0)
          })
        }
      />
      {logout}
    </View>
  )
  return (
    <>
      <ScrollView
        key={tab}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f766e' }}>
          {greetingByHour()}
        </Text>
        <Text style={s.heroTitle}>
          {['สุขภาพ', 'Timeline', 'บัญชีของคุณ'][tab]}
        </Text>
        {!user.terms || tab === 2 ? (
          profile
        ) : tab === 1 ? (
          <Timeline
            entries={entries}
            consented={!!user.timeline}
            busy={busy}
            lastCheckedAt={stamp || null}
            onToggleConsent={() =>
              run(async () => {
                update(
                  await member(user.timeline ? 'withdraw' : 'allow', {
                    version: 1,
                    confirmed: true,
                  }),
                )
                if (!user.timeline) setTab(0)
              })
            }
            onRemoveEntry={(entry) =>
              setEntries(entries.filter((v) => v !== entry))
            }
          />
        ) : (
          <>
            <LungGauge
              periods={periods}
              massUg={entries.length ? periods.reduce((a, b) => a + b) : null}
            />
            {row && (() => {
              const adv = getAdvice(row.pm25)
              return (
                <View
                  style={[
                    s.card,
                    {
                      backgroundColor: adv.bg,
                      borderWidth: 1,
                      borderColor: adv.border,
                    },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: '700',
                        color: adv.text,
                        flex: 1,
                      }}
                    >
                      {adv.title}
                    </Text>
                    <View
                      style={{
                        backgroundColor: adv.badge,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 999,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: '#ffffff',
                        }}
                      >
                        {adv.level}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontSize: 13,
                      color: '#334155',
                      lineHeight: 19,
                    }}
                  >
                    {adv.body}
                  </Text>
                </View>
              )
            })()}
            <View style={s.card}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Text style={s.cardTitle}>เลือกพื้นที่</Text>
                <View
                  style={{
                    backgroundColor: '#eceaff',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: '#5334da',
                    }}
                  >
                    {gpsStatus}
                  </Text>
                </View>
              </View>
              <Text style={{ fontSize: 12, color: '#59697d' }}>
                Air4Thai · อัปเดต {stamp || 'รอข้อมูล'} · ซิงค์อัตโนมัติทุก 30
                นาที
              </Text>
              <View style={{ gap: 8 }}>
                {areas.slice(0, 6).map((a) => {
                  const selected = a === row
                  return (
                    <Pressable
                      key={a.id}
                      onPress={() => setArea(a.id)}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        borderRadius: 14,
                        backgroundColor: selected ? '#eceaff' : '#f3f5fa',
                      }}
                    >
                      <View>
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: '700',
                            color: '#172233',
                          }}
                        >
                          {a.name}
                        </Text>
                        <Text style={{ fontSize: 12, color: '#59697d' }}>
                          PM2.5 {a.pm25.toFixed(1)} µg/m³
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '600',
                          color: selected ? '#5334da' : '#475569',
                        }}
                      >
                        {selected ? 'เลือกแล้ว' : 'เลือก'}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            </View>
            <View style={s.card}>
              <Text style={s.cardTitle}>ฟอร์มกรอกข้อมูลพื้นฐาน</Text>
              <Text style={{ fontSize: 13, color: '#59697d' }}>
                {row
                  ? row.name + ' · PM2.5 ' + row.pm25.toFixed(1) + ' µg/m³'
                  : 'รอข้อมูลพื้นที่เพื่อคำนวณ'}
              </Text>
              <Field number label="น้ำหนัก (กก.)" value={kg} set={setKg} />
              <Field
                number
                label="เวลาในพื้นที่ (ชม.)"
                value={duration}
                set={setDuration}
              />
              <Field
                number
                label="ปริมาตรอากาศ (ม³/ชม.)"
                value={rate}
                set={setRate}
              />
              <Text style={s.cardTitle}>
                {dose?.toFixed(3) ?? '—'} µg/kg/day
              </Text>
              {user.timeline ? (
                <>
                  <Field
                    label="เวลาเริ่ม (HH:MM)"
                    value={start}
                    set={setStart}
                  />
                  <Button
                    disabled={busy || dose === null}
                    title="เพิ่มลงไทม์ไลน์"
                    onPress={record}
                  />
                </>
              ) : (
                <Button title="ตั้งค่าไทม์ไลน์" onPress={() => setTab(1)} />
              )}
            </View>
          </>
        )}
      </ScrollView>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {!!user.terms && (
        <View style={s.tabsWrap}>
          <View style={s.tabs}>
            {['สุขภาพ', 'Timeline', 'บัญชี'].map((name, i) => (
              <Pressable
                key={name}
                disabled={busy}
                accessibilityLabel={name}
                accessibilityRole="tab"
                style={[s.tab, i === tab && s.tabActive]}
                onPress={() => {
                  setError('')
                  setTab(i)
                }}
              >
                <TabIcon index={i} active={tab === i} />
                {tab === i && <Text style={s.tabTextActive}>{name}</Text>}
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </>
  )
}
