import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import HomeWeather from '@/components/HomeWeather.vue'

// 2026-12-07 14:05 WIB = 07:05 UTC
const NOW = new Date('2026-12-07T07:05:00Z')
const forecast = {
  current: { time: '2026-12-07T14:00', temperature_2m: 26.4, weather_code: 63, is_day: 1 },
  hourly: {
    time: ['14', '15', '16', '17'].map((h) => `2026-12-07T${h}:00`),
    precipitation_probability: [90, 80, 20, 10],
    weather_code: [63, 61, 3, 3],
  },
}
const cacheObj = (over = {}) => ({
  date: '2026-12-07', fetchedAt: NOW.getTime() - 5 * 60_000, lat: -6.21, lon: 106.85, everOk: true,
  data: { temp: 30, code: 0, isDay: true, date: '2026-12-07', hours: [] }, ...over,
})

let geoImpl, perm, fetchMock, store, wrappers
function setup(cache) {
  store = {}
  if (cache) store['aio-cuaca'] = JSON.stringify(cache)
  vi.stubGlobal('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v) } })
  vi.stubGlobal('navigator', {
    permissions: { query: async () => ({ state: perm }) },
    geolocation: { getCurrentPosition: (ok, no) => geoImpl(ok, no) },
  })
  fetchMock = vi.fn().mockResolvedValue({ status: 200, json: async () => forecast })
  vi.stubGlobal('fetch', fetchMock)
}
const geoOk = (ok) => ok({ coords: { latitude: -6.21462, longitude: 106.84513 } })
async function mountIt() {
  const w = mount(HomeWeather)
  wrappers.push(w)
  await flushPromises()
  return w
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  perm = 'granted'
  geoImpl = vi.fn(geoOk)
  wrappers = []
})
afterEach(() => {
  wrappers.forEach((w) => w.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('HomeWeather', () => {
  it('prompt: minta izin dulu, GPS belum dipanggil; tap Izinin -> data', async () => {
    perm = 'prompt'
    setup()
    const spy = vi.fn(geoOk)
    geoImpl = spy
    const w = await mountIt()
    expect(w.text()).toContain('Izinin lokasi dulu ya')
    expect(spy).not.toHaveBeenCalled()
    await w.get('[data-test="hw-izinin"]').trigger('click')
    await flushPromises()
    expect(spy).toHaveBeenCalled()
    expect(w.get('[data-test="hw-line1"]').text()).toBe('🌧️ Lagi hujan · 26°')
    expect(w.get('[data-test="hw-line2"]').text()).toBe('Reda ±jam 16')
    expect(w.get('[data-test="hw-small"]').text()).toBe('Diperbarui 14.05')
  })

  it('denied: teks pengaturan, tanpa tombol', async () => {
    perm = 'denied'
    setup()
    const w = await mountIt()
    expect(w.text()).toContain('Nyalain izin lokasi di Pengaturan')
    expect(w.find('button').exists()).toBe(false)
  })

  it('granted + cache fresh: nggak fetch; refresh(true) fetch', async () => {
    setup(cacheObj())
    const w = await mountIt()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(w.get('[data-test="hw-line1"]').text()).toContain('Cerah · 30°')
    w.vm.refresh(true)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('fetch gagal + cache 1 jam: data lama + belum bisa muat ulang', async () => {
    setup(cacheObj({ fetchedAt: NOW.getTime() - 3_600_000 }))
    fetchMock.mockRejectedValue(new Error('offline'))
    const w = await mountIt()
    expect(fetchMock).toHaveBeenCalled()
    expect(w.get('[data-test="hw-small"]').text()).toBe('Diperbarui 13.05 · belum bisa muat ulang')
  })

  it('fetch gagal tanpa cache: error, tap coba lagi', async () => {
    perm = 'granted'
    setup()
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    const w = await mountIt()
    expect(w.text()).toContain('Cuaca lagi nggak bisa dimuat')
    expect(w.text()).toContain('Tap buat coba lagi')
    await w.trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(w.get('[data-test="hw-line1"]').text()).toContain('26°')
  })

  it('GPS nggak jawab 10 dtk: keluar dari loading', async () => {
    setup()
    geoImpl = () => {}
    const w = mount(HomeWeather)
    wrappers.push(w)
    await flushPromises()
    expect(w.text()).toContain('Lagi ngecek cuaca…')
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(w.text()).toContain('Cuaca lagi nggak bisa dimuat')
  })

  it('cache kemarin (lewat tengah malem WIB) nggak dipake', async () => {
    vi.setSystemTime(new Date('2026-12-07T17:10:00Z')) // 08/12 00.10 WIB
    setup(cacheObj({ date: '2026-12-07', fetchedAt: Date.now() - 12 * 60_000 }))
    await mountIt()
    expect(fetchMock).toHaveBeenCalled()
  })

  it('localStorage cuma berisi koordinat 2 desimal', async () => {
    setup()
    await mountIt()
    const raw = store['aio-cuaca']
    expect(raw).toContain('"lat":-6.21')
    expect(raw).not.toMatch(/-6\.214|106\.845/)
  })

  it('unmount pas fetch jalan: aman, hasil dibuang', async () => {
    setup()
    let release
    fetchMock.mockReturnValue(new Promise((r) => { release = r }))
    const w = mount(HomeWeather)
    await flushPromises()
    w.unmount()
    release({ status: 200, json: async () => forecast })
    await flushPromises()
    expect(store['aio-cuaca']).not.toContain('"data"')
  })

  it('kartu nggak pasang listener visibilitychange sendiri', async () => {
    setup()
    const add = vi.spyOn(document, 'addEventListener')
    await mountIt()
    expect(add).not.toHaveBeenCalledWith('visibilitychange', expect.any(Function))
  })

  it('fetch menggantung: abis 10 dtk keluar dari loading, tap berikutnya jalan', async () => {
    setup()
    fetchMock.mockReturnValueOnce(new Promise(() => {}))
    const w = await mountIt()
    expect(w.text()).toContain('Lagi ngecek cuaca…')
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(w.text()).toContain('Cuaca lagi nggak bisa dimuat')
    await w.trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(w.get('[data-test="hw-line1"]').text()).toContain('26°')
  })

  it('fetch menggantung dengan cache lama: jadi stale', async () => {
    setup(cacheObj({ fetchedAt: NOW.getTime() - 3_600_000 }))
    fetchMock.mockReturnValueOnce(new Promise(() => {}))
    const w = await mountIt()
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(w.get('[data-test="hw-small"]').text()).toContain('belum bisa muat ulang')
  })

  it('Izinin: GPS dikasih 30 dtk (dialog izin), bukan 10', async () => {
    perm = 'prompt'
    setup()
    geoImpl = (ok) => setTimeout(() => geoOk(ok), 20000)
    const w = await mountIt()
    await w.get('[data-test="hw-izinin"]').trigger('click')
    await vi.advanceTimersByTimeAsync(20000)
    await flushPromises()
    expect(w.get('[data-test="hw-line1"]').text()).toContain('26°')
  })

  it('jalur otomatis tetap 10 dtk', async () => {
    setup()
    geoImpl = (ok) => setTimeout(() => geoOk(ok), 20000)
    const w = await mountIt()
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(w.text()).toContain('Cuaca lagi nggak bisa dimuat')
  })

  it('everOk ditulis begitu GPS berhasil walau fetch gagal', async () => {
    perm = 'prompt'
    setup()
    fetchMock.mockRejectedValue(new Error('offline'))
    const w = await mountIt()
    await w.get('[data-test="hw-izinin"]').trigger('click')
    await flushPromises()
    expect(JSON.parse(store['aio-cuaca']).everOk).toBe(true)
    expect(w.text()).toContain('Cuaca lagi nggak bisa dimuat')
  })

  it('Space ngaktifin kartu (role=button)', async () => {
    setup(cacheObj())
    const w = await mountIt()
    await w.trigger('keydown', { key: ' ' })
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('prompt + everOk: GPS jalan otomatis dengan timeout 30 dtk', async () => {
    perm = 'prompt'
    setup(cacheObj({ fetchedAt: NOW.getTime() - 60 * 60_000 }))
    geoImpl = (ok) => setTimeout(() => geoOk(ok), 20000)
    const w = await mountIt()
    await vi.advanceTimersByTimeAsync(20000)
    await flushPromises()
    expect(fetchMock).toHaveBeenCalled()
    expect(w.get('[data-test="hw-line1"]').text()).toContain('26°')
  })

  it('unknown tanpa everOk: kartu ask, GPS nggak dipanggil', async () => {
    perm = 'unknown'
    setup()
    const spy = vi.fn(geoOk)
    geoImpl = spy
    const w = await mountIt()
    expect(w.text()).toContain('Izinin lokasi dulu ya')
    expect(spy).not.toHaveBeenCalled()
  })

  it('GPS error code 1: teks Pengaturan', async () => {
    setup()
    geoImpl = (_, no) => no({ code: 1 })
    const w = await mountIt()
    expect(w.text()).toContain('Nyalain izin lokasi di Pengaturan')
  })

  it('cache fresh langsung tampil walau GPS nggak jawab, tanpa "belum bisa muat ulang"', async () => {
    setup(cacheObj())
    geoImpl = () => {}
    const w = await mountIt()
    expect(w.get('[data-test="hw-line1"]').text()).toContain('Cerah · 30°')
    expect(w.get('[data-test="hw-small"]').text()).toBe('Diperbarui 14.00')
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(w.get('[data-test="hw-small"]').text()).toBe('Diperbarui 14.00')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('teks kecil nggak kedip "Lagi ngecek" kalau cache fresh dan bukan force', async () => {
    setup(cacheObj())
    let release
    geoImpl = (ok) => { release = () => geoOk(ok) }
    const w = await mountIt()
    expect(w.get('[data-test="hw-small"]').text()).not.toContain('Lagi ngecek')
    release()
    await flushPromises()
  })

  it('error tanpa cache: teks kecil, bukan judul tebel', async () => {
    setup()
    fetchMock.mockRejectedValue(new Error('x'))
    const w = await mountIt()
    expect(w.find('.hw-1').exists()).toBe(false)
    expect(w.get('[data-test="hw-error"]').text()).toBe('Cuaca lagi nggak bisa dimuat')
  })

  it('nowHour dihitung ulang tiap refresh (cache fresh juga)', async () => {
    const c = cacheObj({ data: { temp: 27, code: 0, isDay: true, date: '2026-12-07', hours: [{ hour: 15, prob: 90, code: 61 }, { hour: 19, prob: 90, code: 61 }] } })
    setup(c)
    const w = await mountIt()
    expect(w.get('[data-test="hw-line2"]').text()).toBe('Bakal hujan jam 15–16 & 19–20')
    vi.setSystemTime(new Date(NOW.getTime() + 3 * 3_600_000)) // 17.05 WIB
    store['aio-cuaca'] = JSON.stringify({ ...c, fetchedAt: Date.now() - 60_000 })
    await w.vm.refresh(false)
    await flushPromises()
    expect(w.get('[data-test="hw-line2"]').text()).toBe('Bakal hujan jam 19–20')
  })

  it('cache stale + GPS nunggu: "Lagi ngecek cuaca…"; abis gagal baru "belum bisa muat ulang"', async () => {
    setup(cacheObj({ fetchedAt: NOW.getTime() - 60 * 60_000 }))
    geoImpl = () => {}
    const w = await mountIt()
    expect(w.get('[data-test="hw-small"]').text()).toBe('Lagi ngecek cuaca…')
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(w.get('[data-test="hw-small"]').text()).toBe('Diperbarui 13.05 · belum bisa muat ulang')
  })
})
