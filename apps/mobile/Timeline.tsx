import { Pressable, StyleSheet, Text, View } from 'react-native'

export type TimelineEntry = {
  uid?:string
  start: number
  end: number
  rate: number
  pm25: number
}

function barColor(pm25: number) {
  if (pm25 <= 15) return '#00a878'
  if (pm25 <= 25) return '#ca8a04'
  if (pm25 <= 37.5) return '#ea580c'
  if (pm25 <= 75) return '#dc2626'
  return '#7c3aed'
}

const formatTime = (min: number) =>
  String(Math.floor(min / 60)).padStart(2, '0') +
  ':' +
  String(min % 60).padStart(2, '0')

const LEGEND = [
  { label: '≤15', color: '#00a878' },
  { label: '≤25', color: '#ca8a04' },
  { label: '≤37.5', color: '#ea580c' },
  { label: '≤75', color: '#dc2626' },
  { label: '>75', color: '#7c3aed' },
]

export function Timeline({
  entries = [],
  consented = false,
  busy = false,
  lastCheckedAt,
  onToggleConsent = () => {},
  onRemoveEntry = () => {},
}: {
  entries?: TimelineEntry[]
  consented?: boolean
  busy?: boolean
  lastCheckedAt?: string | null
  onToggleConsent?: () => void
  onRemoveEntry?: (entry: TimelineEntry) => void
}) {
  const max = entries.length
    ? Math.max(...entries.map((e) => e.pm25), 1)
    : 50
  const avg = entries.length
    ? Math.round(
        entries.reduce((sum, e) => sum + e.pm25*(e.end-e.start), 0) / entries.reduce((n,e)=>n+e.end-e.start,0),
      )
    : null

  return (
    <>
      <View style={s.card}>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>ไทม์ไลน์วันนี้</Text>
          <View style={s.badgeLive}>
            <Text style={s.badgeLiveText}>บันทึกวันนี้</Text>
          </View>
        </View>
        <Text style={s.sub}>
          ความเข้มข้นของฝุ่นจากรายการที่คุณบันทึก (PM2.5 µg/m³)
          {lastCheckedAt ? ` · อัปเดตล่าสุด ${lastCheckedAt} น.` : ''}
          {' · ซิงก์เมื่อเปิดแอปและทุก 30 วินาที'}
        </Text>

        {entries.length > 0 ? (
          <>
            <View style={s.chartBox}>
              {entries.map((item) => {
                const heightPct = Math.max(18, (item.pm25 / max) * 100)
                return (
                  <View key={`${item.start}-${item.end}`} style={s.barCol}>
                    <Text style={s.barValue}>{item.pm25.toFixed(1)}</Text>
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
                    <Text style={s.barDay}>{formatTime(item.start)}</Text>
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

            {avg !== null && (
              <View style={s.avgPill}>
                <Text style={s.avgText}>เฉลี่ยถ่วงตามเวลาที่บันทึก {avg} µg/m³</Text>
              </View>
            )}
          </>
        ) : (
          <View style={s.emptyBox}>
            <Text style={s.emptyText}>
              {consented
                ? 'ยังไม่มีข้อมูลไทม์ไลน์วันนี้ กรอกข้อมูลในหน้าสุขภาพแล้วกด “เพิ่มลงไทม์ไลน์” เพื่อเริ่มสร้างกราฟ'
                : 'ยังไม่ได้เปิดใช้งานไทม์ไลน์ กดยินยอมด้านล่างเพื่อเริ่มบันทึกช่วงเวลาและดูกราฟของคุณ'}
            </Text>
          </View>
        )}

        <Text style={s.sub}>เมื่อยินยอม Airify จะซิงก์ช่วงเวลา อัตราหายใจ และค่าฝุ่นวันนี้ผ่านบัญชี HostAtom โดยไม่ส่งพิกัด GPS ล้างข้อมูลวันก่อนในรอบอัปเดตถัดไปตามเวลาไทย ถอนความยินยอมเพื่อลบรายการทั้งหมดได้ที่นี่</Text>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onToggleConsent}
          style={[s.actionBtn, consented && s.actionBtnDanger]}
        >
          <Text style={[s.actionBtnText, consented && s.actionBtnDangerText]}>
            {consented
              ? 'ถอนความยินยอมและลบไทม์ไลน์'
              : 'ยินยอมและเริ่มใช้งานไทม์ไลน์'}
          </Text>
        </Pressable>
      </View>

      {consented && entries.length > 0 && (
        <View style={s.card}>
          <Text style={s.cardTitle}>รายการที่บันทึก</Text>
          {entries.map((e) => (
            <View key={`${e.start}-${e.end}`} style={s.entryRow}>
              <Text style={s.entryText}>
                {formatTime(e.start)} – {formatTime(e.end)} ·{' '}
                {e.pm25.toFixed(1)} µg/m³
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => onRemoveEntry(e)}
                style={s.deletePill}
              >
                <Text style={s.deleteText}>ลบ</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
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
  badgeLive: {
    backgroundColor: '#e8faf0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeLiveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#047857',
  },
  sub: {
    fontSize: 13,
    color: '#59697d',
    lineHeight: 19,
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
  emptyBox: {
    backgroundColor: '#f3f5fa',
    borderRadius: 14,
    padding: 14,
  },
  emptyText: {
    fontSize: 13,
    color: '#465568',
    lineHeight: 20,
  },
  actionBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#5334da',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  actionBtnDanger: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  actionBtnDangerText: {
    color: '#dc2626',
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#eef1f6',
  },
  entryText: {
    fontSize: 14,
    color: '#172233',
  },
  deletePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#fef2f2',
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#dc2626',
  },
})
