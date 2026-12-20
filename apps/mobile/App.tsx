import { useState } from 'react'
import {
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

validateSnapshot(demo)
const fields = {
  kg: 'น้ำหนักตัว (กก.)',
  hours: 'เวลาที่อยู่ในพื้นที่ต่อวัน (ชั่วโมง)',
  rate: 'อัตราการหายใจ (ม³/ชั่วโมง)',
}
const keys = Object.keys(fields) as (keyof typeof fields)[]
const parse = (s: string) => Number(s.trim().replace(',', '.'))

export default function App() {
  const [area, setArea] = useState(0)
  const [editing, setEditing] = useState(false)
  const [inputs, setInputs] = useState({ kg: '70', hours: '1', rate: '0.5' })
  const row = demo.results[area]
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
    valid && ready ? annualScenario(row.pm25, rate, hours, kg).toFixed(3) : '—'
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.page}>
        <KeyboardAvoidingView
          style={s.page}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.content}
          >
            <View style={s.line}>
              <Text style={s.brand}>Airify</Text>
              <Text style={s.badge}>จำลอง • ออฟไลน์</Text>
            </View>
            <Text style={s.title}>{row.name}</Text>
            <Text style={s.label}>{demo.observedAt}</Text>
            <View style={s.card}>
              <Text style={s.label}>PM2.5 · µg/m³</Text>
              <Text style={s.number}>{ready ? row.pm25.toFixed(2) : '—'}</Text>
              <Text style={s.label}>ADD · µg/kg/day</Text>
              <Text accessibilityLiveRegion="polite" style={s.dose}>
                {dose}
              </Text>
              {!ready && <Text>ไม่มีข้อมูลสำหรับจุดนี้</Text>}
              {!valid && <Text>กรอกค่าบวกและเวลาไม่เกิน 24 ชั่วโมง</Text>}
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
              : demo.results.map((point, i) => (
                  <Pressable
                    key={point.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: i === area }}
                    onPress={() => setArea(i)}
                    style={[s.choice, i === area && s.selected]}
                  >
                    <Text style={s.text}>{point.name}</Text>
                    <Text style={s.link}>
                      {i === area ? '✓ เลือกแล้ว' : 'เลือก'}
                    </Text>
                  </Pressable>
                ))}
            <Text style={s.label}>
              สมมติให้รับสัมผัสช่วงเดิมทุกวัน 365 วัน ข้อมูลใช้ทดสอบเท่านั้น
            </Text>
          </ScrollView>
          <View style={s.tabs}>
            {['พื้นที่', 'ตั้งค่า ADD'].map((label, i) => (
              <Pressable
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: editing === Boolean(i) }}
                style={s.tab}
                onPress={() => setEditing(Boolean(i))}
              >
                <Text style={editing === Boolean(i) ? s.link : s.text}>
                  {label}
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
