import { cacheState, describe as describeCode, outlook, parseForecast, rainRanges, roundCoord, syncLabel } from './weather.js'

const hoursOf = (probs, code = 3) => Object.entries(probs).map(([hour, prob]) => ({ hour: Number(hour), prob, code }))

describe('lib/weather', () => {
  it('describe', () => {
    expect(describeCode(0, true)).toEqual({ emoji: '☀️', label: 'Cerah' })
    expect(describeCode(0, false).emoji).toBe('🌙')
    expect(describeCode(63, true).label).toBe('Lagi hujan')
    expect(describeCode(95, false).emoji).toBe('⛈️')
    expect(describeCode(3, true).label).toBe('Mendung')
    expect(describeCode(2, true)).toEqual({ emoji: '🌤️', label: 'Cerah berawan' })
    expect(describeCode(1, false).emoji).toBe('☁️')
    expect(describeCode(45, true).label).toBe('Berkabut')
    expect(describeCode(53, true)).toEqual({ emoji: '🌦️', label: 'Lagi gerimis' })
    expect(describeCode(65, true).label).toBe('Lagi hujan deres')
    expect(describeCode(82, true).label).toBe('Lagi hujan deres')
    expect(describeCode(99, true).label).toBe('Lagi hujan petir')
    expect(describeCode(71, true)).toEqual({ emoji: '☁️', label: 'Berawan' })
  })

  it('rainRanges', () => {
    const hours = hoursOf({ 13: 90, 15: 60, 16: 70, 17: 10, 21: 80 })
    expect(rainRanges(hours, 14, false)).toEqual([{ from: 15, to: 17 }, { from: 21, to: 22 }])
    expect(rainRanges(hoursOf({ 15: 0 }), 14, false)).toEqual([])
    expect(rainRanges([{ hour: 15, prob: 0, code: 80 }], 14, false)).toEqual([{ from: 15, to: 16 }])
    expect(rainRanges(hoursOf({ 15: 60 }), 14, true)).toEqual([{ from: 14, to: 16 }])
    expect(rainRanges(hoursOf({ 23: 60 }), 20, false)).toEqual([{ from: 23, to: 24 }])
  })

  it('outlook', () => {
    expect(outlook([], 9, false)).toBe('Nggak bakal hujan hari ini')
    expect(outlook([{ from: 15, to: 17 }], 9, false)).toBe('Bakal hujan jam 15–17')
    expect(outlook([{ from: 15, to: 17 }, { from: 21, to: 23 }], 9, false)).toBe('Bakal hujan jam 15–17 & 21–23')
    expect(outlook([{ from: 8, to: 9 }, { from: 15, to: 17 }, { from: 21, to: 23 }], 5, false)).toBe('Bakal hujan jam 8–9 & 15–17')
    expect(outlook([{ from: 14, to: 16 }], 14, true)).toBe('Reda ±jam 16')
    expect(outlook([{ from: 14, to: 16 }, { from: 20, to: 22 }], 14, true)).toBe('Reda ±jam 16 · hujan lagi jam 20–22')
    expect(outlook([{ from: 20, to: 24 }], 20, true)).toBe('Hujan sampe malem')
    expect(outlook([{ from: 21, to: 24 }], 9, false)).toBe('Bakal hujan jam 21 sampe malem')
    expect(outlook([{ from: 15, to: 17 }, { from: 21, to: 24 }], 9, false)).toBe('Bakal hujan jam 15–17 & 21 sampe malem')
    expect(outlook([{ from: 14, to: 16 }, { from: 21, to: 24 }], 14, true)).toBe('Reda ±jam 16 · hujan lagi jam 21 sampe malem')
  })

  it('parseForecast', () => {
    const json = {
      current: { time: '2026-12-07T14:00', temperature_2m: 26.6, weather_code: 63, is_day: 1, precipitation: 0.4 },
      hourly: { time: ['2026-12-07T00:00', '2026-12-07T01:00', '2026-12-07T02:00'], precipitation_probability: [10, null, 70], weather_code: [1, 2, 63] },
    }
    expect(parseForecast(json)).toEqual({
      temp: 27, code: 63, isDay: true, date: '2026-12-07',
      hours: [{ hour: 0, prob: 10, code: 1 }, { hour: 1, prob: 0, code: 2 }, { hour: 2, prob: 70, code: 63 }],
    })
    expect(parseForecast({ hourly: json.hourly })).toBeNull()
    expect(parseForecast(null)).toBeNull()
    expect(parseForecast({ ...json, hourly: {} })).toBeNull()
    expect(parseForecast({ ...json, current: { ...json.current, weather_code: null } })).toBeNull()
    expect(parseForecast({ ...json, current: { ...json.current, is_day: 0 } }).isDay).toBe(false)
    const short = parseForecast({ ...json, hourly: { ...json.hourly, precipitation_probability: [10] } })
    expect(short.hours.map((h) => h.hour)).toEqual([0, 1, 2])
  })

  it('roundCoord & syncLabel', () => {
    expect(roundCoord(-6.21462)).toBe(-6.21)
    expect(syncLabel(Date.UTC(2026, 11, 7, 7, 5))).toBe('Diperbarui 14.05')
  })

  it('cacheState', () => {
    const now = Date.UTC(2026, 11, 7, 7, 0)
    const min = 60_000
    const c = (age, extra = {}) => ({ date: '2026-12-07', fetchedAt: now - age, lat: -6.21, lon: 106.85, ...extra })
    expect(cacheState(c(10 * min), now, '2026-12-07', -6.21, 106.85)).toBe('fresh')
    expect(cacheState(c(10 * min), now, '2026-12-07', -6.3, 106.85)).toBe('stale')
    expect(cacheState(c(10 * min), now, '2026-12-07', null, null)).toBe('fresh')
    expect(cacheState(c(120 * min), now, '2026-12-07', -6.21, 106.85)).toBe('stale')
    expect(cacheState(c(240 * min), now, '2026-12-07', -6.21, 106.85)).toBe('none')
    expect(cacheState(c(5 * min, { date: '2026-12-06' }), now, '2026-12-07', -6.21, 106.85)).toBe('none')
    expect(cacheState(c(-5 * min), now, '2026-12-07', -6.21, 106.85)).toBe('none')
    expect(cacheState(null, now, '2026-12-07', -6.21, 106.85)).toBe('none')
  })
})
