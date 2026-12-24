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
import { LungGauge } from './LungGauge'
import { annualScenario } from '../shared/dose'
type Area = { name: string; id: string; lat: number; lon: number; pm25: number }
type Entry = { start: number; end: number; rate: number; pm25: number }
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
    [height, setHeight] = useState(''),
    [agree, setAgree] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([]),
    [day, setDay] = useState(today),
    [start, setStart] = useState('08:00'),
    [duration, setDuration] = useState('1'),
    [rate, setRate] = useState('0.5')
  const [areas, setAreas] = useState<Area[]>([]),
    [area, setArea] = useState(''),
    [stamp, setStamp] = useState(''),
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
  async function refresh() {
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
    setStamp(new Date(data.observedAt).toLocaleString('th-TH'))
    setArea((a) => (rows.some((r) => r.id === a) ? a : ''))
  }
  useEffect(() => {
    if (user.terms) void run(refresh)
  }, [user.terms])
  async function gps() {
    if (
      (await Location.requestForegroundPermissionsAsync()).status !== 'granted'
    )
      throw Error('กรุณาเลือกพื้นที่ด้วยตนเอง')
    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    })
    const distance = (r: Area) =>
      Math.hypot(
        r.lat - coords.latitude,
        (r.lon - coords.longitude) *
          Math.cos((coords.latitude * Math.PI) / 180),
      ) * 111
    const nearest = [...areas].sort((a, b) => distance(a) - distance(b))[0]
    if (!nearest || distance(nearest) > 1)
      throw Error('อยู่นอกพื้นที่ข้อมูล กรุณาเลือกพื้นที่ด้วยตนเอง')
    setArea(nearest.id)
  }
  const row = areas.find((r) => r.id === area)
  const weight = decimal(kg),
    hours = decimal(duration),
    breath = decimal(rate)
  const valid =
    Number.isFinite(weight) &&
    weight >= 0.1 &&
    (!height || (Number.isFinite(decimal(height)) && decimal(height) >= 1))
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
  const profile = (
    <View style={s.card}>
      <Text style={s.cardTitle}>ข้อมูลพื้นฐาน</Text>
      <Text>{user.email}</Text>
      <Field label="ชื่อเล่น (ไม่บังคับ)" value={nickname} set={setNickname} />
      <Field label="น้ำหนัก (กก.)" number value={kg} set={setKg} />
      <Field
        label="ส่วนสูง (ซม.) ไม่บังคับ"
        number
        value={height}
        set={setHeight}
      />
      <Text>
        น้ำหนักใช้คำนวณปริมาณฝุ่นต่อกิโลกรัม ส่วนสูงแสดงในโปรไฟล์
        ทั้งสองค่าอยู่ในหน่วยความจำจนออกจากระบบหรือปิดแอป
      </Text>
      {!user.terms && (
        <>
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
        </>
      )}
      <Button
        disabled={
          busy || (!user.terms && !agree) || !valid || nickname.length > 24
        }
        title={user.terms ? 'บันทึกข้อมูล' : 'ดำเนินการต่อ'}
        onPress={() =>
          run(async () => {
            if (!user.terms || nickname !== user.nickname)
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
        <Text style={s.heroTitle}>
          {['สวัสดี ' + user.nickname, 'Timeline', 'บัญชีของคุณ'][tab]}
        </Text>
        {!user.terms || tab === 2 ? (
          profile
        ) : tab === 1 ? (
          <View style={s.card}>
            <Text style={s.cardTitle}>ไทม์ไลน์วันนี้</Text>
            <Text>
              หากยินยอม แอปจะเก็บช่วงเวลา อัตราการหายใจ และค่า PM2.5
              เพื่อรวมการรับฝุ่นในเครื่องจนเปลี่ยนวันตามเวลาไทยหรือจบเซสชัน
              ไม่มีการส่งรายการหรือพิกัดไปเก็บในบัญชี
            </Text>
            <Button
              disabled={busy}
              title={
                user.timeline
                  ? 'ถอนความยินยอมและลบไทม์ไลน์'
                  : 'ยินยอมและกรอกข้อมูล'
              }
              onPress={() =>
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
            />
            {user.timeline
              ? entries.map((e) => (
                  <Pressable
                    key={e.start}
                    onPress={() => setEntries(entries.filter((v) => v !== e))}
                  >
                    <Text>
                      {time(e.start)} – {time(e.end)} · {e.pm25.toFixed(1)}{' '}
                      µg/m³　ลบ
                    </Text>
                  </Pressable>
                ))
              : null}
          </View>
        ) : (
          <>
            <LungGauge
              periods={periods}
              massUg={entries.length ? periods.reduce((a, b) => a + b) : null}
            />
            <View style={s.card}>
              <Text style={s.cardTitle}>ประเมินการรับฝุ่น</Text>
              <Text>Air4Thai · {stamp || 'รอข้อมูล'}</Text>
              <Button
                disabled={busy}
                title="อัปเดตข้อมูล"
                onPress={() => run(refresh)}
              />
              <Button
                disabled={busy || !areas.length}
                title="เลือกพื้นที่ด้วย GPS"
                onPress={() => run(gps)}
              />
              <ScrollView horizontal keyboardShouldPersistTaps="handled">
                {areas.map((a) => (
                  <Pressable
                    key={a.id}
                    onPress={() => setArea(a.id)}
                    style={[s.choice, a === row && s.selected]}
                  >
                    <Text>{a.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text>
                {row
                  ? row.name + ' · PM2.5 ' + row.pm25.toFixed(1) + ' µg/m³'
                  : 'เลือกพื้นที่เพื่อคำนวณ'}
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
