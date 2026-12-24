import { StyleSheet, Text, View } from 'react-native'
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
  Use,
} from 'react-native-svg'

export const DAILY_BUDGET_UG = 240 // WHO 2021 (15 µg/m³) × US EPA adult inhalation (16 m³/day)
export const CIGARETTE_UG = 352 // Berkeley Earth 2015 (22 µg/m³) × US EPA adult inhalation (16 m³/day)

export function lungLevel(ratio: number) {
  if (ratio <= 0.25) return { label: 'ปลอดภัย', color: '#00a878' }
  if (ratio <= 0.5) return { label: 'ดี', color: '#2698fa' }
  if (ratio <= 1) return { label: 'เฝ้าระวัง', color: '#ffb51c' }
  if (ratio <= 1.5) return { label: 'เริ่มเสี่ยง', color: '#ff7043' }
  return { label: 'อันตราย', color: '#e53935' }
}

type Props = {
  massUg: number | null
  periods?: number[]
}

const ARC_CIRCUMFERENCE = (r: number) => 2 * Math.PI * r
const ARC_SPAN = 0.75 // 270 degrees

export function LungGauge({ massUg, periods }: Props) {
  const hasData = massUg !== null && Number.isFinite(massUg) && massUg >= 0
  const mass = hasData ? massUg : 0
  const ratio = hasData ? mass / DAILY_BUDGET_UG : 0
  const cigs = hasData ? mass / CIGARETTE_UG : 0
  const level = lungLevel(ratio)

  const rings = [
    {
      radius: 74,
      stroke: 'url(#ring-grad-inner)',
      progress: hasData ? Math.min(1, ratio) : 0,
      iconX: 97.7,
      iconY: 182.3,
    },
    {
      radius: 93,
      stroke: 'url(#ring-grad-mid)',
      progress: hasData ? Math.min(1, ratio * 0.85 + 0.15) : 0,
      iconX: 84.2,
      iconY: 195.8,
    },
    {
      radius: 112,
      stroke: 'url(#ring-grad-outer)',
      progress: hasData ? Math.min(1, Math.max(0.18, cigs)) : 0,
      iconX: 70.8,
      iconY: 209.2,
    },
  ]

  if(periods) rings.forEach((ring,i)=>{ring.progress=mass>0?periods[i]/mass:0})
  const stats = periods ? ['00–08 น.', '08–16 น.', '16–24 น.'].map((label,i)=>({label,value:periods[i].toFixed(1)+' µg',color:['#2563eb','#b45309','#ef4444'][i]})) : [
    {
      label: 'ความจุปอด',
      value: hasData ? `${Math.round(ratio * 100)}%` : '—',
      color: '#2563eb',
    },
    {
      label: 'ระดับปอด',
      value: hasData ? level.label : '—',
      color: '#f59e0b',
    },
    {
      label: 'เทียบเท่าบุหรี่',
      value: hasData ? `${cigs.toFixed(2)} มวน` : '—',
      color: '#ef4444',
    },
  ]

  return (
    <View style={s.card}>
      <Text style={s.heading}>{periods?'PM2.5 ตามช่วงเวลาที่บันทึก':'มลพิษที่ได้รับในวันนี้'}</Text>
      <View style={s.svgWrap}>
        <Svg width="100%" height={250} viewBox="0 0 300 245">
          <Defs>
            <LinearGradient id="ring-grad-inner" x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0%" stopColor="#2563eb" />
              <Stop offset="100%" stopColor="#38bdf8" />
            </LinearGradient>
            <LinearGradient id="ring-grad-mid" x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0%" stopColor="#f59e0b" />
              <Stop offset="100%" stopColor="#facc15" />
            </LinearGradient>
            <LinearGradient id="ring-grad-outer" x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0%" stopColor="#ef4444" />
              <Stop offset="100%" stopColor="#fb923c" />
            </LinearGradient>
            <LinearGradient id="pink-lobe" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#ffbdc9" />
              <Stop offset="100%" stopColor="#ff718c" />
            </LinearGradient>
            <Path
              id="lobe"
              d="M-9 -14C-10 -33 -25 -31 -36 -11C-46 6 -51 35 -35 34L-17 29Q-7 26 -8 13Z"
            />
            <G id="happy-lobe">
              <Use href="#lobe" fill="url(#pink-lobe)" />
              <Path
                d="M-32 -9Q-29 -16 -25 -18"
                fill="none"
                stroke="#ffc4ca"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <Ellipse cx="-28" cy="7" rx="2.2" ry="3.4" fill="#392643" />
              <Ellipse cx="-16" cy="7" rx="2.2" ry="3.4" fill="#392643" />
              <Path
                d="M-26 14Q-22 20 -18 14"
                fill="none"
                stroke="#392643"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <Ellipse cx="-34" cy="13" rx="4.5" ry="2.7" fill="#ff4768" />
            </G>
          </Defs>

          <G transform="translate(150 130) rotate(135)" fill="none">
            {rings.map((ring) => {
              const c = ARC_CIRCUMFERENCE(ring.radius)
              const trackLen = c * ARC_SPAN
              const fillLen = trackLen * ring.progress
              return (
                <G key={ring.radius}>
                  <Circle
                    r={ring.radius}
                    stroke="#eff2f7"
                    strokeWidth={14}
                    strokeLinecap="round"
                    strokeDasharray={`${trackLen} ${c}`}
                  />
                  {fillLen > 0 ? (
                    <Circle
                      r={ring.radius}
                      stroke={ring.stroke}
                      strokeWidth={14}
                      strokeLinecap="round"
                      strokeDasharray={`${fillLen} ${c}`}
                    />
                  ) : null}
                </G>
              )
            })}
          </G>

          {hasData ? (
            <G fill="none" stroke="#ffffff" strokeLinecap="round" strokeLinejoin="round">
              {/* Wind icon (inner blue) */}
              <G transform={`translate(${rings[0].iconX} ${rings[0].iconY})`}>
                <Path
                  d="M-3.2 -1.2h4.2a1.2 1.2 0 1 0 -1.2 -1.2M-3.2 1h5.4a1.2 1.2 0 1 1 -1.2 1.2"
                  strokeWidth="1.35"
                />
              </G>
              {/* Pulse icon (middle amber) */}
              <G transform={`translate(${rings[1].iconX} ${rings[1].iconY})`}>
                <Path
                  d="M-4 0h1.6l1.1 -2.8l1.6 5.6l1.1 -2.8h2.6"
                  strokeWidth="1.35"
                />
              </G>
              {/* Flame icon (outer red) */}
              <G transform={`translate(${rings[2].iconX} ${rings[2].iconY})`}>
                <Path
                  d="M0 -3.6C1.6 -1.8 2.8 -0.4 2.8 1.2a2.8 2.8 0 0 1 -5.6 0c0 -1.3 0.7 -2.3 1.4 -3.1c0.1 1 0.8 1.3 1.1 0.4C-0.3 -2.2 -0.2 -3 0 -3.6z"
                  fill="#ffffff"
                  stroke="none"
                />
              </G>
            </G>
          ) : null}

          <G transform="translate(150 112) scale(1.1)" strokeLinejoin="round" strokeLinecap="round">
            <Path
              d="M0 -37V-12L-15 0M0 -12L15 0"
              stroke="#ad658d"
              strokeWidth="9"
              fill="none"
            />
            <Path d="M-3 -30H3M-3 -22H3" stroke="#f7bed5" strokeWidth="3" />
            <Use href="#happy-lobe" />
            <Use href="#happy-lobe" transform="scale(-1 1)" />
          </G>

          <SvgText
            x="150"
            y="190"
            textAnchor="middle"
            fontSize="31"
            fontWeight="700"
            fill="#172233"
          >
            {hasData ? mass.toFixed(1) : '—'}
          </SvgText>
          <SvgText x="150" y="210" textAnchor="middle" fontSize="14" fill="#526078">
            ไมโครกรัม (µg)
          </SvgText>
        </Svg>
      </View>

      <View style={s.legend}>
        {stats.map((item) => (
          <View key={item.label} style={s.stat}>
            <View style={s.statLabelRow}>
              <View style={[s.dot, { backgroundColor: item.color }]} />
              <Text style={s.statLabel}>{item.label}</Text>
            </View>
            <Text style={s.statValue}>{item.value}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 21,
    padding: 18,
    shadowColor: '#202c52',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  heading: {
    fontSize: 18,
    fontWeight: '700',
    color: '#172233',
  },
  sub: {
    fontSize: 12,
    color: '#59697d',
    marginTop: 2,
  },
  svgWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 8,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 99,
  },
  statLabel: {
    fontSize: 12,
    color: '#54647b',
    fontWeight: '500',
  },
  statValue: {
    fontSize: 17,
    fontWeight: '700',
    color: '#172233',
  },
})
