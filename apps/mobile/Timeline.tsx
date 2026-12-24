import { StyleSheet, Text, View } from 'react-native'

type DayItem = {
  day: string
  pm25: number
}

const WEEK_DATA: DayItem[] = [
  { day: 'พฤหัส', pm25: 50.1 },
  { day: 'ศุกร์', pm25: 40.9 },
  { day: 'เสาร์', pm25: 45.6 },
  { day: 'อาทิตย์', pm25: 51.0 },
  { day: 'จันทร์', pm25: 30.7 },
  { day: 'อังคาร', pm25: 45.3 },
  { day: 'พุธ', pm25: 51.1 },
]

function barColor(pm25: number) {
  if (pm25 <= 15) return '#00a878'
  if (pm25 <= 25) return '#ca8a04'
  if (pm25 <= 37.5) return '#ea580c'
  if (pm25 <= 50) return '#dc2626'
  return '#7c3aed'
}

const LEGEND = [
  { label: 'ปลอดภัย', color: '#00a878' },
  { label: 'ปานกลาง', color: '#ca8a04' },
  { label: 'เริ่มมีผล', color: '#ea580c' },
  { label: 'มีผลต่อสุขภาพ', color: '#dc2626' },
  { label: 'อันตราย', color: '#7c3aed' },
]

export function Timeline() {
  const max = Math.max(...WEEK_DATA.map((d) => d.pm25))
  const avg = Math.round(
    WEEK_DATA.reduce((sum, d) => sum + d.pm25, 0) / WEEK_DATA.length,
  )

  return (
    <>
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>ประวัติ 7 วัน</Text>
          <View style={s.badge}>
            <Text style={s.badgeText}>ข้อมูลสาธิต</Text>
          </View>
        </View>
        <Text style={s.sub}>ปริมาณการรับฝุ่น (ค่าเฉลี่ย PM2.5 µg/m³)</Text>

        <View style={s.chartBox}>
          {WEEK_DATA.map((item) => {
            const heightPct = Math.max(18, (item.pm25 / max) * 100)
            return (
              <View key={item.day} style={s.barCol}>
                <Text style={s.barValue}>{item.pm25}</Text>
                <View style={s.barTrack}>
                  <View
                    style={[
                      s.barFill,
                      {
                        height: `${heightPct}%`,
                        backgroundColor: barColor(item.pm25),
                      },
                    ]}
                  />
                </View>
                <Text style={s.barDay}>{item.day}</Text>
              </View>
            )
          })}
        </View>

        <View style={s.legend}>
          {LEGEND.map((item) => (
            <View key={item.label} style={s.legendItem}>
              <View style={[s.dot, { backgroundColor: item.color }]} />
              <Text style={s.legendText}>{item.label}</Text>
            </View>
          ))}
        </View>

        <View style={s.avgPill}>
          <Text style={s.avgText}>ค่าเฉลี่ย 7 วัน: {avg} µg/m³</Text>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>แนวโน้มสัปดาห์นี้</Text>
        <Text style={s.trendTitle}>→ ค่าฝุ่นสัปดาห์นี้ค่อนข้างคงที่</Text>
        <View style={s.noteBox}>
          <Text style={s.noteText}>
            7 วันที่ผ่านมา ค่าฝุ่นเฉลี่ยอยู่ในระดับสูง ควรลดกิจกรรมกลางแจ้งในช่วงที่ค่าฝุ่นสูง
            และเลือกช่วงเวลาที่อากาศดีกว่า
          </Text>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Timeline ส่วนตัว 30 วัน</Text>
        <Text style={s.sub}>
          สรุปการรับฝุ่นย้อนหลัง 30 วัน พร้อมคำแนะนำเฉพาะคุณ (ข้อมูลสาธิต)
        </Text>
      </View>

      <Text style={s.footnote}>
        ประวัติทั้งหมดเป็นข้อมูลสาธิตแบบกำหนดผลได้ ไม่ใช่การวัดจริง
      </Text>
    </>
  )
}

const s = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 21,
    padding: 18,
    gap: 10,
    shadowColor: '#202c52',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#172233',
  },
  badge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400e',
  },
  sub: {
    fontSize: 13,
    color: '#59697d',
  },
  chartBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 170,
    paddingTop: 12,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    gap: 6,
  },
  barValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#172233',
  },
  barTrack: {
    width: '72%',
    maxWidth: 28,
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#f3f5fa',
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 999,
  },
  barDay: {
    fontSize: 11,
    color: '#59697d',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  legendText: {
    fontSize: 11,
    color: '#54647b',
  },
  avgPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#f3f5fa',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 2,
  },
  avgText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  trendTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#172233',
  },
  noteBox: {
    backgroundColor: '#f3f5fa',
    borderRadius: 14,
    padding: 12,
  },
  noteText: {
    fontSize: 13,
    color: '#465568',
    lineHeight: 20,
  },
  footnote: {
    fontSize: 12,
    color: '#59697d',
    textAlign: 'center',
    paddingVertical: 4,
  },
})
