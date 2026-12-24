import { countries, CountryPicker } from './CountryPicker'
import React, { useState, useRef, useEffect } from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  Animated,
  Keyboard,
  StyleSheet,
} from 'react-native'
import { member, type Profile } from './hostatom'
import { Reveal, useShake, usePressScale } from './AccountMotion'
import Svg, { Path, Ellipse } from 'react-native-svg'

export function Button({
  title,
  onPress,
  disabled = false,
}: {
  title: string
  onPress: () => void
  disabled?: boolean
}) {
  const { scale, press } = usePressScale()
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPressIn={() => press(true)}
        onPressOut={() => press(false)}
        onPress={onPress}
        style={[styles.primary, disabled && { opacity: 0.55 }]}
      >
        <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff' }}>
          {title}
        </Text>
      </Pressable>
    </Animated.View>
  )
}
export function MemberLogin({ onLogin }: { onLogin: (user: Profile) => void }) {
  const [step, setStep] = useState<'login' | 'signup' | 'verify'>('login')
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [otp, setOtp] = useState('')
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [focus, setFocus] = useState('')
  const [seconds, setSeconds] = useState(0)
  const pass = useRef<React.ComponentRef<typeof TextInput>>(null),
    code = useRef<React.ComponentRef<typeof TextInput>>(null),
    lock = useRef(false)
  const { shake, x } = useShake()
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const [country, setCountry] = useState<(typeof countries)[number]>(
    countries[0],
  )
  const phone = /^\+?[\d ()-]+$/.test(email.trim())
  const verify = step === 'verify',
    signup = step === 'signup'
  const ready = verify ? otp.length === 6 : valid && password.length > 0
  useEffect(() => {
    if (seconds <= 0) return
    const t = setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => clearTimeout(t)
  }, [seconds])
  function change(next: typeof step) {
    setError('')
    setPassword('')
    setOtp('')
    setStep(next)
  }
  function field(name: string) {
    return {
      editable: !busy,
      onFocus: () => setFocus(name),
      onBlur: () => setFocus(''),
      style: [styles.input, focus === name && styles.focus],
    }
  }
  async function submit(resend = false) {
    if (lock.current) return
    if (!resend && !ready) {
      shake()
      return
    }
    if (signup && password.length < 8) {
      setError('ใช้รหัสผ่านอย่างน้อย 8 ตัวอักษร')
      shake()
      return
    }
    lock.current = true
    setBusy(true)
    setError('')
    Keyboard.dismiss()
    try {
      const address = email.trim()
      if (resend || signup) {
        if (resend) await member('resend', { email: address })
        else await member('signup', { email: address, password })
        change('verify')
        setSeconds(30)
        return
      }
      const user = verify
        ? await member('verify', { email: address, token: otp })
        : await member('login', { email: address, password })
      onLogin(user)
    } catch (e) {
      setError((e as Error).message)
      setOtp('')
      shake()
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  return (
    <Reveal kind="card">
      <View style={{ alignItems: 'center', marginBottom: 26 }}>
        <Svg width={64} height={56} viewBox="0 0 76 68" rotation={-8}>
          <Path
            fill="#64c9ff"
            d="M24 65C-1 65 -8 33 11 22C10 1 34 -5 45 9Q61 9 64 24C86 40 72 65 52 65Z"
          />
          <Ellipse cx={26} cy={34} rx={2.2} ry={3.4} fill="#172233" />
          <Ellipse cx={48} cy={34} rx={2.2} ry={3.4} fill="#172233" />
          <Path d="M31 40Q37 46 43 40Q37 51 31 40" fill="#172233" />
        </Svg>
        <Text accessibilityRole="header" style={styles.heading}>
          {verify
            ? 'ยืนยันการลงทะเบียน'
            : signup
              ? 'ลงทะเบียน Airify'
              : 'ยินดีต้อนรับสู่ Airify'}
        </Text>
        <Text style={styles.hint}>
          {verify
            ? 'กรอกรหัส 6 หลักที่ส่งไปยัง ' + email
            : valid
              ? 'กรอกรหัสผ่านเพื่อดำเนินการต่อ'
              : 'กรอกอีเมลของคุณ'}
        </Text>
      </View>
      <Reveal kind="step" key={verify ? 'otp' : 'identifier'}>
        <Animated.View style={{ gap: 20, transform: [{ translateX: x }] }}>
          {verify ? (
            <Pressable onPress={() => code.current?.focus()}>
              <View
                pointerEvents="none"
                style={{ flexDirection: 'row', gap: 8 }}
              >
                {Array.from({ length: 6 }, (_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.digit,
                      i === Math.min(5, otp.length) && styles.focus,
                    ]}
                  >
                    <Text style={{ fontSize: 21 }}>{otp[i]}</Text>
                  </View>
                ))}
              </View>
              <TextInput
                ref={code}
                autoFocus
                accessibilityLabel="รหัส OTP"
                autoComplete="one-time-code"
                keyboardType="number-pad"
                value={otp}
                editable={!busy}
                onChangeText={(v) => {
                  setOtp(v.replace(/\D/g, '').slice(0, 6))
                  setError('')
                }}
                style={{
                  ...StyleSheet.absoluteFill,
                  opacity: 0.02,
                  color: 'transparent',
                }}
                caretHidden
              />
            </Pressable>
          ) : (
            <>
              <View>
                <TextInput
                  {...field('email')}
                  style={[
                    ...field('email').style,
                    phone && { paddingLeft: 110 },
                  ]}
                  accessibilityLabel="อีเมล"
                  placeholder="อีเมล"
                  placeholderTextColor="#8b8b94"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  keyboardType="email-address"
                  returnKeyType="next"
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v)
                    setError('')
                    setPassword('')
                  }}
                  onSubmitEditing={() =>
                    valid ? pass.current?.focus() : shake()
                  }
                />
                {phone && (
                  <CountryPicker country={country} onSelect={setCountry} />
                )}
              </View>
              {phone && (
                <Text style={styles.hint}>ยังไม่เปิดให้ใช้ SMS กรุณาใช้อีเมล</Text>
              )}
              {valid && (
                <Reveal kind="password">
                  <TextInput
                    ref={pass}
                    {...field('password')}
                    placeholderTextColor="#8b8b94"
                    accessibilityLabel="รหัสผ่าน"
                    placeholder={signup ? 'รหัสผ่านอย่างน้อย 8 ตัวอักษร' : 'รหัสผ่าน'}
                    autoComplete={signup ? 'new-password' : 'current-password'}
                    secureTextEntry
                    value={password}
                    onChangeText={(v) => {
                      setError('')
                      setPassword(v)
                    }}
                    onSubmitEditing={() => submit()}
                  />
                </Reveal>
              )}
            </>
          )}
          {(ready || verify) && (
            <Reveal kind="button">
              <Button
                disabled={busy || !ready}
                title={
                  busy
                    ? 'กำลังดำเนินการ…'
                    : verify
                      ? 'ยืนยันรหัส'
                      : signup
                        ? 'ขอรหัส OTP'
                        : 'ดำเนินการต่อ'
                }
                onPress={() => submit()}
              />
            </Reveal>
          )}
          {error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            {!verify && (
              <Text style={styles.hint}>
                {signup ? 'มีบัญชีแล้ว?' : 'ยังไม่มีบัญชี?'}
              </Text>
            )}
            <Pressable
              disabled={busy}
              style={styles.link}
              onPress={() =>
                change(
                  step === 'login' ? 'signup' : signup ? 'login' : 'signup',
                )
              }
            >
              <Text style={styles.accent}>
                {verify ? 'เปลี่ยนอีเมล' : signup ? 'เข้าสู่ระบบ' : 'ลงทะเบียน'}
              </Text>
            </Pressable>
            {verify && (
              <Pressable
                style={styles.link}
                disabled={busy || seconds > 0}
                onPress={() => submit(true)}
              >
                <Text style={styles.hint}>
                  {seconds ? 'ส่งอีกครั้งใน ' + seconds + ' วินาที' : 'ส่งรหัสอีกครั้ง'}
                </Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      </Reveal>
    </Reveal>
  )
}
export const styles = StyleSheet.create({
  heading: {
    fontSize: 21,
    color: '#222',
    fontWeight: '700',
    marginTop: 23,
    marginBottom: 6,
    textAlign: 'center',
  },
  hint: { color: '#73737c', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  input: {
    height: 44,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: '#f6f7f9',
    paddingHorizontal: 14,
    color: '#17171b',
    fontSize: 16,
  },
  focus: { borderColor: '#9896ff', borderWidth: 2 },
  digit: {
    flex: 1,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#f6f7f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: '#6242f5',
    height: 44,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  link: { minHeight: 44, justifyContent: 'center' },
  accent: { color: '#6242f5', fontWeight: '600', fontSize: 15 },
  error: { color: '#ae1930', textAlign: 'center' },
})
