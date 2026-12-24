import React, { useState } from 'react'
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native'
import { SvgXml } from 'react-native-svg'
import { ChevronDown, Search, Check, X } from 'lucide-react-native'
import * as flags from 'country-flag-icons/string/3x2'

export const countries = [
  { code: 'TH', name: 'Thailand', dial: '+66' },
  { code: 'US', name: 'United States', dial: '+1' },
  { code: 'GB', name: 'United Kingdom', dial: '+44' },
  { code: 'SG', name: 'Singapore', dial: '+65' },
  { code: 'JP', name: 'Japan', dial: '+81' },
  { code: 'KR', name: 'South Korea', dial: '+82' },
  { code: 'AU', name: 'Australia', dial: '+61' },
  { code: 'DE', name: 'Germany', dial: '+49' },
  { code: 'FR', name: 'France', dial: '+33' },
  { code: 'NL', name: 'Netherlands', dial: '+31' },
  { code: 'CH', name: 'Switzerland', dial: '+41' },
  { code: 'CA', name: 'Canada', dial: '+1' },
  { code: 'HK', name: 'Hong Kong', dial: '+852' },
  { code: 'TW', name: 'Taiwan', dial: '+886' },
  { code: 'MY', name: 'Malaysia', dial: '+60' },
  { code: 'ID', name: 'Indonesia', dial: '+62' },
  { code: 'VN', name: 'Vietnam', dial: '+84' },
  { code: 'PH', name: 'Philippines', dial: '+63' },
  { code: 'IN', name: 'India', dial: '+91' },
  { code: 'AE', name: 'United Arab Emirates', dial: '+971' },
] as const
const thaiNames = {
  TH: 'ไทย',
  US: 'สหรัฐอเมริกา',
  GB: 'สหราชอาณาจักร อังกฤษ',
  SG: 'สิงคโปร์',
  JP: 'ญี่ปุ่น',
  KR: 'เกาหลีใต้',
  AU: 'ออสเตรเลีย',
  DE: 'เยอรมนี',
  FR: 'ฝรั่งเศส',
  NL: 'เนเธอร์แลนด์',
  CH: 'สวิตเซอร์แลนด์',
  CA: 'แคนาดา',
  HK: 'ฮ่องกง',
  TW: 'ไต้หวัน',
  MY: 'มาเลเซีย',
  ID: 'อินโดนีเซีย',
  VN: 'เวียดนาม',
  PH: 'ฟิลิปปินส์',
  IN: 'อินเดีย',
  AE: 'สหรัฐอาหรับเอมิเรตส์',
}
type Country = (typeof countries)[number]
function Flag({ code }: { code: Country['code'] }) {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 11,
        overflow: 'hidden',
        alignItems: 'center',
      }}
    >
      <SvgXml xml={flags[code]} width={33} height={22} />
    </View>
  )
}
export function CountryPicker({
  country,
  onSelect,
}: {
  country: Country
  onSelect: (value: Country) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(country)
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const matches = countries.filter((c) =>
    [c.name, c.code, c.dial, thaiNames[c.code]].some((v) =>
      v.toLowerCase().includes(query),
    ),
  )
  const close = () => setOpen(false)
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'รหัสประเทศ ' + country.name + ' ' + country.dial}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          Keyboard.dismiss()
          setSearch('')
          setDraft(country)
          setOpen(true)
        }}
        style={[s.row, s.dial]}
        hitSlop={4}
      >
        <Flag code={country.code} />
        <Text style={{ fontWeight: '600', color: '#202127' }}>
          {country.dial}
        </Text>
        <ChevronDown size={14} color="#303039" />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={s.overlay}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessible={false}
          />
          <View style={s.panel}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={{ fontSize: 19, fontWeight: '700' }}>รหัสประเทศ</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="ปิด"
                onPress={close}
                hitSlop={10}
              >
                <X size={21} color="#222" />
              </Pressable>
            </View>
            <View style={[s.row, s.search]}>
              <Search color="#737482" size={18} />
              <TextInput
                style={{ flex: 1, color: '#222', height: 44 }}
                placeholder="ค้นหาประเทศ"
                placeholderTextColor="#737482"
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
              />
            </View>
            <ScrollView showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ flexShrink: 1 }}
            >
              {matches.map((c) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: c.code === draft.code }}
                  key={c.code}
                  onPress={() => {
                    setDraft(c)
                    Keyboard.dismiss()
                  }}
                  style={[s.row, { minHeight: 48 }]}
                >
                  <Flag code={c.code} />
                  <Text style={{ flex: 1, fontSize: 16 }}>{c.name}</Text>
                  <Text style={{ color: '#646571' }}>{c.dial}</Text>
                  <View
                    style={[
                      s.circle,
                      c.code === draft.code && {
                        backgroundColor: '#6242f5',
                        borderWidth: 0,
                      },
                    ]}
                  >
                    {c.code === draft.code && <Check size={14} color="white" />}
                  </View>
                </Pressable>
              ))}
              {!matches.length && <Text>ไม่พบประเทศ</Text>}
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onSelect(draft)
                close()
              }}
              style={{
                backgroundColor: '#6242f5',
                borderRadius: 14,
                padding: 12,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: 'white', fontWeight: '600' }}>ยืนยัน</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  )
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dial: {
    position: 'absolute',
    left: 6,
    top: 5,
    height: 34,
    paddingHorizontal: 7,
    gap: 4,
    backgroundColor: '#e9ebef',
    borderRadius: 10,
  },
  overlay: {
    flex: 1,
    backgroundColor: '#14152155',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  panel: {
    backgroundColor: 'white',
    width: '100%',
    maxWidth: 360,
    maxHeight: '90%',
    padding: 18,
    borderRadius: 24,
    gap: 14,
  },
  search: {
    backgroundColor: '#f4f5f7',
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  circle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ccd0dc',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
