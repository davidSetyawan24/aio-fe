// Ambil lokasi (GPS) + prakiraan Open-Meteo + cache di HP. Semua IO bisa disuntik buat test.
import { parseForecast, roundCoord } from '@/lib/weather.js'

const KEY = 'aio-cuaca'

export async function permissionState(nav = globalThis.navigator) {
  try {
    const s = await nav.permissions.query({ name: 'geolocation' })
    return ['granted', 'denied', 'prompt'].includes(s.state) ? s.state : 'unknown'
  } catch {
    return 'unknown'
  }
}

/** Koordinat langsung dibulatin 2 desimal; yang mentah nggak keluar dari sini. */
export function getPosition(geo = globalThis.navigator?.geolocation, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (!geo?.getCurrentPosition) return reject({ denied: false })
    let done = false
    const timer = setTimeout(() => {
      if (!done) { done = true; reject({ denied: false }) }
    }, timeoutMs)
    try {
      geo.getCurrentPosition(
        (pos) => {
          if (done) return
          done = true
          clearTimeout(timer)
          resolve({ lat: roundCoord(pos.coords.latitude), lon: roundCoord(pos.coords.longitude) })
        },
        (err) => {
          if (done) return
          done = true
          clearTimeout(timer)
          reject({ denied: err?.code === 1 })
        },
        { timeout: timeoutMs, maximumAge: 600000 },
      )
    } catch {
      if (!done) { done = true; clearTimeout(timer); reject({ denied: false }) }
    }
  })
}

export async function fetchForecast(lat, lon, fetchImpl = globalThis.fetch, timeoutMs = 10000) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${roundCoord(lat)}&longitude=${roundCoord(lon)}` +
    '&current=temperature_2m,weather_code,is_day,precipitation' +
    '&hourly=precipitation_probability,weather_code&timezone=Asia/Jakarta&forecast_days=1'
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await Promise.race([
      fetchImpl(url, { signal: ctrl.signal }),
      new Promise((_, reject) => ctrl.signal.addEventListener('abort', () => reject(new Error('timeout')))),
    ])
    if (!res || res.status !== 200) throw new Error('cuaca')
    const parsed = parseForecast(await res.json())
    if (!parsed) throw new Error('cuaca')
    return parsed
  } finally {
    clearTimeout(timer)
  }
}

export function readCache(storage = globalThis.localStorage) {
  try {
    const v = JSON.parse(storage.getItem(KEY))
    return v && typeof v === 'object' ? v : null
  } catch {
    return null
  }
}

export function writeCache(cache, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify(cache))
  } catch { /* penyimpanan penuh / diblok: abaikan */ }
}
