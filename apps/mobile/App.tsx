import { useCallback, useEffect, useState } from 'react'
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { annualScenario } from '../shared/dose'
import { validateSnapshot } from '../shared/snapshot'
import demo from './demo.json'
import { Account } from './Account'
import { useAccount } from './useAccount'

type Snapshot = {
  observedAt: string
  results: Array<
    { id: string; name: string } & (
      { status: 'ok'; pm25: number } | { status: 'unavailable'; pm25: null }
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

export default function App() {
  const [area, setArea] = useState(0)
  const [tab, setTab] = useState(0)
  const [inputs, setInputs] = useState({ kg: '70', hours: '1', rate: '0.5' })
  const [snapshot, setSnapshot] = useState<Snapshot>(() =>
    validateSnapshot(demo),
  )
  const [snapshotNotice, setSnapshotNotice] = useState('')
  const [loadingSnapshot, setLoadingSnapshot] = useState(false)
  const snapshotUrl = process.env.EXPO_PUBLIC_SNAPSHOT_URL
  const openArea = useCallback(() => setTab(0), [])
  const openAccount = useCallback(() => setTab(2), [])
  const clearPrivate = useCallback(() => {
    setTab((current) => (current === 1 ? 0 : current))
    setArea(0)
    setInputs({ kg: '70', hours: '1', rate: '0.5' })
  }, [])
  const account = useAccount(openAccount, openArea, clearPrivate)

  const member = !!account.session && account.form !== 'reset'
  const editing = member && tab === 1
  const activeTab = !member && tab === 1 ? 0 : tab
  const tabs = member ? [0, 1, 2] : [0, 2]
  const labels = ['พื้นที่', 'การรับสัมผัส', 'บัญชี']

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
      setSnapshotNotice('อัปเดตข้อมูลไม่ได้ กำลังแสดงผลจำลองชุดล่าสุดที่มี')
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
  const dose =
    editing && valid && ready
      ? annualScenario(row.pm25, rate, hours, kg).toFixed(3)
      : '—'
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.page}>
        <KeyboardAvoidingView
          style={s.page}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            key={tab === 2 ? 'account' : 'assessment'}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.content}
          >
            <View style={s.line}>
              <Text style={s.brand}>Airify</Text>
              <Text style={s.badge}>
                {snapshot === demo ? 'จำลอง • ออฟไลน์' : 'ข้อมูลฝุ่นจำลอง'}
              </Text>
            </View>
            {tab === 2 ? (
              <Account account={account} />
            ) : (
              <>
                <Text style={s.title}>{row.name}</Text>
                <Text style={s.label}>{snapshot.observedAt}</Text>
                <View style={s.card}>
                  <Text style={s.label}>PM2.5 · µg/m³</Text>
                  <Text style={s.number}>
                    {ready ? row.pm25.toFixed(2) : '—'}
                  </Text>
                  {editing && (
                    <>
                      <Text style={s.label}>ADD · µg/kg/day</Text>
                      <Text accessibilityLiveRegion="polite" style={s.dose}>
                        {dose}
                      </Text>
                    </>
                  )}
                  {!ready && <Text>ไม่มีข้อมูลสำหรับจุดนี้</Text>}
                  {editing && !valid && (
                    <Text>กรอกค่าบวกและเวลาไม่เกิน 24 ชั่วโมง</Text>
                  )}
                </View>
                {editing
                  ? keys.map((key) => (
                      <View key={key}>
                        <Text style={s.label}>{fields[key]}</Text>
                        <TextInput
                          accessibilityLabel={fields[key]}
                          value={inputs[key]}
                          style={s.input}
                          keyboardType="decimal-pad"
                          onChangeText={(value) =>
                            setInputs((prev) => ({ ...prev, [key]: value }))
                          }
                        />
                      </View>
                    ))
                  : snapshot.results.map((point, i) => (
                      <Pressable
                        key={point.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: point.id === row.id }}
                        onPress={() => setArea(i)}
                        style={[s.choice, point.id === row.id && s.selected]}
                      >
                        <Text style={s.text}>{point.name}</Text>
                        <Text style={s.link}>
                          {point.id === row.id ? '✓ เลือกแล้ว' : 'เลือก'}
                        </Text>
                      </Pressable>
                    ))}
                {editing && (
                  <Text style={s.label}>สมมติให้รับสัมผัสช่วงเดิมทุกวัน 365 วัน</Text>
                )}
                {snapshotNotice ? (
                  <Text accessibilityLiveRegion="polite" style={s.label}>
                    {snapshotNotice}
                  </Text>
                ) : null}
                {snapshotUrl && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={loadingSnapshot}
                    style={s.choice}
                    onPress={() => void refresh()}
                  >
                    <Text style={s.link}>
                      {loadingSnapshot ? 'กำลังอัปเดตข้อมูล' : 'อัปเดตข้อมูลจำลอง'}
                    </Text>
                  </Pressable>
                )}
              </>
            )}
          </ScrollView>
          <View style={s.tabs}>
            {tabs.map((i) => (
              <Pressable
                key={i}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeTab === i }}
                style={s.tab}
                onPress={() => {
                  Keyboard.dismiss()
                  setTab(i)
                }}
              >
                <Text style={activeTab === i ? s.link : s.text}>
                  {labels[i]}
                </Text>
              </Pressable>
            ))}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
const ink = '#061B31',
  primary = '#533AFD',
  rule = '#E5EDF5',
  white = '#FFFFFF'
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: white },
  content: { padding: 22, gap: 14 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  brand: { fontSize: 22, fontWeight: '500', color: ink },
  badge: { color: primary, fontSize: 14 },
  title: { fontSize: 30, fontWeight: '500', color: ink },
  label: { color: '#50617A', fontSize: 15, lineHeight: 23 },
  number: { fontSize: 52, fontWeight: '300', color: ink, marginBottom: 12 },
  dose: { fontSize: 36, color: primary },
  card: {
    backgroundColor: '#F8FAFD',
    borderWidth: 1,
    borderColor: rule,
    borderRadius: 8,
    padding: 20,
  },
  text: { color: ink, fontSize: 16 },
  link: { color: primary, fontSize: 16, fontWeight: '500' },
  input: {
    minHeight: 48,
    padding: 12,
    borderColor: '#D6D9FC',
    borderRadius: 4,
    borderWidth: 1,
    color: ink,
    fontSize: 16,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    borderWidth: 1,
    borderColor: rule,
    padding: 12,
    borderRadius: 6,
    flexWrap: 'wrap',
  },
  selected: { borderColor: primary },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: rule },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 58,
  },
})
