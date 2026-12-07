// Logika murni kartu cuaca Beranda (data Open-Meteo, jam WIB).

const RAIN_PROB = 50
const FRESH_MS = 15 * 60_000
const STALE_MS = 3 * 3_600_000

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)

export function isRainCode(code) {
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)
}

export function describe(code, isDay) {
  if (code === 0) return isDay ? { emoji: '☀️', label: 'Cerah' } : { emoji: '🌙', label: 'Cerah' }
  if (code === 1 || code === 2) return { emoji: isDay ? '🌤️' : '☁️', label: 'Cerah berawan' }
  if (code === 3) return { emoji: '☁️', label: 'Mendung' }
  if (code === 45 || code === 48) return { emoji: '🌫️', label: 'Berkabut' }
  if (code >= 51 && code <= 57) return { emoji: '🌦️', label: 'Lagi gerimis' }
  if ([61, 63, 66, 80, 81].includes(code)) return { emoji: '🌧️', label: 'Lagi hujan' }
  if ([65, 67, 82].includes(code)) return { emoji: '🌧️', label: 'Lagi hujan deres' }
  if (code >= 95 && code <= 99) return { emoji: '⛈️', label: 'Lagi hujan petir' }
  return { emoji: '☁️', label: 'Berawan' }
}

export function parseForecast(json) {
  const cur = json?.current
  if (!cur || !isNum(cur.temperature_2m) || !isNum(cur.weather_code)) return null
  const times = json.hourly?.time
  if (!Array.isArray(times)) return null
  if (typeof cur.time !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(cur.time)) return null
  const probs = Array.isArray(json.hourly.precipitation_probability) ? json.hourly.precipitation_probability : []
  const codes = Array.isArray(json.hourly.weather_code) ? json.hourly.weather_code : []
  const hours = []
  times.forEach((t, i) => {
    const hour = typeof t === 'string' ? Number(t.slice(11, 13)) : NaN
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) return
    if (!isNum(probs[i]) && !isNum(codes[i])) return
    hours.push({ hour, prob: isNum(probs[i]) ? probs[i] : 0, code: isNum(codes[i]) ? codes[i] : -1 })
  })
  return {
    temp: Math.round(cur.temperature_2m),
    code: cur.weather_code,
    isDay: cur.is_day === 1,
    date: cur.time.slice(0, 10),
    hours,
  }
}

export function rainRanges(hours, nowHour, rainingNow) {
  const rainy = new Set()
  for (const h of hours) {
    if (h.hour >= nowHour && (h.prob >= RAIN_PROB || isRainCode(h.code))) rainy.add(h.hour)
  }
  if (rainingNow) rainy.add(nowHour)
  const sorted = [...rainy].sort((a, b) => a - b)
  const ranges = []
  for (const h of sorted) {
    const last = ranges[ranges.length - 1]
    if (last && last.to === h) last.to = h + 1
    else ranges.push({ from: h, to: h + 1 })
  }
  return ranges
}

const span = (r) => (r.to >= 24 ? `${r.from} sampe malem` : `${r.from}–${r.to}`)

export function outlook(ranges, nowHour, rainingNow) {
  if (rainingNow) {
    const first = ranges[0]
    if (!first || first.to >= 24) return 'Hujan sampe malem'
    const next = ranges[1]
    return next ? `Reda ±jam ${first.to} · hujan lagi jam ${span(next)}` : `Reda ±jam ${first.to}`
  }
  if (ranges.length === 0) return 'Nggak bakal hujan hari ini'
  return `Bakal hujan jam ${ranges.slice(0, 2).map(span).join(' & ')}`
}

export const roundCoord = (n) => Math.round(n * 100) / 100

export function syncLabel(fetchedAt) {
  const wib = new Date(fetchedAt + 7 * 3_600_000)
  const pad = (n) => String(n).padStart(2, '0')
  return `Diperbarui ${pad(wib.getUTCHours())}.${pad(wib.getUTCMinutes())}`
}

/** cache = { date, fetchedAt (ms), lat, lon } */
export function cacheState(cache, nowMs, todayWib, lat, lon) {
  if (!cache || cache.date !== todayWib || !isNum(cache.fetchedAt)) return 'none'
  const age = nowMs - cache.fetchedAt
  if (age < 0) return 'none' // jam HP mundur: ambil ulang
  if (age > STALE_MS) return 'none'
  const sameSpot = lat == null || lon == null || (cache.lat === roundCoord(lat) && cache.lon === roundCoord(lon))
  return age <= FRESH_MS && sameSpot ? 'fresh' : 'stale'
}
