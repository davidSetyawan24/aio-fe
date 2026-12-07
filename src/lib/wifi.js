// QR WiFi: teks QR, validasi form, dan pesan error per field.
export const SECURITY = [
  { key: 'wpa', label: 'WPA/WPA2/WPA3' },
  { key: 'wep', label: 'WEP' },
  { key: 'nopass', label: 'Tanpa password' },
]

const TYPE = { wpa: 'WPA', wep: 'WEP', nopass: 'nopass' }
const esc = (s) => String(s ?? '').replace(/[\\;,:"]/g, (c) => `\\${c}`)

export function wifiQrText({ ssid, security, password }) {
  const t = TYPE[security] || 'WPA'
  if (security === 'nopass') return `WIFI:T:${t};S:${esc(ssid)};;`
  return `WIFI:T:${t};S:${esc(ssid)};P:${esc(password)};;`
}

const HEX = /^[0-9a-fA-F]+$/

function passwordError(security, password) {
  const len = [...password].length
  if (security === 'wpa') {
    if (len < 8) return 'Password WPA minimal 8 karakter.'
    if (len > 63) return 'Maksimal 63 karakter.'
  } else if (security === 'wep') {
    const ok = len === 5 || len === 13 || ((len === 10 || len === 26) && HEX.test(password))
    if (!ok) return 'Password WEP harus 5 atau 13 karakter (atau 10/26 hex).'
  }
  return null
}

export function validateWifi(form, { passwordRequired = false } = {}) {
  const errors = {}
  const label = String(form?.label ?? '').trim()
  const ssid = String(form?.ssid ?? '').trim()
  const security = form?.security
  const password = String(form?.password ?? '')

  if (!label) errors.label = 'Isi dulu labelnya.'
  else if ([...label].length > 40) errors.label = 'Maksimal 40 karakter.'

  if (!ssid) errors.ssid = 'Isi dulu nama WiFi-nya.'
  else if ([...ssid].length > 32) errors.ssid = 'Maksimal 32 karakter.'

  if (!SECURITY.some((s) => s.key === security)) {
    errors.security = 'Pilih jenis keamanannya.'
  } else if (security !== 'nopass') {
    if (password === '') {
      if (passwordRequired) errors.password = 'Isi dulu password-nya.'
    } else {
      const msg = passwordError(security, password)
      if (msg) errors.password = msg
    }
  }
  return Object.keys(errors).length ? errors : null
}

export function fieldMessages(err) {
  const out = {}
  const fields = err?.fields
  if (!fields || typeof fields !== 'object') return out
  for (const [k, v] of Object.entries(fields)) {
    const m = Array.isArray(v) ? v[0] : v
    if (typeof m === 'string') out[k] = m
  }
  return out
}
