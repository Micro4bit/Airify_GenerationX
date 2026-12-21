import { useRef, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { auth } from './auth'
import type { useAccount } from './useAccount'

const primary = '#533AFD'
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

function Action({
  label,
  disabled,
  secondary,
  onPress,
}: {
  label: string
  disabled: boolean
  secondary?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={[s.button, secondary && s.secondary, disabled && s.disabled]}
      onPress={onPress}
    >
      <Text style={secondary ? s.link : s.action}>{label}</Text>
    </Pressable>
  )
}

export function Account({
  account,
}: {
  account: ReturnType<typeof useAccount>
}) {
  const { form, email, password, otp, session, notice, busy, go, act } = account
  const nextInput = useRef<ComponentRef<typeof TextInput>>(null)
  const submit = () => {
    Keyboard.dismiss()
    act('submit')
  }
  if (!auth.isConfigured()) {
    return (
      <>
        <Text accessibilityRole="header" style={s.title}>
          บัญชี
        </Text>
        <Text style={s.body}>
          {auth.getMode() === 'demo'
            ? 'โหมดออฟไลน์จำลอง ใช้แท็บพื้นที่และตั้งค่า ADD ได้'
            : 'ตั้งค่าระบบบัญชีให้ครบเพื่อเข้าสู่ระบบ'}
        </Text>
        {auth.getMode() !== 'demo' &&
          auth.getMissingConfig().map((key) => (
            <Text key={key} style={s.body}>
              {key}
            </Text>
          ))}
      </>
    )
  }

  const hasPassword = form === 'login' || form === 'signup' || form === 'reset'
  return (
    <>
      <Text accessibilityRole="header" style={s.title}>
        {session ? 'บัญชี' : titles[form]}
      </Text>
      {busy && (
        <ActivityIndicator
          color={primary}
          accessibilityLabel="กำลังตรวจสอบบัญชี"
        />
      )}
      {notice && (
        <Text
          accessibilityRole={notice.error ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
          style={s.body}
        >
          {notice.text}
        </Text>
      )}
      {session ? (
        <>
          <Text style={s.body}>เข้าสู่ระบบแล้ว</Text>
          <Text style={s.body}>{session.user.email}</Text>
          <Action
            label="ออกจากระบบ"
            disabled={busy}
            onPress={() => act('logout')}
          />
        </>
      ) : (
        <>
          {form === 'confirm' && (
            <Text style={s.body}>
              เปิดลิงก์ในอีเมล หรือกรอกรหัสยืนยัน 6 หลัก
            </Text>
          )}
          {form === 'forgot' && (
            <Text style={s.body}>
              เปิดลิงก์จากอีเมลบนอุปกรณ์นี้เพื่อตั้งรหัสผ่านใหม่
            </Text>
          )}
          {form !== 'reset' && (
            <View style={s.field}>
              <Text style={s.body}>อีเมล</Text>
              <TextInput
                accessibilityLabel="อีเมล"
                style={s.input}
                value={email}
                onChangeText={account.setEmail}
                editable={!busy}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                returnKeyType={form === 'forgot' ? 'send' : 'next'}
                submitBehavior="submit"
                onSubmitEditing={
                  form === 'forgot' ? submit : () => nextInput.current?.focus()
                }
              />
            </View>
          )}
          {hasPassword && (
            <View style={s.field}>
              <Text style={s.body}>
                {form === 'login'
                  ? 'รหัสผ่าน'
                  : 'รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)'}
              </Text>
              <TextInput
                ref={nextInput}
                accessibilityLabel={
                  form === 'login' ? 'รหัสผ่าน' : 'รหัสผ่านใหม่'
                }
                style={s.input}
                value={password}
                onChangeText={account.setPassword}
                editable={!busy}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={
                  form === 'login' ? 'current-password' : 'new-password'
                }
                returnKeyType="go"
                onSubmitEditing={submit}
              />
            </View>
          )}
          {form === 'confirm' && (
            <View style={s.field}>
              <Text style={s.body}>รหัสยืนยัน 6 หลัก</Text>
              <TextInput
                ref={nextInput}
                accessibilityLabel="รหัสยืนยัน 6 หลัก"
                style={s.input}
                value={otp}
                onChangeText={(value) =>
                  account.setOtp(value.replace(/\D/g, ''))
                }
                editable={!busy}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={6}
              />
            </View>
          )}
          <Action
            label={submitLabels[form]}
            disabled={busy || (form === 'confirm' && otp.length !== 6)}
            onPress={submit}
          />
          {form === 'login' && (
            <>
              <Action
                label="สมัครบัญชี"
                secondary
                disabled={busy}
                onPress={() => go('signup')}
              />
              <Action
                label="ยืนยันอีเมล"
                secondary
                disabled={busy}
                onPress={() => go('confirm')}
              />
              <Action
                label="ลืมรหัสผ่าน"
                secondary
                disabled={busy}
                onPress={() => go('forgot')}
              />
              {notice?.error && (
                <Action
                  label="ตรวจสอบเซสชันอีกครั้ง"
                  secondary
                  disabled={busy}
                  onPress={() => act('restore')}
                />
              )}
            </>
          )}
          {form === 'confirm' && (
            <Action
              label="ส่งอีเมลยืนยันอีกครั้ง"
              secondary
              disabled={busy}
              onPress={() => act('resend')}
            />
          )}
          {form !== 'login' && (
            <Action
              label={
                form === 'reset' ? 'ยกเลิกการตั้งรหัสผ่าน' : 'กลับไปเข้าสู่ระบบ'
              }
              secondary
              disabled={busy}
              onPress={() => (form === 'reset' ? act('logout') : go('login'))}
            />
          )}
        </>
      )}
    </>
  )
}

const s = StyleSheet.create({
  title: { fontSize: 30, fontWeight: '500', color: '#061B31' },
  body: { color: '#50617A', fontSize: 16, lineHeight: 24 },
  field: { gap: 6 },
  input: {
    minHeight: 48,
    padding: 12,
    borderColor: '#D6D9FC',
    borderWidth: 1,
    borderRadius: 4,
    color: '#061B31',
    fontSize: 16,
  },
  button: {
    backgroundColor: primary,
    borderRadius: 4,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  secondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6D9FC',
  },
  disabled: { opacity: 0.5 },
  action: { color: '#FFFFFF', fontSize: 16 },
  link: { color: primary, fontSize: 16 },
})
