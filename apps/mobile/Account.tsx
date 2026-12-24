import { Reveal, useShake, usePressScale } from './AccountMotion'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import Svg, { Circle, Ellipse, Path } from 'react-native-svg'
import { auth } from './auth'
import type { useAccount } from './useAccount'

const primary = '#5334da'
const ink = '#172233'
const muted = '#59697d'

const titles = {
  login: 'เข้าสู่ระบบ',
  signup: 'สมัครบัญชี',
  confirm: 'ยืนยันอีเมล',
  forgot: 'ลืมรหัสผ่าน',
  reset: 'ตั้งรหัสผ่านใหม่',
}
const submitLabels = {
  ...titles,
  forgot: 'ส่งลิงก์ตั้งรหัสผ่าน',
  reset: 'บันทึกรหัสผ่านใหม่',
}

function CloudLogo() {
  return (
    <View style={s.logoWrap} accessibilityElementsHidden>
      <Svg width={78} height={58} viewBox="0 0 72 54">
        <Path
          d="M19 46h33c8.3 0 15-6.2 15-13.9 0-6.8-5.1-12.6-12-13.7C53.2 9.4 45.2 3 35.8 3 25 3 16.2 11.4 16 21.8 9.2 22.9 4 28.5 4 35.2 4 41.2 10.7 46 19 46z"
          fill="#55c2ff"
        />
        <Ellipse cx="28" cy="29" rx="2.3" ry="3.2" fill="#172233" />
        <Ellipse cx="44" cy="29" rx="2.3" ry="3.2" fill="#172233" />
        <Path
          d="M31 35q5 5 10 0"
          fill="none"
          stroke="#172233"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <Circle cx="23" cy="34" r="3" fill="#ff8fa3" opacity={0.7} />
        <Circle cx="49" cy="34" r="3" fill="#ff8fa3" opacity={0.7} />
      </Svg>
    </View>
  )
}

function Action({
  label,
  disabled,
  secondary,
  danger,
  onPress,
}: {
  label: string
  disabled: boolean
  secondary?: boolean
  danger?: boolean
  onPress: () => void
}) {
  const { scale, press } = usePressScale()
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPressIn={() => press(true)}
        onPressOut={() => press(false)}
        accessibilityRole="button"
        disabled={disabled}
        accessibilityState={{ disabled }}
        style={[
          s.button,
          secondary && s.secondary,
          danger && s.danger,
          disabled && s.disabled,
        ]}
        onPress={onPress}
      >
        <Text style={danger ? s.dangerText : secondary ? s.link : s.action}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  )
}

export function AccountSettings({
  userLabel,
  isDemo,
  initialDisplayName,
  initialWeightKg, initialHeight, prefs, onPreference, timeline, manageTimeline,
  onSaveProfile,
  onLogout,
}: {
  userLabel: string
  isDemo: boolean
  initialDisplayName?: string
  initialWeightKg?: string
  initialHeight?: string
  prefs?:import('./hostatom').Profile['prefs']
  onPreference?:(value:NonNullable<import('./hostatom').Profile['prefs']>)=>void
  timeline?:boolean
  manageTimeline?:()=>void
  onSaveProfile?: (name: string, weightKg: string,heightCm:string) => Promise<void> | void
  onLogout: () => void
}) {
  const allowProcessing=!!timeline, allowLocation=!!prefs?.gps,areaAlerts=!!prefs?.areaAlerts,riskAlerts=!!prefs?.riskAlerts
  const [editingProfile, setEditingProfile] = useState(false)
  const [displayName, setDisplayName] = useState(
    initialDisplayName || 'ผู้ใช้งาน Airify',
  )
  const [weightKg, setWeightKg] = useState(initialWeightKg ?? '')
  const [heightCm,setHeightCm]=useState(initialHeight??'')
  useEffect(()=>{if(!editingProfile){setHeightCm(initialHeight??'');setWeightKg(initialWeightKg??'');setDisplayName(initialDisplayName??'')}},[initialHeight,initialWeightKg,initialDisplayName,editingProfile])
  const isEmailPrimary = userLabel.includes('@')
  const [linkedContact, setLinkedContact] = useState('')
  const [linkingOpen, setLinkingOpen] = useState(false)
  const [linkDraft, setLinkDraft] = useState('')

  return (
    <>
      <View style={s.card}>
        <View style={s.profileRow}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{displayName.slice(0, 1).toUpperCase() || 'A'}</Text>
          </View>
          <View style={s.flex}>
            <Text style={s.profileName}>{displayName}</Text>
            <Text style={s.profileMeta}>{userLabel}</Text>
            <Text style={s.profileMeta}>
              {isDemo ? 'เซสชันโหมดสาธิต · ออฟไลน์' : 'บัญชี Airify'}
            </Text>
          </View>
        </View>

        <View style={s.divider} />

        <View style={s.infoRow}>
          <Text style={s.settingLabel}>
            {isEmailPrimary ? 'อีเมล' : 'เบอร์โทรศัพท์'}
          </Text>
          <View style={s.statusBadge}>
            <Text style={s.statusBadgeText}>เชื่อมแล้ว</Text>
          </View>
        </View>

        <View style={s.infoRow}>
          <Text style={s.settingLabel}>
            {isEmailPrimary ? 'เบอร์โทรศัพท์' : 'อีเมล'}
          </Text>
          {linkedContact ? (
            <View style={s.statusBadge}>
              <Text style={s.statusBadgeText}>เชื่อมแล้ว · {linkedContact}</Text>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setLinkingOpen((v) => !v)}
              style={s.miniBtn}
            >
              <Text style={s.miniBtnText}>
                {isEmailPrimary ? '+ เชื่อมเบอร์โทร' : '+ เชื่อมอีเมล'}
              </Text>
            </Pressable>
          )}
        </View>

        {linkingOpen && !linkedContact ? (
          <View style={s.inlineForm}>
            <TextInput
              placeholder={isEmailPrimary ? 'กรอกเบอร์โทรศัพท์' : 'กรอกอีเมล'}
              placeholderTextColor="#94a3b8"
              keyboardType={isEmailPrimary ? 'phone-pad' : 'email-address'}
              autoCapitalize="none"
              value={linkDraft}
              onChangeText={setLinkDraft}
              style={s.input}
            />
            <Action
              label="บันทึกการเชื่อมต่อ"
              disabled={!linkDraft.trim()}
              onPress={() => {
                setLinkedContact(linkDraft.trim())
                setLinkDraft('')
                setLinkingOpen(false)
              }}
            />
          </View>
        ) : null}

        <View style={s.divider} />

        <View style={s.infoRow}>
          <Text style={s.settingLabel}>น้ำหนักตัว</Text>
          <Text style={s.infoValue}>{weightKg} กก.</Text>
        </View>

        {editingProfile ? (
          <View style={s.inlineForm}>
            <TextInput
              placeholder="ชื่อบัญชี"
              placeholderTextColor="#94a3b8"
              value={displayName}
              onChangeText={setDisplayName}
              style={s.input}
            />
            <TextInput
              placeholder="น้ำหนัก (กก.)"
              placeholderTextColor="#94a3b8"
              keyboardType="decimal-pad"
              value={weightKg}
              onChangeText={setWeightKg}
              style={s.input}
            />
            <TextInput placeholder="ส่วนสูง (ซม.)" keyboardType="decimal-pad" style={s.input} value={heightCm} onChangeText={setHeightCm}/>
            <Action
              label="บันทึกข้อมูลส่วนตัว"
              disabled={false}
              onPress={async () => {
                await onSaveProfile?.(displayName.trim(), weightKg.trim(),heightCm.trim())
                setEditingProfile(false)
              }}
            />
          </View>
        ) : (
          <Action
            label="แก้ไขข้อมูลส่วนตัว"
            disabled={false}
            secondary
            onPress={() => setEditingProfile(true)}
          />
        )}

        <Action label="ออกจากระบบ" disabled={false} danger onPress={onLogout} />
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>ความเป็นส่วนตัว (PDPA)</Text>
        <View style={s.settingRow}>
          <View style={s.flex}>
            <Text style={s.settingLabel}>ซิงก์ไทม์ไลน์</Text>
            <Text style={s.settingHint}>
              {allowProcessing
                ? 'เปิดอยู่ · แตะเพื่อจัดการไทม์ไลน์'
                : 'ปิดอยู่ · แตะเพื่ออ่านรายละเอียด'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="ซิงก์ไทม์ไลน์"
            value={allowProcessing}
            onValueChange={manageTimeline}
            trackColor={{ false: '#cbd5e1', true: '#a5b4fc' }}
            thumbColor={allowProcessing ? primary : '#f8fafc'}
          />
        </View>
        <View style={s.divider} />
        <View style={s.settingRow}>
          <View style={s.flex}>
            <Text style={s.settingLabel}>อนุญาตให้ติดตามตำแหน่ง (GPS)</Text>
            <Text style={s.settingHint}>
              {allowLocation
                ? 'เปิดอยู่ — ใช้ค้นหาเขตที่อยู่ใกล้ที่สุดและแสดงค่าฝุ่นอัตโนมัติ'
                : 'ปิดอยู่ — เลือกเขตพื้นที่ได้ด้วยตนเองเท่านั้น'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="อนุญาตให้ติดตามตำแหน่ง (GPS)"
            value={allowLocation}
            onValueChange={gps=>onPreference?.({gps})}
            trackColor={{ false: '#cbd5e1', true: '#a5b4fc' }}
            thumbColor={allowLocation ? primary : '#f8fafc'}
          />
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.sectionTitle}>การตั้งค่า</Text>
        <View style={s.settingRow}>
          <View style={s.flex}>
            <Text style={s.settingLabel}>แจ้งเตือนค่าฝุ่น</Text>
            <Text style={s.settingHint}>
              {allowLocation
                ? 'ทำงานร่วมกับ GPS — แจ้งเตือนเมื่อค่า PM2.5 เปลี่ยนหรือย้ายพื้นที่'
                : 'กรุณาเปิด “อนุญาตให้ติดตามตำแหน่ง (GPS)” เพื่อใช้งาน'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="แจ้งเตือนค่าฝุ่น"
            value={allowLocation && areaAlerts}
            disabled={!allowLocation}
            onValueChange={areaAlerts=>onPreference?.({areaAlerts})}
            trackColor={{ false: '#cbd5e1', true: '#a5b4fc' }}
            thumbColor={allowLocation && areaAlerts ? primary : '#f8fafc'}
          />
        </View>
        <View style={s.divider} />
        <View style={s.settingRow}>
          <View style={s.flex}>
            <Text style={s.settingLabel}>แจ้งเตือนระดับความเสี่ยง</Text>
            <Text style={s.settingHint}>
              {allowLocation
                ? 'ทำงานร่วมกับ GPS — แจ้งเตือนเมื่อระดับความเสี่ยงปอดเพิ่มสูงขึ้น'
                : 'กรุณาเปิด “อนุญาตให้ติดตามตำแหน่ง (GPS)” เพื่อใช้งาน'}
            </Text>
          </View>
          <Switch
            accessibilityLabel="แจ้งเตือนระดับความเสี่ยง"
            value={allowLocation && riskAlerts}
            disabled={!allowLocation}
            onValueChange={riskAlerts=>onPreference?.({riskAlerts})}
            trackColor={{ false: '#cbd5e1', true: '#a5b4fc' }}
            thumbColor={allowLocation && riskAlerts ? primary : '#f8fafc'}
          />
        </View>
        <View style={s.divider} />
        <View style={s.infoRow}>
          <Text style={s.settingLabel}>เวอร์ชันแอป</Text>
          <Text style={s.infoValue}>v0.2.0</Text>
        </View>
      </View>
    </>
  )
}

export function Account({
  account,
  onDemoLogin,
}: {
  account: ReturnType<typeof useAccount>
  onDemoLogin?: () => void
}) {
  const { form, email, password, otp, session, notice, busy, go, act } = account
  const [previewId, setPreviewId] = useState('')
  const [previewNotice, setPreviewNotice] = useState('')
  const [focused, setFocused] = useState(false)
  const { x: shakeX, shake: triggerShake } = useShake()
  const nextInput = useRef<ComponentRef<typeof TextInput>>(null)
  const previewCanContinue = previewId.trim().length > 0

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const credentials = form === 'login' || form === 'signup'
  const showPassword = form === 'reset' || (credentials && validEmail)
  const ready = showPassword
    ? password.length > 0
    : validEmail &&
      (form === 'forgot' || (form === 'confirm' && otp.length === 6))

  useEffect(() => {
    if (notice?.error) triggerShake()
  }, [notice, triggerShake])

  const submit = () => {
    if (busy) return
    if (!ready) return triggerShake()
    Keyboard.dismiss()
    act('submit')
  }

  if (!auth.isConfigured()) {
    const canContinue = previewCanContinue
    return (
      <Reveal kind="card">
        <View style={[s.card, s.cardFlat]}>
          <View style={s.center}>
            <CloudLogo />
            <Text accessibilityRole="header" style={s.heroTitle}>
              ยินดีต้อนรับสู่ Airify
            </Text>
            <Text style={s.subtitle}>กรอกอีเมลหรือเบอร์โทรศัพท์ของคุณ</Text>
          </View>

          <View style={s.formWrap}>
            <Animated.View style={{ transform: [{ translateX: shakeX }] }}>
              <TextInput
                accessibilityLabel="อีเมลหรือเบอร์โทรศัพท์"
                placeholder="อีเมลหรือเบอร์โทรศัพท์"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                value={previewId}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onChangeText={(v) => {
                  setPreviewId(v)
                  setPreviewNotice('')
                }}
                onSubmitEditing={() => {
                  if (!canContinue) triggerShake()
                }}
                style={[s.input, focused && s.inputFocused]}
              />
            </Animated.View>

            {canContinue ? (
              <Reveal kind="button">
                <Action
                  label="ดำเนินการต่อ"
                  disabled={false}
                  onPress={() => {
                    Keyboard.dismiss()
                    if (onDemoLogin) {
                      onDemoLogin()
                    } else {
                      setPreviewNotice(
                        auth.getMode() === 'demo'
                          ? 'โหมดออฟไลน์จำลอง — ยังไม่ได้เชื่อมต่อระบบยืนยันตัวตนจริง'
                          : 'ยังตั้งค่าระบบบัญชีไม่ครบ ไม่สามารถเข้าสู่ระบบได้ในขณะนี้',
                      )
                    }
                  }}
                />
              </Reveal>
            ) : (
              <Text style={s.helperText}>
                หากยังไม่เคยลงทะเบียน คลิก{' '}
                <Text
                  style={s.accent}
                  onPress={() =>
                    setPreviewNotice(
                      'โหมดออฟไลน์จำลอง — ยังไม่เปิดลงทะเบียนจริง',
                    )
                  }
                >
                  ลงทะเบียน
                </Text>
              </Text>
            )}

            {previewNotice ? (
              <View style={s.noticeBox}>
                <Text accessibilityLiveRegion="polite" style={s.noticeText}>
                  {previewNotice}
                </Text>
              </View>
            ) : null}

            {auth.getMode() !== 'demo' &&
              auth.getMissingConfig().map((key) => (
                <Text key={key} style={s.metaText}>
                  {key}
                </Text>
              ))}
          </View>
        </View>
      </Reveal>
    )
  }

  return (
    <Reveal kind="card">
      <View style={s.card}>
        <View style={s.center}>
          <CloudLogo />
          <Text accessibilityRole="header" style={s.heroTitle}>
            {session ? 'บัญชีของคุณ' : titles[form]}
          </Text>
        </View>

        {busy && (
          <ActivityIndicator
            color={primary}
            accessibilityLabel="กำลังตรวจสอบบัญชี"
          />
        )}
        {notice && (
          <Reveal kind="notice">
            <View style={s.noticeBox}>
              <Text
                accessibilityRole={notice.error ? 'alert' : undefined}
                accessibilityLiveRegion="polite"
                style={[s.noticeText, notice.error && s.errorText]}
              >
                {notice.text}
              </Text>
            </View>
          </Reveal>
        )}
        {session ? (
          <View style={s.formWrap}>
            <Text style={s.subtitle}>เข้าสู่ระบบแล้ว</Text>
            <Text style={s.bodyCenter}>{session.user.email}</Text>
            <Action
              label="ออกจากระบบ"
              disabled={busy}
              onPress={() => act('logout')}
            />
          </View>
        ) : (
          <Reveal kind="step" key={form}>
            <Animated.View
              style={[s.formWrap, { transform: [{ translateX: shakeX }] }]}
            >
              {form === 'confirm' && (
                <Text style={s.subtitle}>
                  เปิดลิงก์ในอีเมล หรือกรอกรหัสยืนยัน 6 หลัก
                </Text>
              )}
              {form !== 'reset' && (
                <TextInput
                  accessibilityLabel="อีเมล"
                  placeholder="อีเมล"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  returnKeyType={
                    credentials || form === 'confirm' ? 'next' : 'done'
                  }
                  value={email}
                  editable={!busy}
                  onChangeText={(value) => {
                    if (credentials && password) account.setPassword('')
                    account.setEmail(value)
                  }}
                  onSubmitEditing={() =>
                    credentials || form === 'confirm'
                      ? nextInput.current
                        ? nextInput.current.focus()
                        : triggerShake()
                      : submit()
                  }
                  style={s.input}
                />
              )}
              {showPassword && (
                <Reveal kind="password">
                  <TextInput
                    ref={nextInput}
                    accessibilityLabel={
                      form === 'reset' ? 'รหัสผ่านใหม่' : 'รหัสผ่าน'
                    }
                    placeholder={form === 'reset' ? 'รหัสผ่านใหม่' : 'รหัสผ่าน'}
                    placeholderTextColor="#94a3b8"
                    secureTextEntry
                    autoComplete={
                      form === 'login' ? 'current-password' : 'new-password'
                    }
                    returnKeyType="done"
                    value={password}
                    editable={!busy}
                    onChangeText={(value) => account.setPassword(value)}
                    onSubmitEditing={submit}
                    style={s.input}
                  />
                </Reveal>
              )}
              {form === 'confirm' && (
                <TextInput
                  ref={nextInput}
                  accessibilityLabel="รหัสยืนยัน 6 หลัก"
                  placeholder="รหัสยืนยัน 6 หลัก"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  maxLength={6}
                  returnKeyType="done"
                  value={otp}
                  editable={!busy}
                  onChangeText={(value) =>
                    account.setOtp(value.replace(/\D/g, '').slice(0, 6))
                  }
                  onSubmitEditing={submit}
                  style={s.input}
                />
              )}
              {ready && (
                <Reveal kind="button">
                  <Action
                    label={submitLabels[form]}
                    disabled={busy}
                    onPress={submit}
                  />
                </Reveal>
              )}
              {form === 'confirm' && (
                <Action
                  label="ส่งรหัสอีกครั้ง"
                  disabled={busy}
                  secondary
                  onPress={() => act('resend')}
                />
              )}
              {form === 'login' && (
                <>
                  <Text style={s.helperText}>
                    หากยังไม่เคยลงทะเบียน คลิก{' '}
                    <Text
                      style={s.accent}
                      onPress={() => {
                        if (!busy) go('signup')
                      }}
                    >
                      ลงทะเบียน
                    </Text>
                  </Text>
                  <Action
                    label="ลืมรหัสผ่าน"
                    disabled={busy}
                    secondary
                    onPress={() => go('forgot')}
                  />
                </>
              )}
              {form !== 'login' && (
                <Action
                  label={
                    form === 'reset'
                      ? 'ยกเลิกและออกจากระบบ'
                      : 'กลับไปเข้าสู่ระบบ'
                  }
                  disabled={busy}
                  secondary
                  onPress={() =>
                    form === 'reset' ? act('logout') : go('login')
                  }
                />
              )}
            </Animated.View>
          </Reveal>
        )}
      </View>
    </Reveal>
  )
}

const s = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 28,
    gap: 16,
    shadowColor: '#202c52',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardFlat: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    paddingHorizontal: 12,
    paddingVertical: 16,
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
  },
  inputFocused: {
    borderWidth: 2,
    borderColor: primary,
  },
  center: {
    alignItems: 'center',
    gap: 6,
  },
  logoWrap: {
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: ink,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  bodyCenter: {
    fontSize: 15,
    color: ink,
    fontWeight: '600',
    textAlign: 'center',
  },
  formWrap: {
    gap: 12,
    marginTop: 4,
  },
  input: {
    height: 46,
    paddingHorizontal: 14,
    backgroundColor: '#f6f7f9',
    borderRadius: 12,
    color: ink,
    fontSize: 15,
    fontWeight: '500',
  },
  button: {
    height: 46,
    backgroundColor: primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondary: {
    backgroundColor: '#f3f5fa',
  },
  danger: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  dangerText: {
    color: '#dc2626',
    fontSize: 15,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.55,
  },
  action: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  link: {
    color: primary,
    fontSize: 14,
    fontWeight: '600',
  },
  helperText: {
    fontSize: 13,
    color: muted,
    textAlign: 'center',
    marginTop: 2,
  },
  accent: {
    color: primary,
    fontWeight: '700',
  },
  noticeBox: {
    backgroundColor: '#f3f5fa',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noticeText: {
    fontSize: 13,
    color: '#465568',
    textAlign: 'center',
    lineHeight: 19,
  },
  errorText: {
    color: '#b12343',
  },
  metaText: {
    fontSize: 12,
    color: muted,
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#eceaff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: primary,
  },
  profileName: {
    fontSize: 16,
    fontWeight: '700',
    color: ink,
  },
  profileMeta: {
    fontSize: 13,
    color: muted,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ink,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: ink,
  },
  settingHint: {
    fontSize: 12,
    color: muted,
    marginTop: 2,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    backgroundColor: '#edf0f5',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: muted,
  },
  miniBtn: {
    backgroundColor: '#eceaff',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  miniBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: primary,
  },
  statusBadge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#059669',
  },
  inlineForm: {
    gap: 10,
    marginTop: 4,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
})
