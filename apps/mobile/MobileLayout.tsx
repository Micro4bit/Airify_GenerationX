import { StyleSheet } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
export function TabIcon({ index, active }: { index: number; active: boolean }) {
  const color = active ? '#111827' : '#6b7280'
  const strokeWidth = active ? 2.1 : 1.85
  if (index === 3) return <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}>
    <Path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0Z"/>
    <Circle cx={12} cy={10} r={3}/>
  </Svg>
  if (index === 0) {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    )
  }
  if (index === 1) {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M4 20h16M7 16v-5M12 16V7M17 16v-3"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    )
  }
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="8" r="4" stroke={color} strokeWidth={strokeWidth} />
      <Path
        d="M4.5 20a7.5 7.5 0 0 1 15 0"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </Svg>
  )
}
const ink = '#172233'
const muted = '#59697d'
const primary = '#5334da'

export const s = StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: '#f3f5fa' },
  loginPage: { backgroundColor: '#ffffff' },
  content: { padding: 16, paddingBottom: 100, gap: 12 },
  loginContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  welcome: { paddingVertical: 6 },
  greeting: { fontSize: 15, fontWeight: '600', color: '#246260' },
  heroTitle: { fontSize: 26, fontWeight: '700', color: ink, marginTop: 2 },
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
  cardTitle: { fontSize: 17, fontWeight: '700', color: ink },
  helper: { fontSize: 13, color: muted, lineHeight: 20 },
  field: { gap: 6 },
  label: { fontSize: 14, color: '#465568', fontWeight: '500' },
  input: {
    minHeight: 46,
    paddingHorizontal: 14,
    backgroundColor: '#f6f7f9',
    borderRadius: 12,
    color: ink,
    fontSize: 16,
  },
  resultBox: {
    backgroundColor: '#f3f5fa',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginTop: 6,
  },
  resultLabel: { fontSize: 13, color: muted },
  dose: { fontSize: 34, fontWeight: '700', color: primary, marginTop: 4 },
  doseLarge: { fontSize: 28, fontWeight: '700', color: primary },
  doseUnit: { fontSize: 14, fontWeight: '500', color: muted },
  resultUnit: { fontSize: 13, color: muted },
  error: { fontSize: 13, color: '#b12343' },
  list: { gap: 8 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f6f7f9',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  selected: {
    backgroundColor: '#eceaff',
  },
  choiceName: { fontSize: 15, fontWeight: '600', color: ink },
  choiceMeta: { fontSize: 13, color: muted, marginTop: 2 },
  choiceAction: { fontSize: 13, fontWeight: '600', color: muted },
  choiceActionActive: { color: primary },
  notice: { fontSize: 13, color: muted, textAlign: 'center' },
  secondaryBtn: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 15, fontWeight: '600', color: primary },
  adviceCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  adviceHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  adviceTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  adviceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  adviceBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  adviceMessage: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
  },
  gpsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  gpsBtn: {
    backgroundColor: '#eceaff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  gpsBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: primary,
  },
  gpsLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: ink,
  },
  tabsWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 6,
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 6,
    gap: 8,
  },
  tab: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    minWidth: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    gap: 8,
  },
  tabActive: {
    backgroundColor: '#ececef',
    paddingHorizontal: 18,
  },
  tabTextActive: {
    color: '#111827',
    fontSize: 15,
    fontWeight: '600',
  },
})
