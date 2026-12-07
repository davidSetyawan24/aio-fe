import { describe, expect, it } from 'vitest'
import { SECURITY, fieldMessages, validateWifi, wifiQrText } from './wifi'

describe('SECURITY', () => {
  it('punya tiga jenis', () => {
    expect(SECURITY.map((s) => s.key)).toEqual(['wpa', 'wep', 'nopass'])
    expect(SECURITY[2].label).toBe('Tanpa password')
  })
})

describe('wifiQrText', () => {
  it('format WPA, WEP, nopass', () => {
    expect(wifiQrText({ ssid: 'Rumah', security: 'wpa', password: 'rahasia123' })).toBe('WIFI:T:WPA;S:Rumah;P:rahasia123;;')
    expect(wifiQrText({ ssid: 'Rumah', security: 'wep', password: '12345' })).toBe('WIFI:T:WEP;S:Rumah;P:12345;;')
    expect(wifiQrText({ ssid: 'Tamu', security: 'nopass', password: null })).toBe('WIFI:T:nopass;S:Tamu;;')
  })
  it('escape karakter khusus', () => {
    expect(wifiQrText({ ssid: 'Rumah;5G', security: 'wpa', password: 'abcdefgh' })).toBe('WIFI:T:WPA;S:Rumah\\;5G;P:abcdefgh;;')
    expect(wifiQrText({ ssid: 'Rumah', security: 'wpa', password: 'a"b\\c' })).toBe('WIFI:T:WPA;S:Rumah;P:a\\"b\\\\c;;')
    expect(wifiQrText({ ssid: 'Rumah', security: 'wpa', password: 'x:y,z' })).toBe('WIFI:T:WPA;S:Rumah;P:x\\:y\\,z;;')
  })
  it('emoji utuh', () => {
    expect(wifiQrText({ ssid: 'Rumah 🏠', security: 'nopass' })).toBe('WIFI:T:nopass;S:Rumah 🏠;;')
  })
})

describe('validateWifi', () => {
  const ok = { label: 'Rumah', ssid: 'Rumah', security: 'wpa', password: 'rahasia123' }
  it('lolos', () => {
    expect(validateWifi(ok, { passwordRequired: true })).toBeNull()
  })
  it('label & ssid', () => {
    expect(validateWifi({ ...ok, label: '  ' }, { passwordRequired: true }).label).toBe('Isi dulu labelnya.')
    expect(validateWifi({ ...ok, label: 'a'.repeat(41) }, { passwordRequired: true }).label).toBe('Maksimal 40 karakter.')
    expect(validateWifi({ ...ok, ssid: ' ' }, { passwordRequired: true }).ssid).toBe('Isi dulu nama WiFi-nya.')
    expect(validateWifi({ ...ok, ssid: 'a'.repeat(33) }, { passwordRequired: true }).ssid).toBe('Maksimal 32 karakter.')
  })
  it('security', () => {
    expect(validateWifi({ ...ok, security: 'x' }, { passwordRequired: true }).security).toBe('Pilih jenis keamanannya.')
  })
  it('password wajib', () => {
    expect(validateWifi({ ...ok, password: '' }, { passwordRequired: true }).password).toBe('Isi dulu password-nya.')
  })
  it('password WPA', () => {
    expect(validateWifi({ ...ok, password: '1234567' }, { passwordRequired: true }).password).toBe('Password WPA minimal 8 karakter.')
    expect(validateWifi({ ...ok, password: 'a'.repeat(64) }, { passwordRequired: true }).password).toBe('Maksimal 63 karakter.')
    expect(validateWifi({ ...ok, password: 'a'.repeat(63) }, { passwordRequired: true })).toBeNull()
  })
  it('password WEP', () => {
    const wep = { ...ok, security: 'wep' }
    const msg = 'Password WEP harus 5 atau 13 karakter (atau 10/26 hex).'
    expect(validateWifi({ ...wep, password: '1234' }, { passwordRequired: true }).password).toBe(msg)
    expect(validateWifi({ ...wep, password: '123456' }, { passwordRequired: true }).password).toBe(msg)
    expect(validateWifi({ ...wep, password: 'abcde' }, { passwordRequired: true })).toBeNull()
    expect(validateWifi({ ...wep, password: 'a'.repeat(13) }, { passwordRequired: true })).toBeNull()
    expect(validateWifi({ ...wep, password: 'abcdef0123' }, { passwordRequired: true })).toBeNull()
    expect(validateWifi({ ...wep, password: 'abcdef0123'.repeat(2) + 'abcdef' }, { passwordRequired: true })).toBeNull()
  })
  it('password nggak di-trim', () => {
    expect(validateWifi({ ...ok, password: '       a' }, { passwordRequired: true })).toBeNull()
  })
  it('kosong & nggak wajib lolos; kalau diisi tetap dicek', () => {
    expect(validateWifi({ ...ok, password: '' }, { passwordRequired: false })).toBeNull()
    expect(validateWifi({ ...ok, password: 'pendek' }, { passwordRequired: false }).password).toBe('Password WPA minimal 8 karakter.')
  })
  it('nopass nggak ngecek password', () => {
    expect(validateWifi({ ...ok, security: 'nopass', password: '' }, { passwordRequired: true })).toBeNull()
  })
})

describe('fieldMessages', () => {
  it('array & string', () => {
    expect(fieldMessages({ fields: { ssid: ['Isi dulu nama WiFi-nya.', 'lain'], label: 'Isi dulu labelnya.' } }))
      .toEqual({ ssid: 'Isi dulu nama WiFi-nya.', label: 'Isi dulu labelnya.' })
  })
  it('tanpa fields', () => {
    expect(fieldMessages(new Error('x'))).toEqual({})
    expect(fieldMessages(null)).toEqual({})
  })
})
