import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchForecast, getPosition, permissionState, readCache, writeCache } from '@/lib/weatherSource.js'

const body = {
  current: { time: '2026-12-07T14:00', temperature_2m: 26.4, weather_code: 63, is_day: 1 },
  hourly: { time: ['2026-12-07T14:00'], precipitation_probability: [80], weather_code: [63] },
}
const store = (init = {}) => {
  const m = { ...init }
  return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v) }, m }
}

afterEach(() => vi.useRealTimers())

describe('getPosition', () => {
  it('membulatkan koordinat 2 desimal', async () => {
    const geo = { getCurrentPosition: (ok) => ok({ coords: { latitude: -6.21462, longitude: 106.84513 } }) }
    expect(await getPosition(geo)).toEqual({ lat: -6.21, lon: 106.85 })
  })
  it('kode 1 = denied true', async () => {
    const geo = { getCurrentPosition: (_, no) => no({ code: 1 }) }
    await expect(getPosition(geo)).rejects.toEqual({ denied: true })
  })
  it('error lain = denied false', async () => {
    const geo = { getCurrentPosition: (_, no) => no({ code: 3 }) }
    await expect(getPosition(geo)).rejects.toEqual({ denied: false })
  })
  it('nggak ada geo = denied false', async () => {
    await expect(getPosition(null)).rejects.toEqual({ denied: false })
  })
  it('nggak pernah jawab = reject abis 10 dtk', async () => {
    vi.useFakeTimers()
    const p = getPosition({ getCurrentPosition: () => {} })
    const out = p.catch((e) => e)
    await vi.advanceTimersByTimeAsync(10000)
    expect(await out).toEqual({ denied: false })
  })
})

describe('fetchForecast', () => {
  it('manggil URL persis dengan koordinat bulat', async () => {
    const f = vi.fn().mockResolvedValue({ status: 200, json: async () => body })
    const r = await fetchForecast(-6.2146, 106.8451, f)
    expect(f).toHaveBeenCalledWith(
      'https://api.open-meteo.com/v1/forecast?latitude=-6.21&longitude=106.85&current=temperature_2m,weather_code,is_day,precipitation&hourly=precipitation_probability,weather_code&timezone=Asia/Jakarta&forecast_days=1',
      expect.objectContaining({ signal: expect.anything() }),
    )
    expect(r.temp).toBe(26)
  })
  it('status 500 = reject', async () => {
    await expect(fetchForecast(1, 2, vi.fn().mockResolvedValue({ status: 500, json: async () => body }))).rejects.toBeTruthy()
  })
  it('JSON aneh = reject', async () => {
    await expect(fetchForecast(1, 2, vi.fn().mockResolvedValue({ status: 200, json: async () => ({}) }))).rejects.toBeTruthy()
  })
})

describe('fetchForecast timeout', () => {
  it('fetch menggantung = reject abis 10 dtk', async () => {
    vi.useFakeTimers()
    const out = fetchForecast(1, 2, () => new Promise(() => {})).catch((e) => e)
    await vi.advanceTimersByTimeAsync(10000)
    expect((await out).message).toBe('timeout')
  })
})

describe('getPosition timeout kustom', () => {
  it('30 dtk: belum reject di 10 dtk, reject di 30 dtk', async () => {
    vi.useFakeTimers()
    let res
    getPosition({ getCurrentPosition: () => {} }, 30000).catch((e) => { res = e })
    await vi.advanceTimersByTimeAsync(10000)
    expect(res).toBeUndefined()
    await vi.advanceTimersByTimeAsync(20000)
    expect(res).toEqual({ denied: false })
  })
})

describe('cache & izin', () => {
  it('JSON rusak = null', () => {
    expect(readCache(store({ 'aio-cuaca': '{rusak' }))).toBeNull()
  })
  it('tulis lalu baca', () => {
    const s = store()
    writeCache({ date: '2026-12-07', everOk: true }, s)
    expect(readCache(s)).toEqual({ date: '2026-12-07', everOk: true })
  })
  it('permissionState: error = unknown', async () => {
    expect(await permissionState({})).toBe('unknown')
    expect(await permissionState({ permissions: { query: async () => ({ state: 'denied' }) } })).toBe('denied')
  })
})
